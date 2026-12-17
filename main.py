from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
import random
from uuid import uuid4

import httpx
from fastapi import BackgroundTasks, Depends, FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from config import UPLOADS_DIR, has_aws_credentials
from database.neon_db import (
    count_users,
    create_complaints_table,
    create_notification,
    create_user_record,
    delete_complaint_record,
    get_alert_logs,
    get_complaint,
    get_notification_by_id,
    get_storage_backend,
    get_user_by_aadhaar_hash,
    get_user_by_id,
    get_user_by_login_id,
    list_complaints,
    list_notifications,
    mark_all_notifications_read,
    mark_notification_read,
    save_alert_log,
    save_complaint,
    update_complaint_record,
)
from services.aadhaar_ocr_service import (
    AadhaarValidationError,
    OcrUnavailableError,
    verify_aadhaar_upload,
)
from services.auth_service import (
    assert_otp_verified,
    authenticate_unified_login,
    create_access_token,
    get_current_user,
    get_optional_user,
    hash_aadhaar_number,
    hash_dob_password,
    normalize_mobile,
    require_admin,
    send_email_reminder,
    send_mobile_otp,
    verify_mobile_otp,
)
from services.bedrock_service import (
    analyze_complaint,
    build_bns_records_from_codes,
    detect_bns_sections,
    process_followup,
    validate_complaint_semantics,
    validate_meaningful_address,
    verify_complaint_summary,
)
from services.polly_service import convert_text_to_speech
from services.s3_service import generate_file_url, upload_file
from services.textract_services import extract_bill_details
from services.transcribe_service import get_transcription, transcribe_audio_bytes

UPLOADS_DIR.mkdir(parents=True, exist_ok=True)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    create_complaints_table()
    yield


app = FastAPI(title="NyayaAssist Backend", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/uploads", StaticFiles(directory=str(UPLOADS_DIR)), name="uploads")

sessions = {}


def _infer_urgency(category, narrative, bns_records):
    cat = str(category or "").lower()
    text = str(narrative or "").lower()
    if cat in ("harassment", "traffic", "fraud"):
        return "High"
    if any(
        kw in text
        for kw in (
            "snatch", "robbery", "weapon", "knife", "gun", "fracture",
            "blood", "assault", "accident", "extortion", "blackmail", "threat",
        )
    ):
        return "High"
    if any(str(sec.get("bns", "")) in ("304", "309", "318(4)", "117", "281", "74", "75", "78", "85") for sec in bns_records):
        return "High"
    if cat in ("theft", "assault") or any(sec.get("cognizable") for sec in bns_records):
        return "Medium"
    return "Low"


def _generate_unique_user_code():
    base_num = 1000 + count_users() + 1
    for offset in range(15):
        candidate = f"NYA-{base_num + offset}"
        if not get_user_by_login_id(candidate):
            return candidate
    return f"NYA-{random.randint(2000, 9999)}"


@app.get("/")
def home():
    return {
        "message": "NyayaAssist Backend is running!",
        "status": "ok",
        "storage": get_storage_backend(),
    }


@app.get("/health")
def health():
    return {
        "status": "ok",
        "storage": get_storage_backend(),
        "awsConfigured": has_aws_credentials(),
    }


# ==================================================
# GEOLOCATION PROXY (OpenStreetMap Nominatim)
# ==================================================


@app.get("/api/location/reverse")
async def reverse_geocode_location(
    lat: float = Query(..., ge=-90.0, le=90.0),
    lon: float = Query(..., ge=-180.0, le=180.0),
):
    headers = {
        "User-Agent": "NyayaAssist-CitizenPortal/1.0 (contact@nyayaassist.local)",
        "Accept-Language": "en",
    }
    params = {
        "format": "jsonv2",
        "lat": f"{lat:.6f}",
        "lon": f"{lon:.6f}",
        "addressdetails": 1,
        "zoom": 18,
    }
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.get(
                "https://nominatim.openstreetmap.org/reverse",
                params=params,
                headers=headers,
            )
    except Exception as err:
        raise HTTPException(
            status_code=503,
            detail=f"Unable to reach OpenStreetMap location service: {err}",
        )

    if resp.status_code != 200:
        raise HTTPException(
            status_code=502,
            detail="Location service could not resolve these coordinates.",
        )

    payload = resp.json()
    addr = payload.get("address") or {}
    road = addr.get("road") or addr.get("pedestrian") or addr.get("footway") or ""
    hamlet = addr.get("hamlet") or addr.get("isolated_dwelling") or ""
    locality = (
        addr.get("neighbourhood")
        or addr.get("suburb")
        or addr.get("residential")
        or addr.get("quarter")
        or ""
    )
    village = addr.get("village") or ""
    town = addr.get("town") or ""
    city = addr.get("city") or addr.get("municipality") or ""
    sub_district = addr.get("subdistrict") or addr.get("county") or addr.get("city_district") or ""
    district = addr.get("state_district") or addr.get("district") or addr.get("county") or ""
    state = addr.get("state") or ""
    postcode = addr.get("postcode") or ""

    parts = [
        addr.get("house_number"),
        road,
        hamlet,
        locality,
        village or town or city,
        sub_district if sub_district and sub_district != district else None,
        district,
        state,
        postcode,
    ]
    cleaned_parts = []
    seen_lower = set()
    for p in parts:
        val = str(p or "").strip()
        if val and val.lower() not in seen_lower:
            seen_lower.add(val.lower())
            cleaned_parts.append(val)

    formatted = ", ".join(cleaned_parts) or str(payload.get("display_name") or "").strip()
    if not formatted:
        raise HTTPException(status_code=404, detail="No readable location found for these GPS coordinates.")

    return {
        "ok": True,
        "lat": lat,
        "lon": lon,
        "provider": "nominatim",
        "formattedAddress": formatted,
        "displayName": payload.get("display_name", formatted),
        "components": {
            "road": road,
            "locality": locality or hamlet,
            "village": village or hamlet,
            "town": town,
            "subDistrict": sub_district,
            "city": city or town or village or hamlet,
            "district": district,
            "state": state,
            "postcode": postcode,
        },
    }


# ==================================================
# ONE-TIME OTP + AADHAAR REGISTRATION & UNIFIED LOGIN
# ==================================================


@app.post("/api/auth/send-otp")
def auth_send_otp(data: dict):
    try:
        return send_mobile_otp(data.get("mobile", ""))
    except ValueError as err:
        raise HTTPException(status_code=400, detail=str(err))


@app.post("/api/auth/verify-otp")
def auth_verify_otp(data: dict):
    try:
        return verify_mobile_otp(data.get("mobile", ""), data.get("otp", ""))
    except ValueError as err:
        raise HTTPException(status_code=400, detail=str(err))


@app.post("/api/auth/register")
async def auth_register(
    fullName: str = Form(...),
    dob: str = Form(...),
    mobile: str = Form(...),
    otpVerificationToken: str = Form(""),
    aadhaarImage: UploadFile = File(...),
):
    entered_name = str(fullName or "").strip()
    if len(entered_name) < 2:
        raise HTTPException(status_code=422, detail="Please enter your full name as printed on Aadhaar.")

    try:
        normalized_mobile = normalize_mobile(mobile)
    except ValueError as err:
        raise HTTPException(status_code=422, detail=str(err))

    assert_otp_verified(normalized_mobile, otpVerificationToken or None)

    if get_user_by_login_id(normalized_mobile):
        raise HTTPException(
            status_code=409,
            detail="An account already exists with this mobile number. Please log in directly.",
        )

    allowed_mimes = {
        "image/jpeg",
        "image/jpg",
        "image/png",
        "image/webp",
        "application/pdf",
    }
    base_type = (aadhaarImage.content_type or "").split(";")[0].strip().lower()
    fname = Path(aadhaarImage.filename or "aadhaar.png").name
    ext = fname.lower().rsplit(".", 1)[-1] if "." in fname else ""
    if base_type not in allowed_mimes and ext not in ("jpg", "jpeg", "png", "webp", "pdf"):
        raise HTTPException(
            status_code=400,
            detail="Please upload Aadhaar Front in JPG, PNG, WEBP, or PDF format.",
        )

    file_bytes = await aadhaarImage.read()
    if not file_bytes:
        raise HTTPException(status_code=400, detail="Uploaded Aadhaar file is empty.")

    try:
        ocr_result = verify_aadhaar_upload(
            file_bytes=file_bytes,
            filename=fname,
            content_type=base_type,
            entered_name=entered_name,
            entered_dob=dob,
        )
    except OcrUnavailableError as err:
        raise HTTPException(status_code=503, detail=str(err))
    except AadhaarValidationError as err:
        raise HTTPException(status_code=422, detail=str(err))

    hash_input = (
        f"{ocr_result['aadhaar_number']}:demo:{normalized_mobile}"
        if ocr_result.get("ocr_engine") == "demo_bypass"
        else ocr_result["aadhaar_number"]
    )
    aadhaar_hash = hash_aadhaar_number(hash_input)
    if ocr_result.get("ocr_engine") != "demo_bypass" and get_user_by_aadhaar_hash(aadhaar_hash):
        raise HTTPException(
            status_code=409,
            detail="This Aadhaar card is already linked to a verified NyayaAssist account. Please login using your Login ID and DOB.",
        )

    user_id = str(uuid4())
    user_code = _generate_unique_user_code()
    password_hash = hash_dob_password(ocr_result["dob_password_canonical"])

    created = create_user_record(
        {
            "id": user_id,
            "user_code": user_code,
            "mobile": normalized_mobile,
            "verified_name": entered_name,
            "verified_dob": ocr_result["verified_dob"],
            "aadhaar_last4": ocr_result["aadhaar_last4"],
            "aadhaar_hash": aadhaar_hash,
            "password_hash": password_hash,
            "role": "user",
            "is_verified": True,
        }
    )

    access_token = create_access_token(
        {
            "sub": created["id"],
            "role": "user",
            "userCode": created["user_code"],
            "mobile": created["mobile"],
            "name": created["verified_name"],
        }
    )

    return {
        "accessToken": access_token,
        "tokenType": "bearer",
        "user": {
            "id": created["id"],
            "userCode": created["user_code"],
            "mobile": created["mobile"],
            "fullName": created["verified_name"],
            "verifiedDob": created["verified_dob"],
            "aadhaarLast4": created["aadhaar_last4"],
            "role": "user",
            "isVerified": True,
        },
        "verificationMeta": {
            "ocrEngine": ocr_result["ocr_engine"],
            "yobOnly": ocr_result["yob_only"],
            "nameSimilarity": ocr_result["name_similarity"],
        },
        "message": (
            "Verification Complete (1-Time Only). Aage login ke liye apna Login ID "
            f"({created['mobile']} / {created['user_code']}) aur Password mein apna DOB "
            "(DD/MM/YYYY ya DDMMYYYY) use karein."
        ),
    }


class LoginRequest(BaseModel):
    loginId: str | None = ""
    password: str | None = ""
    remember_me: bool = False


@app.post("/api/auth/login")
def auth_login(data: LoginRequest):
    return authenticate_unified_login(
        login_id=data.loginId or "",
        dob_password=data.password or "",
        remember_me=data.remember_me,
    )


@app.get("/api/auth/me")
def auth_me(current_user: dict = Depends(get_current_user)):
    if current_user.get("role") == "admin":
        return {
            "id": "admin",
            "userCode": current_user.get("userCode", ""),
            "mobile": "",
            "fullName": current_user.get("name", "Admin"),
            "role": "admin",
            "isVerified": True,
        }

    db_user = get_user_by_id(current_user["sub"])
    if not db_user:
        raise HTTPException(status_code=401, detail="User account no longer exists.")

    return {
        "id": db_user["id"],
        "userCode": db_user["user_code"],
        "mobile": db_user["mobile"],
        "fullName": db_user["verified_name"],
        "verifiedDob": db_user["verified_dob"],
        "aadhaarLast4": db_user["aadhaar_last4"],
        "role": db_user.get("role", "user"),
        "isVerified": db_user["is_verified"],
    }


# ==================================================
# CITIZEN COMPLAINT PIPELINE & BNS VERIFIER
# ==================================================


@app.post("/api/complaints/analyze")
def analyze(data: dict, _user: dict | None = Depends(get_optional_user)):
    session_id = str(uuid4())
    form_data = data.get("formData") or {}
    language = data.get("lang", "en")

    result = analyze_complaint(
        complaint=form_data,
        language=language,
        has_audio=bool(data.get("hasAudio")),
        evidence_count=int(data.get("evidenceCount") or 0),
    )

    sessions[session_id] = {
        "formData": form_data,
        "analysis": result,
        "language": language,
        "evidenceNames": data.get("evidenceNames") or [],
    }

    questions = result.get("questions") or []
    return {
        "sessionId": session_id,
        "needsFollowUp": bool(questions),
        "questions": questions,
        "refinedNarrative": result.get("refinedNarrative", ""),
        "detectedSections": result.get("detectedSections", []),
        "detectedLanguage": result.get("detectedLanguage", "English"),
    }


@app.post("/api/complaints/verify")
def verify_complaint(data: dict, _user: dict | None = Depends(get_optional_user)):
    form_data = data.get("formData") or {}
    summary_text = str(data.get("summaryText") or data.get("firText") or "")
    selected_sections = (
        data.get("selectedSectionObjects")
        or data.get("selectedSections")
        or form_data.get("selectedSections")
    )
    language = data.get("lang", "en")

    return verify_complaint_summary(
        form_data=form_data,
        summary_text=summary_text,
        selected_sections=selected_sections,
        language=language,
    )


@app.post("/api/complaints/followup")
def followup(data: dict, _user: dict | None = Depends(get_optional_user)):
    session_id = data.get("sessionId") or str(uuid4())
    session = sessions.get(session_id, {})

    form_data = data.get("formData") or session.get("formData") or {}
    language = data.get("lang") or session.get("language") or "en"
    answers = data.get("answers") or {}
    skipped = bool(data.get("skipped"))
    round_num = int(data.get("round") or 1)

    result = process_followup(
        form_data=form_data,
        answers=answers,
        skipped=skipped,
        round_num=round_num,
        language=language,
    )

    sessions[session_id] = {
        **session,
        "formData": form_data,
        "analysis": {**session.get("analysis", {}), **result},
        "language": language,
    }

    return {
        "sessionId": session_id,
        "needsFollowUp": bool(result.get("needsFollowUp")),
        "questions": result.get("questions", []),
        "refinedNarrative": result.get("refinedNarrative", ""),
        "detectedSections": result.get("detectedSections", []),
    }


@app.post("/api/complaints/finalize")
def finalize(
    data: dict,
    background_tasks: BackgroundTasks,
    current_user: dict = Depends(get_current_user),
):
    session_id = data.get("sessionId")
    session = sessions.get(session_id, {}) if session_id else {}

    form_data = {**(session.get("formData") or {}), **(data.get("formData") or {})}
    language = data.get("lang") or session.get("language") or "en"

    narrative = (
        str(form_data.get("narrative") or "").strip()
        or str(form_data.get("refinedNarrative") or "").strip()
        or str(session.get("analysis", {}).get("refinedNarrative") or "").strip()
    )
    fir_text = str(data.get("firText") or narrative or "").strip()
    category = str(form_data.get("category") or "other")

    # Enforce meaningful address on location & residential address if provided
    location_str = str(form_data.get("location") or "").strip()
    addr_ok, addr_reason = validate_meaningful_address(location_str, "Place / Landmark")
    if not addr_ok:
        return JSONResponse(
            status_code=422,
            content={
                "detail": addr_reason,
                "is_valid_complaint": False,
                "detected_language": "Unknown",
                "rejection_reason": addr_reason,
            },
        )

    res_addr = str(form_data.get("reporterAddress") or "").strip()
    if res_addr:
        res_ok, res_reason = validate_meaningful_address(res_addr, "Residential Address")
        if not res_ok:
            return JSONResponse(
                status_code=422,
                content={
                    "detail": res_reason,
                    "is_valid_complaint": False,
                    "detected_language": "Unknown",
                    "rejection_reason": res_reason,
                },
            )

    # Hard Gate: 2-layer semantic complaint validation
    validation = validate_complaint_semantics(
        form_data=form_data,
        fir_text=fir_text,
        language=language,
    )
    if not validation.get("is_valid_complaint", False):
        rejection_reason = validation.get(
            "rejection_reason",
            "Complaint description did not pass validity checks. Please describe a genuine incident.",
        )
        return JSONResponse(
            status_code=422,
            content={
                "detail": rejection_reason,
                "is_valid_complaint": False,
                "detected_language": validation.get("detected_language", "Unknown"),
                "rejection_reason": rejection_reason,
            },
        )

    raw_sections = (
        data.get("selectedSectionObjects")
        or data.get("selectedSections")
        or form_data.get("selectedSections")
        or session.get("analysis", {}).get("detectedSections")
    )
    if not raw_sections:
        raw_sections = detect_bns_sections(narrative or fir_text, category)
    bns_records = build_bns_records_from_codes(raw_sections)

    evidence_files_input = (
        data.get("evidenceNames")
        or form_data.get("evidenceFiles")
        or session.get("evidenceNames")
        or []
    )
    evidence_names = [
        f.get("name", "attachment") if isinstance(f, dict) else str(f)
        for f in evidence_files_input
        if f
    ]

    tracking_id = f"CMP-2026-{uuid4().hex[:5].upper()}"
    timestamp = datetime.now(timezone.utc).isoformat()
    citizen_name = (
        str(form_data.get("reporterName") or "").strip()
        or current_user.get("name")
        or "Citizen Complainant"
    )
    phone = (
        str(form_data.get("reporterPhone") or "").strip()
        or current_user.get("mobile")
        or "Not provided"
    )
    email = str(form_data.get("reporterEmail") or "").strip()
    police_station = (
        str(form_data.get("policeStation") or "").strip()
        or f"Nearest Station - {location_str}"
    )
    initial_note = (
        "Complaint registered and saved in NyayaAssist. "
        "Review pending by the concerned police station (Thane)."
    )

    complaint_record = {
        "trackingId": tracking_id,
        "user_id": current_user["sub"],
        "userCode": current_user.get("userCode", ""),
        "isDemo": False,
        "citizenName": citizen_name,
        "complainantName": citizen_name,
        "phone": phone,
        "email": email,
        "language": language,
        "category": category,
        "urgency": _infer_urgency(category, narrative or fir_text, bns_records),
        "status": "Submitted",
        "currentStageIndex": 0,
        "bnsSections": bns_records,
        "narrative": narrative or fir_text,
        "firText": fir_text,
        "location": location_str,
        "reporterAddress": res_addr,
        "evidenceFiles": evidence_names,
        "policeStation": police_station,
        "latestNote": initial_note,
        "officerNote": initial_note,
        "reviewRemarks": initial_note,
        "createdAt": timestamp,
        "submittedAt": timestamp,
        "updatedAt": timestamp,
        "lastUpdated": timestamp,
    }

    audio_url = None
    tts_source = fir_text or narrative
    if tts_source:
        try:
            audio_data = convert_text_to_speech(tts_source, language)
            if audio_data:
                audio_key = f"complaints/{tracking_id}/complaint_audio.mp3"
                upload_file(audio_data, audio_key, "audio/mpeg")
                audio_url = generate_file_url(audio_key)
                complaint_record["audioUrl"] = audio_url
        except Exception as error:
            print("Audio processing error:", error)

    save_complaint(complaint_record)

    save_alert_log(
        {
            "id": f"SNS-{uuid4().hex[:6].upper()}",
            "trackingId": tracking_id,
            "citizenName": citizen_name,
            "channels": ["SMS", "Email"] if email else ["SMS"],
            "phone": phone,
            "email": email,
            "status": "Submitted",
            "policeStation": police_station,
            "message": f"NyayaAssist Confirmation: Your FIR draft {tracking_id} is logged and routed to {police_station}.",
            "timestamp": timestamp,
        }
    )

    short_summary = (narrative or fir_text)[:120].strip()
    create_notification(
        {
            "id": f"NOTIF-{uuid4().hex[:8].upper()}",
            "user_id": current_user["sub"],
            "complaint_id": tracking_id,
            "event_type": "COMPLAINT_SUBMITTED",
            "title": f"Complaint Submitted ({tracking_id})",
            "message": f'Review pending at {police_station}. Summary: "{short_summary}"',
            "is_read": False,
            "created_at": timestamp,
        }
    )

    if email:
        background_tasks.add_task(
            send_email_reminder,
            email,
            f"NyayaAssist FIR Submitted: {tracking_id}",
            f"Your complaint {tracking_id} has been recorded ({police_station}). Review is pending.",
        )

    return {
        "trackingId": tracking_id,
        "status": "Submitted",
        "audioUrl": audio_url,
        "timestamp": timestamp,
    }


@app.get("/api/complaints/track/{tracking_id}")
def track(tracking_id: str, current_user: dict = Depends(get_current_user)):
    complaint = get_complaint(tracking_id)
    if complaint is None:
        raise HTTPException(status_code=404, detail="Complaint not found")

    if current_user.get("role") != "admin" and complaint.get("user_id") != current_user.get("sub"):
        raise HTTPException(
            status_code=403,
            detail="Access denied: you do not have permission to view another citizen's complaint.",
        )

    bns_codes = [
        sec.get("bns") if isinstance(sec, dict) else str(sec)
        for sec in (complaint.get("bnsSections") or [])
    ]
    return {
        **complaint,
        "found": True,
        "bnsSections": bns_codes,
        "narrativeSummary": str(complaint.get("narrative") or "")[:220],
    }


@app.get("/api/complaints")
def get_my_or_admin_complaints(current_user: dict = Depends(get_current_user)):
    if current_user.get("role") == "admin":
        return list_complaints(user_id=None)
    return list_complaints(user_id=current_user["sub"])


@app.get("/api/admin/complaints")
def get_admin_complaints(
    status: str | None = None,
    severity: str | None = None,
    q: str | None = None,
    _admin: dict = Depends(require_admin),
):
    items = list_complaints(user_id=None)
    if status and status != "All":
        items = [c for c in items if c.get("status") == status]
    if severity and severity != "All":
        items = [c for c in items if c.get("urgency") == severity]
    if q and q.strip():
        needle = q.strip().lower()
        items = [
            c
            for c in items
            if needle in str(c.get("trackingId", "")).lower()
            or needle in str(c.get("citizenName", "")).lower()
            or needle in str(c.get("policeStation", "")).lower()
            or needle in str(c.get("narrative", "")).lower()
        ]
    return items


@app.patch("/api/complaints/{tracking_id}/status")
@app.patch("/api/admin/complaints/{tracking_id}")
def patch_complaint_status(
    tracking_id: str,
    data: dict,
    background_tasks: BackgroundTasks,
    _admin: dict = Depends(require_admin),
):
    updated = update_complaint_record(tracking_id, data)
    if updated is None:
        raise HTTPException(status_code=404, detail="Complaint not found")

    channels = [str(c).upper() for c in (data.get("notifyChannel") or ["sms", "email"])]
    alert_entry = save_alert_log(
        {
            "id": f"SNS-{uuid4().hex[:6].upper()}",
            "trackingId": updated["trackingId"],
            "citizenName": updated.get("citizenName", "Citizen"),
            "channels": channels,
            "phone": updated.get("phone", ""),
            "email": updated.get("email", ""),
            "status": updated.get("status", "Submitted"),
            "policeStation": updated.get("policeStation", ""),
            "message": (
                f"NyayaAssist Update: Your complaint {updated['trackingId']} is now "
                f'"{updated["status"]}" ({updated.get("policeStation") or "Police Station"}).'
            ),
            "timestamp": updated.get("updatedAt"),
        }
    )

    owner_user_id = updated.get("user_id")
    if owner_user_id and owner_user_id != "demo-seed":
        remark_text = updated.get("reviewRemarks") or updated.get("officerNote") or "Updated by reviewing officer."
        create_notification(
            {
                "id": f"NOTIF-{uuid4().hex[:8].upper()}",
                "user_id": owner_user_id,
                "complaint_id": updated["trackingId"],
                "event_type": "COMPLAINT_REVIEWED",
                "title": f"Status Updated: {updated['status']} ({updated['trackingId']})",
                "message": f'Remark: {remark_text} | Updated at {updated.get("updatedAt")}',
                "is_read": False,
                "created_at": updated.get("updatedAt"),
            }
        )
        if updated.get("email"):
            background_tasks.add_task(
                send_email_reminder,
                updated["email"],
                f"NyayaAssist Update ({updated['trackingId']}): {updated['status']}",
                f"Status updated to {updated['status']}. Officer Remark: {remark_text}",
            )

    return {
        "ok": True,
        "complaint": updated,
        "alert": alert_entry,
    }


@app.delete("/api/complaints/{tracking_id}")
@app.delete("/api/admin/complaints/{tracking_id}")
def delete_complaint_route(
    tracking_id: str,
    _admin: dict = Depends(require_admin),
):
    deleted = delete_complaint_record(tracking_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Complaint not found")
    return {"ok": True, "deletedTrackingId": tracking_id}


@app.get("/api/alerts/logs")
def alerts_logs(_admin: dict = Depends(require_admin)):
    return get_alert_logs(limit=50)


# ==================================================
# NOTIFICATIONS & REMINDERS
# ==================================================


@app.get("/api/notifications")
def get_user_notifications(current_user: dict = Depends(get_current_user)):
    items = list_notifications(current_user["sub"], limit=50)
    unread_count = sum(1 for item in items if not item.get("is_read"))
    return {
        "notifications": items,
        "unreadCount": unread_count,
    }


@app.patch("/api/notifications/{notification_id}/read")
def read_single_notification(
    notification_id: str,
    current_user: dict = Depends(get_current_user),
):
    notif = get_notification_by_id(notification_id)
    if notif is None:
        raise HTTPException(status_code=404, detail="Notification not found")
    if notif.get("user_id") != current_user.get("sub") and current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Access denied: cannot modify another user's notification.")
    mark_notification_read(notification_id)
    return {"ok": True, "id": notification_id}


@app.patch("/api/notifications/read-all")
def read_all_notifications(current_user: dict = Depends(get_current_user)):
    updated_count = mark_all_notifications_read(current_user["sub"])
    return {"ok": True, "markedCount": updated_count}


# ==================================================
# AUDIO TRANSCRIPTION & EVIDENCE OCR
# ==================================================


@app.post("/api/complaints/transcribe")
async def transcribe_audio(
    audio: UploadFile = File(...),
    language: str = Form("hi-IN"),
):
    allowed_types = {
        "audio/mpeg": "mp3",
        "audio/mp3": "mp3",
        "audio/mp4": "mp4",
        "audio/wav": "wav",
        "audio/x-wav": "wav",
        "audio/webm": "webm",
        "video/webm": "webm",
        "audio/ogg": "ogg",
    }

    base_type = (audio.content_type or "").split(";")[0].strip().lower()
    if base_type not in allowed_types:
        raise HTTPException(status_code=400, detail="Unsupported audio format")

    audio_bytes = await audio.read()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Audio file is empty")

    extension = allowed_types[base_type]
    audio_key = f"audio/{uuid4()}.{extension}"

    try:
        upload_file(audio_bytes, audio_key, base_type)
        result = transcribe_audio_bytes(audio_bytes, language=language, media_format=extension)
        return {
            **result,
            "audioUrl": generate_file_url(audio_key),
        }
    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))


@app.get("/api/complaints/transcribe/{job_name}")
def transcribe_status(job_name: str):
    return get_transcription(job_name)


@app.post("/api/complaints/extract")
async def extract_evidence(file: UploadFile = File(...)):
    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty")

    safe_name = Path(file.filename or "evidence.bin").name
    file_key = f"evidence/{uuid4().hex[:8]}_{safe_name}"
    content_type = (file.content_type or "application/octet-stream").split(";")[0].strip()

    try:
        upload_file(file_bytes, file_key, content_type)
        extracted = extract_bill_details(
            file_bytes,
            filename=safe_name,
            content_type=content_type,
        )
        return {
            "fileName": safe_name,
            "fileUrl": generate_file_url(file_key),
            **extracted,
        }
    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))
