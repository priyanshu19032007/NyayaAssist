import os
import secrets
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent


def _load_env_safe():
    env_path = BASE_DIR / ".env"
    try:
        from dotenv import load_dotenv

        load_dotenv(dotenv_path=env_path)
        return
    except ImportError:
        pass

    if env_path.is_file():
        for line in env_path.read_text(encoding="utf-8").splitlines():
            stripped = line.strip()
            if not stripped or stripped.startswith("#") or "=" not in stripped:
                continue
            key, val = stripped.split("=", 1)
            key = key.strip()
            val = val.strip().strip('"').strip("'")
            if key:
                os.environ.setdefault(key, val)


_load_env_safe()

APP_ENV = (os.getenv("ENV") or os.getenv("APP_ENV") or "development").strip().lower()
VERCEL_ENV = (os.getenv("VERCEL_ENV") or "").strip().lower()
IS_VERCEL = os.getenv("VERCEL") == "1"
IS_PRODUCTION = (
    APP_ENV in ("production", "prod")
    or IS_VERCEL
    or VERCEL_ENV == "production"
)

AWS_REGION = os.getenv("AWS_REGION", "ap-south-1")
AWS_ACCESS_KEY_ID = (os.getenv("AWS_ACCESS_KEY_ID") or "").strip() or None
AWS_SECRET_ACCESS_KEY = (os.getenv("AWS_SECRET_ACCESS_KEY") or "").strip() or None

S3_BUCKET_NAME = (os.getenv("S3_BUCKET_NAME") or "").strip() or None
DYNAMODB_TABLE_NAME = (
    os.getenv("DYNAMODB_TABLE_NAME", "NyayaAssistComplaints") or "NyayaAssistComplaints"
).strip()
BEDROCK_MODEL_ID = (os.getenv("BEDROCK_MODEL_ID") or "").strip() or None

DATABASE_URL = (os.getenv("DATABASE_URL") or "").strip() or None
RUNTIME_DATA_DIR = Path(
    os.getenv("RUNTIME_DATA_DIR")
    or ("/tmp/nyayaassist_data" if IS_VERCEL else (BASE_DIR / "data"))
)
UPLOADS_DIR = Path(
    os.getenv("UPLOADS_DIR")
    or ("/tmp/nyayaassist_uploads" if IS_VERCEL else (BASE_DIR / "uploads"))
)
SQLITE_DB_PATH = Path(
    os.getenv("SQLITE_DB_PATH") or (RUNTIME_DATA_DIR / "nyayaassist.db")
)
PUBLIC_BASE_URL = (
    os.getenv("PUBLIC_BASE_URL")
    or ("https://nyaya-assist-one.vercel.app" if IS_PRODUCTION else "http://localhost:8000")
).strip().rstrip("/")

ALLOWED_ORIGINS = ["https://nyaya-assist-one.vercel.app"]
_extra_origin = (os.getenv("FRONTEND_ORIGIN") or "").strip().rstrip("/")
if _extra_origin.startswith("https://") and _extra_origin not in ALLOWED_ORIGINS:
    ALLOWED_ORIGINS.append(_extra_origin)
if not IS_PRODUCTION:
    ALLOWED_ORIGINS.extend(
        [
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "http://localhost:4173",
            "http://127.0.0.1:4173",
        ]
    )

GROQ_API_KEY = (os.getenv("GROQ_API_KEY") or "").strip() or None
GEMINI_API_KEY = (os.getenv("GEMINI_API_KEY") or "").strip() or None
OLLAMA_BASE_URL = (os.getenv("OLLAMA_BASE_URL") or "").strip() or None
OLLAMA_MODEL = (os.getenv("OLLAMA_MODEL") or "llama3.2").strip()

_PROCESS_FALLBACK_JWT_SECRET = secrets.token_urlsafe(32)
_PROCESS_FALLBACK_AADHAAR_SALT = secrets.token_urlsafe(24)


def _read_or_create_dev_secret(filename: str, fallback: str) -> str:
    secret_file = RUNTIME_DATA_DIR / filename
    try:
        secret_file.parent.mkdir(parents=True, exist_ok=True)
        if secret_file.is_file():
            saved = secret_file.read_text(encoding="utf-8").strip()
            if saved:
                return saved
        secret_file.write_text(fallback, encoding="utf-8")
    except Exception:
        pass
    return fallback


def get_jwt_secret() -> str:
    env_secret = (os.getenv("JWT_SECRET_KEY") or "").strip()
    if env_secret:
        return env_secret
    if IS_PRODUCTION:
        raise RuntimeError("JWT_SECRET_KEY is not configured in production.")
    return _read_or_create_dev_secret(".dev_jwt_secret", _PROCESS_FALLBACK_JWT_SECRET)


def get_aadhaar_hash_salt() -> str:
    env_salt = (os.getenv("AADHAAR_HASH_SALT") or "").strip()
    if env_salt:
        return env_salt
    if IS_PRODUCTION:
        raise RuntimeError("AADHAAR_HASH_SALT is not configured in production.")
    return _read_or_create_dev_secret(".dev_aadhaar_salt", _PROCESS_FALLBACK_AADHAAR_SALT)


ADMIN_LOGIN_ID = (os.getenv("ADMIN_LOGIN_ID") or "").strip() or None
ADMIN_PASSWORD = (os.getenv("ADMIN_PASSWORD") or "").strip() or None
ADMIN_NAME = (os.getenv("ADMIN_NAME") or "Station Admin Officer").strip()

SMTP_HOST = (os.getenv("SMTP_HOST") or "").strip() or None
SMTP_PORT = int(os.getenv("SMTP_PORT") or "587")
SMTP_USER = (os.getenv("SMTP_USER") or "").strip() or None
SMTP_PASSWORD = (os.getenv("SMTP_PASSWORD") or "").strip() or None
SMTP_FROM = (os.getenv("SMTP_FROM") or SMTP_USER or "").strip() or None

SMS_PROVIDER = (os.getenv("SMS_PROVIDER") or "").strip().lower() or None
SMS_API_KEY = (os.getenv("SMS_API_KEY") or "").strip() or None


def has_aws_credentials():
    return bool(AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY)


def has_sms_provider():
    return bool(
        SMS_PROVIDER
        and SMS_PROVIDER not in ("none", "demo", "console", "disabled")
        and SMS_API_KEY
    )
