from io import BytesIO
from pathlib import Path
from urllib.parse import urlencode

from config import (
    AWS_REGION,
    PUBLIC_BASE_URL,
    S3_BUCKET_NAME,
    UPLOADS_DIR,
    has_aws_credentials,
)
from services.auth_service import sign_media_key

try:
    import boto3
except ImportError:
    boto3 = None


def _safe_relative_key(object_key):
    parts = [
        p
        for p in str(object_key or "").replace("\\", "/").split("/")
        if p and p not in (".", "..") and not p.startswith(".")
    ]
    if not parts:
        raise ValueError("Invalid object key")
    return "/".join(parts)


def get_local_file_path(object_key):
    safe_key = _safe_relative_key(object_key)
    target = (Path(UPLOADS_DIR) / safe_key).resolve()
    root = Path(UPLOADS_DIR).resolve()
    if root not in target.parents and target != root:
        raise ValueError("Unsafe storage path")
    return target, safe_key


def get_s3_client():
    if boto3 is None:
        raise ImportError("boto3 is not installed")
    return boto3.client("s3", region_name=AWS_REGION)


def upload_file(file_bytes, object_key, content_type="application/octet-stream"):
    if not file_bytes:
        raise ValueError("File is empty")

    target_path, safe_key = get_local_file_path(object_key)

    if has_aws_credentials() and S3_BUCKET_NAME and boto3 is not None:
        try:
            client = get_s3_client()
            client.upload_fileobj(
                BytesIO(file_bytes),
                S3_BUCKET_NAME,
                safe_key,
                ExtraArgs={"ContentType": content_type},
            )
            return safe_key
        except Exception:
            pass

    target_path.parent.mkdir(parents=True, exist_ok=True)
    target_path.write_bytes(file_bytes)
    return safe_key


def generate_file_url(object_key, expires_in=3600):
    target_path, safe_key = get_local_file_path(object_key)

    if has_aws_credentials() and S3_BUCKET_NAME and boto3 is not None and not target_path.exists():
        try:
            client = get_s3_client()
            return client.generate_presigned_url(
                "get_object",
                Params={"Bucket": S3_BUCKET_NAME, "Key": safe_key},
                ExpiresIn=expires_in,
            )
        except Exception:
            pass

    exp, sig = sign_media_key(safe_key, expires_in=expires_in)
    query = urlencode({"exp": exp, "sig": sig})
    return f"{PUBLIC_BASE_URL}/uploads/{safe_key}?{query}"
