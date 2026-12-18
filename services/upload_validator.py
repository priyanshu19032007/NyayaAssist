import re
from io import BytesIO
from pathlib import Path

from fastapi import HTTPException, UploadFile

try:
    from PIL import Image
except ImportError:
    Image = None

MAX_AADHAAR_UPLOAD_BYTES = 5 * 1024 * 1024
MAX_EVIDENCE_UPLOAD_BYTES = 10 * 1024 * 1024
MAX_AUDIO_UPLOAD_BYTES = 15 * 1024 * 1024

ALLOWED_DOC_MIMES = {
    "image/jpeg": ("jpg", "jpeg"),
    "image/jpg": ("jpg", "jpeg"),
    "image/png": ("png",),
    "image/webp": ("webp",),
    "application/pdf": ("pdf",),
}

ALLOWED_DOC_EXTS = {"jpg", "jpeg", "png", "webp", "pdf"}

ALLOWED_AUDIO_TYPES = {
    "audio/mpeg": "mp3",
    "audio/mp3": "mp3",
    "audio/mp4": "mp4",
    "audio/wav": "wav",
    "audio/x-wav": "wav",
    "audio/webm": "webm",
    "video/webm": "webm",
    "audio/ogg": "ogg",
}

DANGEROUS_EXTENSIONS = {
    "exe", "dll", "bat", "cmd", "sh", "ps1", "vbs", "js", "mjs", "cjs",
    "html", "htm", "svg", "xml", "php", "py", "rb", "pl", "jar", "msi",
}


def sanitize_filename(raw_name: str, default_name: str = "upload.bin") -> str:
    base = Path(str(raw_name or default_name).replace("\x00", "")).name
    cleaned = re.sub(r"[^A-Za-z0-9._-]", "_", base).strip("._")
    if not cleaned:
        cleaned = default_name
    parts = [p.lower() for p in cleaned.split(".") if p]
    if any(p in DANGEROUS_EXTENSIONS for p in parts):
        raise HTTPException(status_code=400, detail="Executable or script file types are not permitted.")
    return cleaned[:120]


def _matches_document_magic(data: bytes, ext: str) -> bool:
    if ext in ("jpg", "jpeg"):
        return data.startswith(b"\xff\xd8\xff")
    if ext == "png":
        return data.startswith(b"\x89PNG\r\n\x1a\n")
    if ext == "webp":
        return len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP"
    if ext == "pdf":
        return data.lstrip().startswith(b"%PDF-")
    return False


def _matches_audio_magic(data: bytes, ext: str) -> bool:
    if ext == "mp3":
        return data.startswith(b"ID3") or (len(data) >= 2 and data[0] == 0xFF and (data[1] & 0xE0) == 0xE0)
    if ext == "wav":
        return len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WAVE"
    if ext == "ogg":
        return data.startswith(b"OggS")
    if ext == "webm":
        return data.startswith(b"\x1a\x45\xdf\xa3")
    if ext == "mp4":
        return len(data) >= 12 and data[4:8] == b"ftyp"
    return False


async def read_bounded_upload(upload: UploadFile, max_bytes: int) -> bytes:
    chunks = []
    total = 0
    chunk_size = 256 * 1024
    while True:
        chunk = await upload.read(chunk_size)
        if not chunk:
            break
        total += len(chunk)
        if total > max_bytes:
            raise HTTPException(
                status_code=413,
                detail=f"Uploaded file exceeds maximum allowed size ({max_bytes // (1024 * 1024)} MB).",
            )
        chunks.append(chunk)
    data = b"".join(chunks)
    if not data:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    return data


async def validate_document_upload(
    upload: UploadFile,
    max_bytes: int = MAX_EVIDENCE_UPLOAD_BYTES,
    label: str = "file",
) -> tuple[bytes, str, str]:
    safe_name = sanitize_filename(upload.filename or f"{label}.png", f"{label}.png")
    ext = safe_name.rsplit(".", 1)[-1].lower() if "." in safe_name else ""
    base_mime = (upload.content_type or "").split(";")[0].strip().lower()

    if ext not in ALLOWED_DOC_EXTS or base_mime not in ALLOWED_DOC_MIMES:
        raise HTTPException(
            status_code=400,
            detail="Only JPG, PNG, WEBP images and PDF documents are allowed.",
        )

    if ext not in ALLOWED_DOC_MIMES[base_mime]:
        raise HTTPException(
            status_code=400,
            detail="File extension does not match its declared MIME type.",
        )

    file_bytes = await read_bounded_upload(upload, max_bytes)
    if not _matches_document_magic(file_bytes, ext):
        raise HTTPException(
            status_code=400,
            detail="File content does not match a valid image or PDF signature.",
        )

    if ext != "pdf" and Image is not None:
        try:
            with Image.open(BytesIO(file_bytes)) as img:
                img.verify()
        except Exception:
            raise HTTPException(
                status_code=400,
                detail="Uploaded image appears corrupted or invalid.",
            )

    return file_bytes, safe_name, base_mime


async def validate_audio_upload(upload: UploadFile) -> tuple[bytes, str, str]:
    base_mime = (upload.content_type or "").split(";")[0].strip().lower()
    if base_mime not in ALLOWED_AUDIO_TYPES:
        raise HTTPException(status_code=400, detail="Unsupported audio format.")

    ext = ALLOWED_AUDIO_TYPES[base_mime]
    audio_bytes = await read_bounded_upload(upload, MAX_AUDIO_UPLOAD_BYTES)
    if not _matches_audio_magic(audio_bytes, ext):
        raise HTTPException(
            status_code=400,
            detail="Audio payload signature does not match declared media type.",
        )
    return audio_bytes, ext, base_mime
