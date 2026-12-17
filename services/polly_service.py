import asyncio
from concurrent.futures import ThreadPoolExecutor

from config import AWS_REGION, has_aws_credentials

try:
    import boto3
except ImportError:
    boto3 = None

try:
    import edge_tts
except ImportError:
    edge_tts = None

EDGE_VOICE_MAP = {
    "en": "en-IN-NeerjaNeural",
    "hi": "hi-IN-SwaraNeural",
    "bn": "bn-IN-TanishaaNeural",
    "gu": "gu-IN-DhwaniNeural",
    "kn": "kn-IN-SapnaNeural",
    "ml": "ml-IN-SobhanaNeural",
    "mr": "mr-IN-AarohiNeural",
    "ne": "ne-NP-HemkalaNeural",
    "ta": "ta-IN-PallaviNeural",
    "te": "te-IN-ShrutiNeural",
    "ur": "ur-IN-GulNeural",
    "as": "bn-IN-TanishaaNeural",
    "or": "hi-IN-SwaraNeural",
    "pa": "hi-IN-SwaraNeural",
    "mai": "hi-IN-SwaraNeural",
    "doi": "hi-IN-SwaraNeural",
    "brx": "hi-IN-SwaraNeural",
    "gom": "mr-IN-AarohiNeural",
    "sa": "hi-IN-SwaraNeural",
    "sat": "hi-IN-SwaraNeural",
    "ks": "ur-IN-GulNeural",
    "sd": "ur-IN-GulNeural",
    "mni-Mtei": "en-IN-NeerjaNeural",
}


def get_polly_client():
    if boto3 is None:
        raise ImportError("boto3 is not installed")
    return boto3.client("polly", region_name=AWS_REGION)


async def _synthesize_edge_tts_bytes(text, voice):
    communicate = edge_tts.Communicate(text=text, voice=voice)
    chunks = []
    async for chunk in communicate.stream():
        if chunk.get("type") == "audio":
            chunks.append(chunk["data"])
    return b"".join(chunks)


def _run_edge_tts_sync(text, voice):
    try:
        asyncio.get_running_loop()
        with ThreadPoolExecutor(max_workers=1) as pool:
            return pool.submit(asyncio.run, _synthesize_edge_tts_bytes(text, voice)).result(timeout=12)
    except RuntimeError:
        return asyncio.run(_synthesize_edge_tts_bytes(text, voice))


def convert_text_to_speech(text, language="en"):
    cleaned = str(text or "").strip()
    if not cleaned:
        return b""

    excerpt = cleaned[:3000]

    if has_aws_credentials() and boto3 is not None:
        try:
            client = get_polly_client()
            voice_id = "Aditi" if str(language).startswith("hi") else "Joanna"
            response = client.synthesize_speech(
                Text=excerpt,
                OutputFormat="mp3",
                VoiceId=voice_id,
                Engine="standard",
            )
            audio_stream = response["AudioStream"]
            audio_data = audio_stream.read()
            audio_stream.close()
            if audio_data:
                return audio_data
        except Exception:
            pass

    if edge_tts is not None:
        lang_code = str(language or "en").strip()
        short_code = lang_code.split("-")[0]
        voice = EDGE_VOICE_MAP.get(lang_code) or EDGE_VOICE_MAP.get(short_code) or "en-IN-NeerjaNeural"
        try:
            audio_data = _run_edge_tts_sync(excerpt, voice)
            if audio_data:
                return audio_data
        except Exception:
            if voice != "en-IN-NeerjaNeural":
                try:
                    audio_data = _run_edge_tts_sync(excerpt, "en-IN-NeerjaNeural")
                    if audio_data:
                        return audio_data
                except Exception:
                    pass

    return b""
