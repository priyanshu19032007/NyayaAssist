from contextlib import asynccontextmanager
from datetime import datetime, timezone
import json
import logging
from pathlib import Path
import random
import re
from typing import Any, Literal
import urllib.error
import urllib.request
from uuid import uuid4

import httpx
from fastapi import (
    BackgroundTasks,
    Depends,
    FastAPI,
    File,
    Form,
    HTTPException,
    Query,
    Request,
    UploadFile,
)
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, Field

from config import ALLOWED_ORIGINS, IS_PRODUCTION, UPLOADS_DIR, has_aws_credentials
from database.neon_db import (
    count_users,
    create_complaints_table,
    create_notification,
    create_user_record,
    delete_complaint_record,
    delete_user_account,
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
    soft_delete_complaint_record,
    update_complaint_record,
    update_user_profile,
)
from services.aadhaar_ocr_service import (
    AadhaarValidationError,
    OcrUnavailableError,
    verify_aadhaar_upload,
)
from services.auth_service import (
    assert_otp_verified,
    authenticate_demo_role,
    authenticate_unified_login,
    create_access_token,
    get_current_user,
    hash_aadhaar_number,
    hash_dob_password,
    normalize_mobile,
    require_admin,
    send_email_reminder,
    send_mobile_otp,
    verify_media_signature,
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
from services.rate_limiter import enforce_rate_limit
from services.s3_service import generate_file_url, get_local_file_path, upload_file
from services.textract_services import extract_bill_details
from services.transcribe_service import get_transcription, transcribe_audio_bytes
from services.upload_validator import (
    MAX_AADHAAR_UPLOAD_BYTES,
    MAX_EVIDENCE_UPLOAD_BYTES,
    validate_audio_upload,
    validate_document_upload,
)

logger = logging.getLogger("nyayaassist.api")

_TRACKING_ID_RE = re.compile(r"^[A-Za-z0-9\-]{3,64}$")
_PINCODE_RE = re.compile(r"^[0-9]{6}$")
_CTRL_CHARS_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_MAX_SESSIONS = 300


def _clean_text(value: Any, max_len: int = 5000) -> str:
    cleaned = _CTRL_CHARS_RE.sub("", str(value or "")).strip()
    return cleaned[:max_len]


def _validate_tracking_id(tracking_id: str) -> str:
    cleaned = str(tracking_id or "").strip().upper()
    if not _TRACKING_ID_RE.fullmatch(cleaned):
        raise HTTPException(status_code=400, detail="Invalid tracking ID format.")
    return cleaned


@asynccontextmanager
async def lifespan(_app: FastAPI):
    try:
        UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    except OSError:
        pass
    create_complaints_table()
    yield


app = FastAPI(
    title="NyayaAssist Backend",
    debug=False,
    docs_url=None if IS_PRODUCTION else "/docs",
    redoc_url=None if IS_PRODUCTION else "/redoc",
    openapi_url=None if IS_PRODUCTION else "/openapi.json",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.middleware("http")
async def apply_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    if request.url.path.startswith("/api/"):
        response.headers.setdefault("Cache-Control", "no-store")
    return response


@app.exception_handler(Exception)
async def safe_unhandled_exception_handler(_request: Request, exc: Exception):
    logger.error("Unhandled backend error: %s", type(exc).__name__)
    return JSONResponse(
        status_code=500,
        content={"detail": "An unexpected internal error occurred."},
    )


sessions: dict[str, dict] = {}


def _store_session(session_id: str, payload: dict):
    if len(sessions) >= _MAX_SESSIONS and session_id not in sessions:
        oldest = next(iter(sessions), None)
        if oldest:
            sessions.pop(oldest, None)
    sessions[session_id] = payload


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


class SendOtpRequest(BaseModel):
    mobile: str = Field(..., min_length=10, max_length=16)


class VerifyOtpRequest(BaseModel):
    mobile: str = Field(..., min_length=10, max_length=16)
    otp: str = Field(..., min_length=4, max_length=10)


class LoginRequest(BaseModel):
    loginId: str = Field(..., min_length=1, max_length=64)
    password: str = Field(..., min_length=1, max_length=128)
    remember_me: bool = False


class DemoLoginRequest(BaseModel):
    role: Literal["citizen", "admin", "officer"]


class ComplaintFormPayload(BaseModel):
    model_config = {"extra": "ignore"}

    category: str = Field(default="other", max_length=32)
    reporterName: str = Field(default="", max_length=120)
    guardianName: str = Field(default="", max_length=120)
    reporterPhone: str = Field(default="", max_length=20)
    reporterEmail: str = Field(default="", max_length=160)
    reporterAddress: str = Field(default="", max_length=400)
    incidentDate: str = Field(default="", max_length=32)
    incidentTime: str = Field(default="", max_length=64)
    location: str = Field(default="", max_length=400)
    locationSource: str = Field(default="", max_length=16)
    gpsLocation: str = Field(default="", max_length=400)
    policeStation: str = Field(default="", max_length=200)
    districtState: str = Field(default="", max_length=160)
    accusedDetails: str = Field(default="", max_length=500)
    narrative: str = Field(default="", max_length=5000)
    refinedNarrative: str = Field(default="", max_length=6000)
    formalStatement: str = Field(default="", max_length=6000)
    hasEditedFirText: bool = False
    selectedSections: list[Any] = Field(default_factory=list, max_length=20)
    evidenceFiles: list[Any] = Field(default_factory=list, max_length=10)

    def to_sanitized_dict(self) -> dict:
        raw = self.model_dump()
        for key in (
            "category", "reporterName", "guardianName", "reporterPhone",
            "reporterEmail", "reporterAddress", "incidentDate", "incidentTime",
            "location", "locationSource", "gpsLocation", "policeStation",
            "districtState", "accusedDetails", "narrative", "refinedNarrative",
            "formalStatement",
        ):
            raw[key] = _clean_text(raw.get(key, ""), max_len=6000)
        return raw


class AnalyzeRequest(BaseModel):
    formData: ComplaintFormPayload
    lang: str = Field(default="en", max_length=16)
    hasAudio: bool = False
    evidenceCount: int = Field(default=0, ge=0, le=10)
    evidenceNames: list[str] = Field(default_factory=list, max_length=10)


class VerifyRequest(BaseModel):
    formData: ComplaintFormPayload
    summaryText: str = Field(default="", max_length=8000)
    firText: str = Field(default="", max_length=8000)
    selectedSections: list[Any] | None = Field(default=None, max_length=20)
    selectedSectionObjects: list[Any] | None = Field(default=None, max_length=20)
    lang: str = Field(default="en", max_length=16)


class FollowUpRequest(BaseModel):
    sessionId: str | None = Field(default=None, max_length=64)
    answers: dict[str, str] = Field(default_factory=dict)
    skipped: bool = False
    round: int = Field(default=1, ge=1, le=2)
    formData: ComplaintFormPayload | None = None
    lang: str = Field(default="en", max_length=16)


class FinalizeRequest(BaseModel):
    sessionId: str | None = Field(default=None, max_length=64)
    formData: ComplaintFormPayload
    firText: str = Field(default="", max_length=12000)
    selectedSections: list[Any] | None = Field(default=None, max_length=20)
    selectedSectionObjects: list[Any] | None = Field(default=None, max_length=20)
    evidenceNames: list[str] | None = Field(default=None, max_length=10)
    lang: str = Field(default="en", max_length=16)


class StatusUpdateRequest(BaseModel):
    status: Literal[
        "Submitted",
        "Pending",
        "Under Review",
        "Verified",
        "Verified by Thane",
        "Action Taken",
        "Under Investigation",
        "Rejected",
    ] | None = None
    currentStageIndex: int | None = Field(default=None, ge=0, le=2)
    policeStation: str | None = Field(default=None, max_length=200)
    officerNote: str | None = Field(default=None, max_length=2000)
    reviewRemarks: str | None = Field(default=None, max_length=2000)
    latestNote: str | None = Field(default=None, max_length=2000)
    notifyChannel: list[Literal["sms", "email", "SMS", "Email"]] = Field(
        default_factory=lambda: ["sms", "email"], max_length=4
    )


class ProfileUpdateRequest(BaseModel):
    model_config = {"extra": "ignore"}

    email: str = Field(default="", max_length=255)
    address: str = Field(default="", max_length=500)
    emergencyContact: str = Field(default="", max_length=24)
    preferredLanguage: str = Field(default="", max_length=32)


def _format_masked_aadhaar(last4: str) -> str:
    digits = re.sub(r"\D", "", str(last4 or ""))[-4:]
    return f"XXXX-XXXX-{digits}" if digits else "XXXX-XXXX-XXXX"


def _serialize_citizen_profile(db_user: dict, is_demo: bool = False) -> dict:
    last4 = re.sub(r"\D", "", str(db_user.get("aadhaar_last4") or ""))[-4:]
    is_demo_account = bool(is_demo or db_user.get("id") == "demo-citizen-01")
    return {
        "id": db_user["id"],
        "userCode": db_user["user_code"],
        "fullName": db_user["verified_name"],
        "verifiedDob": db_user["verified_dob"],
        "dob": db_user["verified_dob"],
        "mobile": "" if db_user["id"] == "demo-citizen-01" else db_user["mobile"],
        "aadhaarLast4": last4,
        "maskedAadhaar": _format_masked_aadhaar(last4),
        "email": db_user.get("email") or "",
        "address": db_user.get("address") or "",
        "emergencyContact": db_user.get("emergency_contact") or "",
        "preferredLanguage": db_user.get("preferred_language") or "",
        "role": db_user.get("role", "user"),
        "isVerified": bool(db_user.get("is_verified", True)),
        "isDemo": is_demo_account,
    }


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


@app.get("/uploads/{object_path:path}")
def serve_signed_media(
    object_path: str,
    exp: int = Query(..., ge=1),
    sig: str = Query(..., min_length=16, max_length=128),
):
    if not object_path.startswith("complaints/") or not object_path.endswith(".mp3"):
        raise HTTPException(status_code=403, detail="Access denied.")
    try:
        file_path, safe_key = get_local_file_path(object_path)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid media path.")

    if not verify_media_signature(safe_key, exp, sig):
        raise HTTPException(status_code=403, detail="Invalid or expired media signature.")
    if not file_path.is_file():
        raise HTTPException(status_code=404, detail="Media file not found.")

    return FileResponse(
        path=str(file_path),
        media_type="audio/mpeg",
        headers={"X-Content-Type-Options": "nosniff"},
    )


@app.get("/api/location/reverse")
async def reverse_geocode_location(
    request: Request,
    lat: float = Query(..., ge=-90.0, le=90.0),
    lon: float = Query(..., ge=-180.0, le=180.0),
):
    enforce_rate_limit(request, "reverse_geo", max_requests=30, window_seconds=60)
    headers = {
        "User-Agent": "NyayaAssist-CitizenPortal/1.0",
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
    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Unable to reach location service.",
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


@app.get("/api/pincode/{pin}")
def lookup_pincode(request: Request, pin: str):
    """Read-only proxy for India Post PIN lookup when CSP blocks direct client calls."""
    enforce_rate_limit(request, "pincode_lookup", max_requests=60, window_seconds=60)
    cleaned_pin = str(pin or "").strip()
    if not _PINCODE_RE.fullmatch(cleaned_pin):
        raise HTTPException(status_code=400, detail="PIN code must be exactly 6 digits.")

    req = urllib.request.Request(
        f"https://api.postalpincode.in/pincode/{cleaned_pin}",
        headers={
            "User-Agent": (
                "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
                "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
            ),
            "Accept": "application/json, text/plain, */*",
        },
        method="GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=12.0) as resp:
            status_code = getattr(resp, "status", 200)
            if status_code != 200:
                raise HTTPException(status_code=502, detail="Postal PIN lookup service returned an error.")
            raw_body = resp.read().decode("utf-8", errors="replace")
    except HTTPException:
        raise
    except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError, OSError):
        raise HTTPException(status_code=503, detail="Unable to reach postal PIN lookup service.")

    try:
        return json.loads(raw_body)
    except ValueError:
        raise HTTPException(status_code=502, detail="Invalid response from postal PIN lookup service.")


@app.post("/api/auth/send-otp")
def auth_send_otp(request: Request, data: SendOtpRequest):
    enforce_rate_limit(request, "send_otp", max_requests=5, window_seconds=300, persistent=True)
    try:
        return send_mobile_otp(data.mobile)
    except HTTPException:
        raise
    except ValueError as err:
        raise HTTPException(status_code=400, detail=str(err))
    except Exception as err:
        logger.error("Send OTP failed unexpectedly: %s", type(err).__name__)
        raise HTTPException(
            status_code=500,
            detail="Unable to generate OTP right now. Please try again.",
        )


@app.post("/api/auth/verify-otp")
def auth_verify_otp(request: Request, data: VerifyOtpRequest):
    enforce_rate_limit(request, "verify_otp", max_requests=10, window_seconds=300, persistent=True)
    try:
        return verify_mobile_otp(data.mobile, data.otp)
    except HTTPException:
        raise
    except ValueError as err:
        raise HTTPException(status_code=400, detail=str(err))
    except Exception as err:
        logger.error("Verify OTP failed unexpectedly: %s", type(err).__name__)
        raise HTTPException(
            status_code=500,
            detail="Unable to verify OTP right now. Please try again.",
        )


@app.post("/api/auth/register")
async def auth_register(
    request: Request,
    fullName: str = Form(..., min_length=2, max_length=120),
    dob: str = Form(..., min_length=6, max_length=32),
    mobile: str = Form(..., min_length=10, max_length=16),
    otpVerificationToken: str = Form("", max_length=2048),
    aadhaarImage: UploadFile = File(...),
):
    enforce_rate_limit(request, "register", max_requests=5, window_seconds=600, persistent=True)
    entered_name = _clean_text(fullName, max_len=120)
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

    file_bytes, fname, base_type = await validate_document_upload(
        aadhaarImage,
        max_bytes=MAX_AADHAAR_UPLOAD_BYTES,
        label="aadhaar",
    )

    try:
        ocr_result = verify_aadhaar_upload(
            file_bytes=file_bytes,
            filename=fname,
            content_type=base_type,
            entered_name=entered_name,
            entered_dob=_clean_text(dob, max_len=32),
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

    try:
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
    except ValueError as err:
        raise HTTPException(status_code=409, detail=str(err))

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
            "Verification Complete (1-Time Only). For future logins, use your Login ID "
            f"({created['mobile']} / {created['user_code']}) and DOB as Password."
        ),
    }


@app.post("/api/auth/login")
def auth_login(request: Request, data: LoginRequest):
    enforce_rate_limit(request, "login", max_requests=10, window_seconds=300, persistent=True)
    return authenticate_unified_login(
        login_id=_clean_text(data.loginId, max_len=64),
        dob_password=_clean_text(data.password, max_len=128),
        remember_me=data.remember_me,
    )


@app.post("/api/auth/demo-login")
def auth_demo_login(request: Request, data: DemoLoginRequest):
    enforce_rate_limit(request, "demo_login", max_requests=30, window_seconds=300, persistent=True)
    return authenticate_demo_role(data.role)


@app.post("/api/auth/demo-officer")
def auth_demo_officer(request: Request):
    enforce_rate_limit(request, "demo_login", max_requests=30, window_seconds=300, persistent=True)
    return authenticate_demo_role("admin")


@app.get("/api/auth/me")
def auth_me(current_user: dict = Depends(get_current_user)):
    is_demo = bool(current_user.get("isDemo"))
    if current_user.get("role") == "admin":
        return {
            "id": current_user.get("sub", "admin"),
            "userCode": current_user.get("userCode", ""),
            "mobile": "",
            "fullName": current_user.get("name", "Admin"),
            "role": "admin",
            "isVerified": True,
            "isDemo": is_demo,
        }

    db_user = get_user_by_id(current_user["sub"])
    if not db_user:
        raise HTTPException(status_code=401, detail="User account no longer exists.")

    is_demo_account = is_demo or db_user["id"] == "demo-citizen-01"
    return {
        "id": db_user["id"],
        "userCode": db_user["user_code"],
        "mobile": "" if db_user["id"] == "demo-citizen-01" else db_user["mobile"],
        "fullName": db_user["verified_name"],
        "verifiedDob": db_user["verified_dob"],
        "aadhaarLast4": db_user["aadhaar_last4"],
        "role": db_user.get("role", "user"),
        "isVerified": db_user["is_verified"],
        "isDemo": is_demo_account,
    }


@app.get("/api/user/profile")
def get_citizen_profile(current_user: dict = Depends(get_current_user)):
    if current_user.get("role") == "admin":
        raise HTTPException(status_code=403, detail="Citizen account required.")

    db_user = get_user_by_id(current_user["sub"])
    if not db_user:
        raise HTTPException(status_code=401, detail="User account no longer exists.")

    return _serialize_citizen_profile(db_user, is_demo=bool(current_user.get("isDemo")))


@app.patch("/api/user/profile")
def patch_citizen_profile(
    request: Request,
    data: ProfileUpdateRequest,
    current_user: dict = Depends(get_current_user),
):
    enforce_rate_limit(
        request,
        "profile_update",
        max_requests=30,
        window_seconds=60,
        subject_key=current_user["sub"],
    )
    if current_user.get("role") == "admin":
        raise HTTPException(status_code=403, detail="Citizen account required.")

    db_user = get_user_by_id(current_user["sub"])
    if not db_user:
        raise HTTPException(status_code=401, detail="User account no longer exists.")

    email = _clean_text(data.email, max_len=255)
    if email and not re.fullmatch(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email):
        raise HTTPException(status_code=422, detail="Please enter a valid email address.")

    address = _clean_text(data.address, max_len=500)

    emergency_contact = _clean_text(data.emergencyContact, max_len=24)
    if emergency_contact:
        digits = re.sub(r"\D", "", emergency_contact)
        if re.search(r"[A-Za-z]", emergency_contact) or len(digits) < 10 or len(digits) > 15:
            raise HTTPException(
                status_code=422,
                detail="Please enter a valid 10-digit emergency contact number.",
            )

    preferred_language = _clean_text(data.preferredLanguage, max_len=32)

    updated = update_user_profile(
        current_user["sub"],
        email=email,
        address=address,
        emergency_contact=emergency_contact,
        preferred_language=preferred_language,
    )
    if not updated:
        raise HTTPException(status_code=401, detail="User account no longer exists.")

    return {
        "ok": True,
        "profile": _serialize_citizen_profile(updated, is_demo=bool(current_user.get("isDemo"))),
    }


@app.delete("/api/user/account")
def delete_citizen_account(
    request: Request,
    current_user: dict = Depends(get_current_user),
):
    enforce_rate_limit(
        request,
        "delete_account",
        max_requests=10,
        window_seconds=300,
        subject_key=current_user["sub"],
    )
    if current_user.get("role") == "admin":
        raise HTTPException(
            status_code=403,
            detail="Admin accounts cannot be deleted via the citizen portal.",
        )

    db_user = get_user_by_id(current_user["sub"])
    if not db_user:
        raise HTTPException(status_code=401, detail="User account no longer exists.")

    deleted = delete_user_account(current_user["sub"])
    if not deleted:
        raise HTTPException(status_code=404, detail="User account not found.")

    return {
        "ok": True,
        "deletedUserId": current_user["sub"],
        "message": "Your account has been deleted. Existing complaint audit records remain preserved.",
    }


@app.post("/api/complaints/analyze")
def analyze(
    request: Request,
    data: AnalyzeRequest,
    current_user: dict = Depends(get_current_user),
):
    enforce_rate_limit(request, "analyze", max_requests=30, window_seconds=60)
    session_id = str(uuid4())
    form_data = data.formData.to_sanitized_dict()
    language = _clean_text(data.lang, max_len=16) or "en"

    result = analyze_complaint(
        complaint=form_data,
        language=language,
        has_audio=data.hasAudio,
        evidence_count=data.evidenceCount,
    )

    if not result.get("is_valid_complaint", True):
        rejection = result.get("rejection_reason") or "Please enter a genuine incident description."
        return JSONResponse(
            status_code=422,
            content={
                "detail": rejection,
                "is_valid_complaint": False,
                "detected_language": result.get("detectedLanguage", "Unknown"),
                "rejection_reason": rejection,
            },
        )

    _store_session(
        session_id,
        {
            "user_id": current_user["sub"],
            "formData": form_data,
            "analysis": result,
            "language": language,
            "evidenceNames": [_clean_text(name, 120) for name in data.evidenceNames if name],
        },
    )

    questions = result.get("questions") or []
    return {
        "sessionId": session_id,
        "needsFollowUp": bool(questions),
        "questions": questions,
        "refinedNarrative": result.get("refinedNarrative", ""),
        "formalStatement": result.get("formalStatement", ""),
        "extractedEntities": result.get("extractedEntities", {}),
        "detectedSections": result.get("detectedSections", []),
        "requiredDocuments": result.get("requiredDocuments", []),
        "needsDeepVerification": bool(result.get("needsDeepVerification")),
        "classificationLabel": result.get("classificationLabel", ""),
        "detectedLanguage": result.get("detectedLanguage", "English"),
        "aiUsed": bool(result.get("aiUsed")),
    }


@app.post("/api/complaints/verify")
def verify_complaint(
    request: Request,
    data: VerifyRequest,
    _current_user: dict = Depends(get_current_user),
):
    enforce_rate_limit(request, "verify", max_requests=30, window_seconds=60)
    form_data = data.formData.to_sanitized_dict()
    summary_text = _clean_text(data.summaryText or data.firText, max_len=8000)
    selected_sections = (
        data.selectedSectionObjects
        or data.selectedSections
        or form_data.get("selectedSections")
    )
    language = _clean_text(data.lang, max_len=16) or "en"

    return verify_complaint_summary(
        form_data=form_data,
        summary_text=summary_text,
        selected_sections=selected_sections,
        language=language,
    )


@app.post("/api/complaints/followup")
def followup(
    request: Request,
    data: FollowUpRequest,
    current_user: dict = Depends(get_current_user),
):
    enforce_rate_limit(request, "followup", max_requests=30, window_seconds=60)
    session_id = data.sessionId or str(uuid4())
    session = sessions.get(session_id)
    if session and session.get("user_id") != current_user["sub"] and current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Access denied to this complaint session.")

    session_data = session or {}
    form_data = (
        data.formData.to_sanitized_dict()
        if data.formData is not None
        else (session_data.get("formData") or {})
    )
    language = _clean_text(data.lang or session_data.get("language") or "en", max_len=16)
    sanitized_answers = {
        _clean_text(k, 40): _clean_text(v, 1000)
        for k, v in list((data.answers or {}).items())[:10]
    }

    result = process_followup(
        form_data=form_data,
        answers=sanitized_answers,
        skipped=data.skipped,
        round_num=data.round,
        language=language,
    )

    _store_session(
        session_id,
        {
            **session_data,
            "user_id": current_user["sub"],
            "formData": form_data,
            "analysis": {**session_data.get("analysis", {}), **result},
            "language": language,
        },
    )

    return {
        "sessionId": session_id,
        "needsFollowUp": bool(result.get("needsFollowUp")),
        "questions": result.get("questions", []),
        "refinedNarrative": result.get("refinedNarrative", ""),
        "formalStatement": result.get("formalStatement", ""),
        "extractedEntities": result.get("extractedEntities", {}),
        "detectedSections": result.get("detectedSections", []),
        "requiredDocuments": result.get("requiredDocuments", []),
        "needsDeepVerification": bool(result.get("needsDeepVerification")),
        "classificationLabel": result.get("classificationLabel", ""),
        "aiUsed": bool(result.get("aiUsed")),
    }


@app.post("/api/complaints/finalize")
def finalize(
    request: Request,
    data: FinalizeRequest,
    background_tasks: BackgroundTasks,
    current_user: dict = Depends(get_current_user),
):
    enforce_rate_limit(
        request,
        "finalize",
        max_requests=10,
        window_seconds=300,
        persistent=True,
        subject_key=current_user["sub"],
    )
    session = {}
    if data.sessionId and data.sessionId in sessions:
        candidate = sessions[data.sessionId]
        if candidate.get("user_id") != current_user["sub"] and current_user.get("role") != "admin":
            raise HTTPException(status_code=403, detail="Access denied to this complaint session.")
        session = candidate

    form_data = {**(session.get("formData") or {}), **data.formData.to_sanitized_dict()}
    language = _clean_text(data.lang or session.get("language") or "en", max_len=16)

    narrative = (
        str(form_data.get("formalStatement") or "").strip()
        or str(form_data.get("refinedNarrative") or "").strip()
        or str(session.get("analysis", {}).get("formalStatement") or "").strip()
        or str(form_data.get("narrative") or "").strip()
    )
    fir_text = _clean_text(data.firText or narrative, max_len=12000)
    category = str(form_data.get("category") or "other")
    session_entities = session.get("analysis", {}).get("extractedEntities") or {}

    location_str = (
        str(session_entities.get("placeOfOccurrence") or "").strip()
        or str(form_data.get("location") or "").strip()
    )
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
        data.selectedSectionObjects
        or data.selectedSections
        or form_data.get("selectedSections")
        or session.get("analysis", {}).get("detectedSections")
    )
    if not raw_sections:
        raw_sections = detect_bns_sections(narrative or fir_text, category)
    bns_records = build_bns_records_from_codes(raw_sections)

    evidence_files_input = (
        data.evidenceNames
        or form_data.get("evidenceFiles")
        or session.get("evidenceNames")
        or []
    )
    evidence_names = [
        _clean_text(f.get("name", "attachment") if isinstance(f, dict) else str(f), 120)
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
        "submittedViaDemo": bool(current_user.get("isDemo")),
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
        "incidentDate": str(session_entities.get("incidentDate") or form_data.get("incidentDate") or ""),
        "incidentTime": str(session_entities.get("incidentTime") or form_data.get("incidentTime") or ""),
        "accusedDetails": str(session_entities.get("accusedDetails") or form_data.get("accusedDetails") or ""),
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
            logger.warning("Audio synthesis skipped: %s", type(error).__name__)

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
    cleaned_id = _validate_tracking_id(tracking_id)
    complaint = get_complaint(cleaned_id)
    if complaint is None or (
        complaint.get("isDeletedByUser") and current_user.get("role") != "admin"
    ):
        raise HTTPException(status_code=404, detail="Complaint not found")

    is_public_seed_demo = bool(complaint.get("isDemo") and complaint.get("user_id") == "demo-seed")
    if (
        not is_public_seed_demo
        and current_user.get("role") != "admin"
        and complaint.get("user_id") != current_user.get("sub")
    ):
        raise HTTPException(
            status_code=403,
            detail="Access denied: you do not have permission to view another citizen's complaint.",
        )

    bns_codes = [
        sec.get("bns") if isinstance(sec, dict) else str(sec)
        for sec in (complaint.get("bnsSections") or [])
    ]
    officer_remark = (
        complaint.get("officerNote")
        or complaint.get("reviewRemarks")
        or complaint.get("latestNote")
        or ""
    )
    return {
        **complaint,
        "found": True,
        "status": complaint.get("status") or "Submitted",
        "officerNote": officer_remark,
        "latestNote": officer_remark,
        "bnsSections": bns_codes,
        "narrativeSummary": str(complaint.get("narrative") or "")[:220],
    }


@app.get("/api/complaints")
def get_my_or_admin_complaints(current_user: dict = Depends(get_current_user)):
    if current_user.get("role") == "admin":
        return list_complaints(user_id=None, include_deleted=True)
    return list_complaints(user_id=current_user["sub"], include_deleted=False)


@app.get("/api/admin/complaints")
def get_admin_complaints(
    status: str | None = Query(default=None, max_length=40),
    severity: str | None = Query(default=None, max_length=20),
    q: str | None = Query(default=None, max_length=100),
    _admin: dict = Depends(require_admin),
):
    items = list_complaints(user_id=None, include_deleted=True)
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
    data: StatusUpdateRequest,
    background_tasks: BackgroundTasks,
    _admin: dict = Depends(require_admin),
):
    cleaned_id = _validate_tracking_id(tracking_id)
    patch_dict = data.model_dump(exclude_none=True)
    for field in ("policeStation", "officerNote", "reviewRemarks", "latestNote"):
        if field in patch_dict:
            patch_dict[field] = _clean_text(patch_dict[field], 2000)

    updated = update_complaint_record(cleaned_id, patch_dict)
    if updated is None:
        raise HTTPException(status_code=404, detail="Complaint not found")

    channels = [str(c).upper() for c in data.notifyChannel]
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


@app.patch("/api/complaints/{tracking_id}/soft-delete")
def soft_delete_complaint_route(
    tracking_id: str,
    current_user: dict = Depends(get_current_user),
):
    cleaned_id = _validate_tracking_id(tracking_id)
    complaint = get_complaint(cleaned_id)
    if complaint is None or complaint.get("isDeletedByUser"):
        raise HTTPException(status_code=404, detail="Complaint not found")

    if complaint.get("user_id") != current_user.get("sub"):
        raise HTTPException(
            status_code=403,
            detail="Access denied: you can only delete your own complaint.",
        )

    updated = soft_delete_complaint_record(
        cleaned_id,
        deleted_by_user_id=current_user.get("sub"),
    )
    if updated is None:
        raise HTTPException(status_code=404, detail="Complaint not found")

    citizen_name = str(
        updated.get("citizenName")
        or updated.get("complainantName")
        or current_user.get("name")
        or "Citizen"
    ).strip()
    timestamp = updated.get("deletedAt") or datetime.now(timezone.utc).isoformat()
    admin_notification = create_notification(
        {
            "id": f"NOTIF-{uuid4().hex[:8].upper()}",
            "user_id": "admin",
            "complaint_id": cleaned_id,
            "tracking_id": cleaned_id,
            "event_type": "user_deleted",
            "type": "user_deleted",
            "title": f"Complaint Deleted ({cleaned_id})",
            "message": f"{citizen_name} deleted his/her complaint ({cleaned_id}).",
            "is_read": False,
            "created_at": timestamp,
            "timestamp": timestamp,
        }
    )

    return {
        "ok": True,
        "deletedTrackingId": cleaned_id,
        "isDeletedByUser": True,
        "notification": admin_notification,
    }


@app.delete("/api/complaints/{tracking_id}")
@app.delete("/api/admin/complaints/{tracking_id}")
def delete_complaint_route(
    tracking_id: str,
    _admin: dict = Depends(require_admin),
):
    cleaned_id = _validate_tracking_id(tracking_id)
    deleted = delete_complaint_record(cleaned_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Complaint not found")
    return {"ok": True, "deletedTrackingId": cleaned_id}


@app.get("/api/alerts/logs")
def alerts_logs(_admin: dict = Depends(require_admin)):
    return get_alert_logs(limit=50)


def _notification_target_ids(current_user: dict) -> list[str]:
    sub = str(current_user.get("sub") or "").strip()
    if current_user.get("role") == "admin":
        return list(dict.fromkeys([uid for uid in ("admin", sub) if uid]))
    return [sub] if sub else []


@app.get("/api/notifications")
def get_user_notifications(current_user: dict = Depends(get_current_user)):
    items = list_notifications(_notification_target_ids(current_user), limit=50)
    unread_count = sum(1 for item in items if not item.get("is_read"))
    return {
        "notifications": items,
        "unreadCount": unread_count,
    }


@app.patch("/api/notifications/read-all")
def read_all_notifications(current_user: dict = Depends(get_current_user)):
    updated_count = mark_all_notifications_read(_notification_target_ids(current_user))
    return {"ok": True, "markedCount": updated_count, "unreadCount": 0}


@app.patch("/api/notifications/{notification_id}/read")
def read_single_notification(
    notification_id: str,
    current_user: dict = Depends(get_current_user),
):
    notif = get_notification_by_id(_clean_text(notification_id, 100))
    if notif is None:
        raise HTTPException(status_code=404, detail="Notification not found")
    if notif.get("user_id") != current_user.get("sub") and current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Access denied: cannot modify another user's notification.")
    marked = mark_notification_read(notif["id"])
    if not marked:
        raise HTTPException(status_code=500, detail="Failed to mark notification as read.")
    items = list_notifications(_notification_target_ids(current_user), limit=50)
    unread_count = sum(1 for item in items if not item.get("is_read"))
    return {
        "ok": True,
        "id": notif["id"],
        "is_read": True,
        "unreadCount": unread_count,
    }


@app.post("/api/complaints/transcribe")
async def transcribe_audio(
    request: Request,
    audio: UploadFile = File(...),
    language: str = Form("hi-IN", max_length=16),
    current_user: dict = Depends(get_current_user),
):
    enforce_rate_limit(request, "transcribe", max_requests=20, window_seconds=60)
    audio_bytes, extension, base_type = await validate_audio_upload(audio)
    audio_key = f"audio/{uuid4()}.{extension}"

    try:
        upload_file(audio_bytes, audio_key, base_type)
        result = transcribe_audio_bytes(
            audio_bytes,
            language=_clean_text(language, 16) or "hi-IN",
            media_format=extension,
            user_id=current_user["sub"],
        )
        return {
            **result,
            "audioUrl": generate_file_url(audio_key),
        }
    except Exception as error:
        logger.warning("Audio transcription error: %s", type(error).__name__)
        raise HTTPException(status_code=500, detail="Audio transcription failed.")


@app.get("/api/complaints/transcribe/{job_name}")
def transcribe_status(
    job_name: str,
    current_user: dict = Depends(get_current_user),
):
    cleaned_job = _clean_text(job_name, 100)
    try:
        return get_transcription(
            cleaned_job,
            requester_id=current_user["sub"],
            is_admin=current_user.get("role") == "admin",
        )
    except PermissionError as err:
        raise HTTPException(status_code=403, detail=str(err))


@app.post("/api/complaints/extract")
async def extract_evidence(
    request: Request,
    file: UploadFile = File(...),
    _current_user: dict = Depends(get_current_user),
):
    enforce_rate_limit(request, "extract", max_requests=20, window_seconds=60)
    file_bytes, safe_name, content_type = await validate_document_upload(
        file,
        max_bytes=MAX_EVIDENCE_UPLOAD_BYTES,
        label="evidence",
    )
    file_key = f"evidence/{uuid4().hex[:8]}_{safe_name}"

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
        logger.warning("Evidence extraction error: %s", type(error).__name__)
        raise HTTPException(status_code=500, detail="Evidence extraction failed.")
