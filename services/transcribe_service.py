import json
import shutil
import uuid
from io import BytesIO
from urllib.request import urlopen

from config import AWS_REGION, GROQ_API_KEY, has_aws_credentials
from services.s3_service import get_local_file_path

try:
    import boto3
except ImportError:
    boto3 = None

try:
    import httpx
except ImportError:
    httpx = None

try:
    import speech_recognition as sr
except ImportError:
    sr = None

_LOCAL_JOBS = {}
_MAX_LOCAL_JOBS = 200


def _store_local_job(job_name: str, payload: dict):
    if len(_LOCAL_JOBS) >= _MAX_LOCAL_JOBS:
        oldest_key = next(iter(_LOCAL_JOBS), None)
        if oldest_key:
            _LOCAL_JOBS.pop(oldest_key, None)
    _LOCAL_JOBS[job_name] = payload


def get_transcribe_client():
    if boto3 is None:
        raise ImportError("boto3 is not installed")
    return boto3.client("transcribe", region_name=AWS_REGION)


def transcribe_audio_bytes(audio_bytes, language="hi-IN", media_format="webm", user_id=None):
    job_name = f"NyayaAssist-{uuid.uuid4()}"
    if not audio_bytes:
        return {"jobName": job_name, "status": "COMPLETED", "transcript": ""}

    if GROQ_API_KEY and httpx is not None:
        try:
            lang_hint = str(language or "en").split("-")[0]
            with httpx.Client(timeout=20.0) as client:
                resp = client.post(
                    "https://api.groq.com/openai/v1/audio/transcriptions",
                    headers={"Authorization": f"Bearer {GROQ_API_KEY}"},
                    files={"file": (f"audio.{media_format}", audio_bytes)},
                    data={"model": "whisper-large-v3-turbo", "language": lang_hint},
                )
            if resp.status_code == 200:
                transcript = (resp.json().get("text") or "").strip()
                result = {"jobName": job_name, "status": "COMPLETED", "transcript": transcript}
                _store_local_job(job_name, {**result, "user_id": user_id})
                return result
        except Exception:
            pass

    if sr is not None:
        wav_bytes = None
        fmt = str(media_format or "").lower()
        if fmt in ("wav", "aiff", "flac"):
            wav_bytes = audio_bytes
        elif shutil.which("ffmpeg") or shutil.which("avconv"):
            try:
                from pydub import AudioSegment

                seg = AudioSegment.from_file(BytesIO(audio_bytes), format=fmt or None)
                buf = BytesIO()
                seg.export(buf, format="wav")
                wav_bytes = buf.getvalue()
            except Exception:
                wav_bytes = None

        if wav_bytes:
            try:
                recognizer = sr.Recognizer()
                with sr.AudioFile(BytesIO(wav_bytes)) as source:
                    audio_data = recognizer.record(source)
                transcript = recognizer.recognize_google(audio_data, language=language or "en-IN")
                result = {"jobName": job_name, "status": "COMPLETED", "transcript": transcript}
                _store_local_job(job_name, {**result, "user_id": user_id})
                return result
            except Exception:
                pass

    result = {
        "jobName": job_name,
        "status": "COMPLETED",
        "transcript": "",
        "message": "Audio saved locally. Browser live speech transcript can be edited directly.",
    }
    _store_local_job(job_name, {**result, "user_id": user_id})
    return result


def start_transcription(audio_s3_uri, language="hi-IN", media_format="mp3", user_id=None):
    if has_aws_credentials() and boto3 is not None and str(audio_s3_uri).startswith("s3://"):
        try:
            client = get_transcribe_client()
            job_name = "NyayaAssist-" + str(uuid.uuid4())
            response = client.start_transcription_job(
                TranscriptionJobName=job_name,
                Media={"MediaFileUri": audio_s3_uri},
                MediaFormat=media_format,
                LanguageCode=language,
            )
            return {
                "jobName": job_name,
                "status": response["TranscriptionJob"]["TranscriptionJobStatus"],
            }
        except Exception:
            pass

    key_candidate = str(audio_s3_uri or "")
    for prefix in ("s3://", "local://"):
        if key_candidate.startswith(prefix):
            rest = key_candidate[len(prefix):]
            if prefix == "s3://" and "/" in rest:
                rest = rest.split("/", 1)[1]
            key_candidate = rest
            break

    try:
        local_path, _ = get_local_file_path(key_candidate)
        if local_path.is_file():
            return transcribe_audio_bytes(
                local_path.read_bytes(),
                language=language,
                media_format=media_format,
                user_id=user_id,
            )
    except Exception:
        pass

    job_name = f"NyayaAssist-{uuid.uuid4()}"
    fallback = {
        "jobName": job_name,
        "status": "COMPLETED",
        "transcript": "",
        "message": "Audio saved locally.",
    }
    _store_local_job(job_name, {**fallback, "user_id": user_id})
    return fallback


def get_transcription(job_name, requester_id=None, is_admin=False):
    if job_name in _LOCAL_JOBS:
        entry = _LOCAL_JOBS[job_name]
        owner = entry.get("user_id")
        if owner and not is_admin and owner != requester_id:
            raise PermissionError("Access denied to this transcription job.")
        return {k: v for k, v in entry.items() if k != "user_id"}

    if has_aws_credentials() and boto3 is not None:
        try:
            client = get_transcribe_client()
            response = client.get_transcription_job(TranscriptionJobName=job_name)
            job = response["TranscriptionJob"]
            status = job["TranscriptionJobStatus"]

            if status == "COMPLETED":
                transcript_url = job["Transcript"]["TranscriptFileUri"]
                if not str(transcript_url).startswith("https://"):
                    return {"status": "FAILED", "error": "Invalid transcript URI."}
                with urlopen(transcript_url, timeout=20) as resp:
                    transcript_data = json.loads(resp.read().decode("utf-8"))
                transcript_text = transcript_data["results"]["transcripts"][0]["transcript"]
                return {"status": "COMPLETED", "transcript": transcript_text}

            if status == "FAILED":
                return {
                    "status": "FAILED",
                    "error": job.get("FailureReason", "Transcription failed"),
                }

            return {"status": status, "message": "Transcription is still processing."}
        except Exception:
            pass

    return {"status": "COMPLETED", "transcript": "", "message": "Local transcription completed."}
