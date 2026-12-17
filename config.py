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

APP_ENV = (os.getenv("APP_ENV") or "development").strip().lower()

AWS_REGION = os.getenv("AWS_REGION", "ap-south-1")
AWS_ACCESS_KEY_ID = (os.getenv("AWS_ACCESS_KEY_ID") or "").strip() or None
AWS_SECRET_ACCESS_KEY = (os.getenv("AWS_SECRET_ACCESS_KEY") or "").strip() or None

S3_BUCKET_NAME = (os.getenv("S3_BUCKET_NAME") or "").strip() or None
DYNAMODB_TABLE_NAME = (
    os.getenv("DYNAMODB_TABLE_NAME", "NyayaAssistComplaints") or "NyayaAssistComplaints"
).strip()
BEDROCK_MODEL_ID = (os.getenv("BEDROCK_MODEL_ID") or "").strip() or None

DATABASE_URL = (os.getenv("DATABASE_URL") or "").strip() or None
UPLOADS_DIR = Path(os.getenv("UPLOADS_DIR") or (BASE_DIR / "uploads"))
SQLITE_DB_PATH = Path(
    os.getenv("SQLITE_DB_PATH") or (UPLOADS_DIR / "nyayaassist.db")
)
PUBLIC_BASE_URL = (
    os.getenv("PUBLIC_BASE_URL") or "http://localhost:8000"
).strip().rstrip("/")

GROQ_API_KEY = (os.getenv("GROQ_API_KEY") or "").strip() or None
GEMINI_API_KEY = (os.getenv("GEMINI_API_KEY") or "").strip() or None
OLLAMA_BASE_URL = (os.getenv("OLLAMA_BASE_URL") or "").strip() or None
OLLAMA_MODEL = (os.getenv("OLLAMA_MODEL") or "llama3.2").strip()

_PROCESS_FALLBACK_JWT_SECRET = secrets.token_urlsafe(32)


def get_jwt_secret():
    env_secret = (os.getenv("JWT_SECRET_KEY") or "").strip()
    if env_secret:
        return env_secret
    if APP_ENV == "development":
        secret_file = BASE_DIR / "uploads" / ".dev_jwt_secret"
        try:
            secret_file.parent.mkdir(parents=True, exist_ok=True)
            if secret_file.is_file():
                saved = secret_file.read_text(encoding="utf-8").strip()
                if saved:
                    return saved
            secret_file.write_text(_PROCESS_FALLBACK_JWT_SECRET, encoding="utf-8")
        except Exception:
            pass
    return _PROCESS_FALLBACK_JWT_SECRET


AADHAAR_HASH_SALT = (os.getenv("AADHAAR_HASH_SALT") or "nyayaassist-aadhaar-v1").strip()

ADMIN_LOGIN_ID = (os.getenv("ADMIN_LOGIN_ID") or "").strip() or None
ADMIN_PASSWORD = (os.getenv("ADMIN_PASSWORD") or "").strip() or None
ADMIN_NAME = (os.getenv("ADMIN_NAME") or "Station Admin Officer").strip()

SMTP_HOST = (os.getenv("SMTP_HOST") or "").strip() or None
SMTP_PORT = int(os.getenv("SMTP_PORT") or "587")
SMTP_USER = (os.getenv("SMTP_USER") or "").strip() or None
SMTP_PASSWORD = (os.getenv("SMTP_PASSWORD") or "").strip() or None
SMTP_FROM = (os.getenv("SMTP_FROM") or SMTP_USER or "").strip() or None


def has_aws_credentials():
    """Return True only when explicit non-empty AWS credentials are set."""
    return bool(AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY)
