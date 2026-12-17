import boto3
import time
import uuid
import json
from urllib.request import urlopen

from config import AWS_REGION


def get_transcribe_client():
    return boto3.client(
        "transcribe",
        region_name=AWS_REGION
    )


def start_transcription(audio_s3_uri, language="hi-IN", media_format="mp3"):
    client = get_transcribe_client()

    job_name = "NyayaAssist-" + str(uuid.uuid4())

    response = client.start_transcription_job(
        TranscriptionJobName=job_name,
        Media={
            "MediaFileUri": audio_s3_uri
        },
        MediaFormat=media_format,
        LanguageCode=language
    )

    return {
        "jobName": job_name,
        "status": response["TranscriptionJob"]["TranscriptionJobStatus"]
    }

    client = get_transcribe_client()

    job_name = "nyayaassist-" + str(uuid.uuid4())

    response = client.start_transcription_job(
        TranscriptionJobName=job_name,
        Media={"MediaFileUri": audio_s3_uri},
        MediaFormat="mp3",
        LanguageCode=language
    )

    return {
        "job_name": job_name,
        "status": response["TranscriptionJob"]["TranscriptionJobStatus"]
    }


def get_transcription(job_name):
    client = get_transcribe_client()

    response = client.get_transcription_job(
        TranscriptionJobName=job_name
    )

    job = response["TranscriptionJob"]
    status = job["TranscriptionJobStatus"]

    if status == "COMPLETED":
        transcript_url = job["Transcript"]["TranscriptFileUri"]

        with urlopen(transcript_url, timeout=20) as response:
            transcript_data = json.loads(response.read().decode("utf-8"))

        transcript_text = transcript_data["results"]["transcripts"][0]["transcript"]

        return {
            "status": "COMPLETED",
            "transcript": transcript_text
        }

    if status == "FAILED":
        return {
            "status": "FAILED",
            "error": job.get("FailureReason", "Transcription failed")
        }

    return {
        "status": status,
        "message": "Transcription is still processing."
    }