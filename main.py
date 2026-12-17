from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from config import S3_BUCKET_NAME
from fastapi.middleware.cors import CORSMiddleware
from datetime import datetime, timezone
from uuid import uuid4

from services.bedrock_service import analyze_complaint
from services.polly_service import convert_text_to_speech
from database.neon_db import (
    save_complaint,
    get_complaint,
    create_complaints_table
)
from services.s3_service import upload_file, generate_file_url
from services.transcribe_service import start_transcription, get_transcription

app = FastAPI(title="NyayaAssist Backend")
@app.on_event("startup")
def startup_event():
    create_complaints_table()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

sessions = {}


@app.get("/")
def home():
    return {"message": "NyayaAssist Backend is running!"}


@app.post("/api/complaints/analyze")
def analyze(data: dict):
    session_id = str(uuid4())
    form_data = data.get("formData", {})

    result = analyze_complaint(
        complaint=form_data,
        language=data.get("lang", "en")
    )

    sessions[session_id] = {
        "formData": form_data,
        "analysis": result,
        "language": data.get("lang", "en")
    }

    return {
        "sessionId": session_id,
        "needsFollowUp": bool(result.get("questions", [])),
        "questions": result.get("questions", []),
        "refinedNarrative": result.get("refinedNarrative", ""),
        "detectedSections": result.get("detectedSections", [])
    }


@app.post("/api/complaints/followup")
def followup(data: dict):
    session_id = data.get("sessionId")

    if session_id not in sessions:
        return {"error": "Session not found"}

    return {
        "needsFollowUp": False,
        "questions": [],
        "refinedNarrative": sessions[session_id]["analysis"].get(
            "refinedNarrative", ""
        ),
        "detectedSections": []
    }


@app.post("/api/complaints/finalize")
def finalize(data: dict):
    session_id = data.get("sessionId")

    if session_id not in sessions:
        return {"error": "Session not found"}

    session = sessions[session_id]
    tracking_id = "NYA-" + str(uuid4())[:8].upper()
    timestamp = datetime.now(timezone.utc).isoformat()

    narrative = session["analysis"].get("refinedNarrative", "")

    complaint_record = {
        "trackingId": tracking_id,
        "status": "Submitted",
        "currentStageIndex": 0,
        "category": "General",
        "policeStation": "Not assigned",
        "updatedAt": timestamp,
        "latestNote": "Complaint draft prepared. Not an official police filing.",
        "narrative": narrative
    }

    save_complaint(complaint_record)

    audio_url = None  

    try:
        audio_data = convert_text_to_speech(
            narrative,
            session["language"]
        )

        audio_key = f"complaints/{tracking_id}/complaint_audio.mp3"

        upload_file(
            audio_data,
            audio_key,
            "audio/mpeg"
        )

        audio_url = generate_file_url(audio_key)

    except Exception as error:
        print("Audio processing error:", error)   
    return {
        "trackingId": tracking_id,
        "status": "Submitted",
        "audioUrl": audio_url,
        "timestamp": timestamp
    }


@app.get("/api/complaints/track/{tracking_id}")
def track(tracking_id: str):
    complaint = get_complaint(tracking_id)

if complaint is None: 
    raise HTTPException(
        status_code=404,
        detail="Complaint not found"
    )

    return complaint

@app.post("/api/complaints/transcribe")
async def transcribe_audio(
    audio: UploadFile = File(...),
    language: str = Form("hi-IN")
):
    allowed_types = {
        "audio/mpeg": "mp3",
        "audio/mp4": "mp4",
        "audio/wav": "wav"
    }

    if audio.content_type not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail="Unsupported audio format"
        )

    audio_bytes = await audio.read()

    if not audio_bytes:
        raise HTTPException(
            status_code=400,
            detail="Audio file is empty"
        )

    extension = allowed_types[audio.content_type]
    audio_key = f"audio/{uuid4()}.{extension}"

    try:
        upload_file(
            audio_bytes,
            audio_key,
            audio.content_type
        )

        audio_s3_uri = f"s3://{S3_BUCKET_NAME}/{audio_key}"

        result = start_transcription(
    audio_s3_uri,
    language,
    extension
)

        return result

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )