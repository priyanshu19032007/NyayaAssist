import boto3
from config import AWS_REGION


def get_polly_client():
    return boto3.client(
        "polly",
        region_name=AWS_REGION
    )


def convert_text_to_speech(text, language="en"):

    client = get_polly_client()

    voice_id = "Aditi" if language == "hi" else "Joanna"

    response = client.synthesize_speech(
        Text=text,
        OutputFormat="mp3",
        VoiceId=voice_id,
        Engine="standard"
    )

    audio_stream = response["AudioStream"]

    audio_data = audio_stream.read()
    audio_stream.close()

    return audio_data