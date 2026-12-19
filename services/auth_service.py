import hashlib
import hmac
import logging
import os
import re
import secrets
import smtplib
import time
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from config import (
    ADMIN_LOGIN_ID,
    ADMIN_NAME,
    ADMIN_PASSWORD,
    SMTP_FROM,
    SMTP_HOST,
    SMTP_PASSWORD,
    SMTP_PORT,
    SMTP_USER,
    get_aadhaar_hash_salt,
    get_jwt_secret,
    has_sms_provider,
)
from database.neon_db import (
    ensure_user_record_if_missing,
    get_otp_record,
    get_user_by_id,
    get_user_by_login_id,
    update_otp_state,
    upsert_otp_record,
)

try:
    import jwt
except ImportError:
    jwt = None

logger = logging.getLogger("nyayaassist.auth")

OTP_EXPIRY_SECONDS = 300
OTP_MAX_ATTEMPTS = 3
OTP_RESEND_COOLDOWN_SECONDS = 15
JWT_EXPIRY_DAYS_DEFAULT = 1
JWT_EXPIRY_DAYS_REMEMBER = 30
PBKDF2_ITERATIONS = 600_000

_bearer_scheme = HTTPBearer(auto_error=False)


def _require_jwt_secret() -> str:
    try:
        return get_jwt_secret()
    except RuntimeError as err:
        raise HTTPException(
            status_code=503,
            detail="Authentication service is not fully configured.",
        ) from err


def normalize_mobile(mobile_input: str) -> str:
    digits = re.sub(r"\D", "", str(mobile_input or ""))
    if digits.startswith("91") and len(digits) == 12:
        digits = digits[2:]
    elif digits.startswith("0") and len(digits) == 11:
        digits = digits[1:]
    if not re.fullmatch(r"[6-9]\d{9}", digits):
        raise ValueError("Please enter a valid 10-digit Indian mobile number.")
    return digits


def normalize_dob_password(dob_input: str) -> str:
    raw = str(dob_input or "").strip()
    for fmt in ("%d/%m/%Y", "%d-%m-%Y", "%d.%m.%Y", "%Y-%m-%d", "%d%m%Y"):
        try:
            dt = datetime.strptime(raw, fmt).date()
            return dt.strftime("%d%m%Y")
        except ValueError:
            continue
    return ""


def hash_dob_password(canonical_ddmmyyyy: str) -> str:
    salt = os.urandom(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256",
        canonical_ddmmyyyy.encode("utf-8"),
        salt,
        PBKDF2_ITERATIONS,
    )
    return f"pbkdf2_sha256${PBKDF2_ITERATIONS}${salt.hex()}${digest.hex()}"


def verify_dob_password(dob_input: str, stored_hash: str) -> bool:
    canonical = normalize_dob_password(dob_input)
    if not canonical or not stored_hash:
        return False
    try:
        algo, iter_str, salt_hex, digest_hex = stored_hash.split("$", 3)
        if algo != "pbkdf2_sha256":
            return False
        iterations = int(iter_str)
        if iterations < 100_000:
            return False
        computed = hashlib.pbkdf2_hmac(
            "sha256",
            canonical.encode("utf-8"),
            bytes.fromhex(salt_hex),
            iterations,
        ).hex()
        return hmac.compare_digest(computed, digest_hex)
    except Exception:
        return False


def hash_aadhaar_number(aadhaar_digits: str) -> str:
    try:
        salt = get_aadhaar_hash_salt()
    except RuntimeError as err:
        raise HTTPException(
            status_code=503,
            detail="Identity verification service is not fully configured.",
        ) from err
    return hashlib.sha256(f"{salt}:{aadhaar_digits}".encode("utf-8")).hexdigest()


def _hash_otp(mobile: str, otp: str) -> str:
    secret = _require_jwt_secret().encode("utf-8")
    msg = f"otp:{mobile}:{otp}".encode("utf-8")
    return hmac.new(secret, msg, hashlib.sha256).hexdigest()


def sign_media_key(object_key: str, expires_in: int = 3600) -> tuple[int, str]:
    exp = int(time.time()) + max(60, int(expires_in))
    secret = _require_jwt_secret().encode("utf-8")
    msg = f"media:{object_key}:{exp}".encode("utf-8")
    sig = hmac.new(secret, msg, hashlib.sha256).hexdigest()
    return exp, sig


def verify_media_signature(object_key: str, exp: int, sig: str) -> bool:
    if not sig or int(exp) < int(time.time()):
        return False
    secret = _require_jwt_secret().encode("utf-8")
    expected = hmac.new(secret, f"media:{object_key}:{int(exp)}".encode("utf-8"), hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected.encode("utf-8"), str(sig).encode("utf-8"))


def send_email_reminder(to_email: str, subject: str, body: str):
    if not (to_email and SMTP_HOST and SMTP_USER and SMTP_PASSWORD):
        return False
    try:
        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = SMTP_FROM or SMTP_USER
        msg["To"] = to_email
        msg.set_content(body)
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=8) as server:
            server.starttls()
            server.login(SMTP_USER, SMTP_PASSWORD)
            server.send_message(msg)
        return True
    except Exception:
        return False


def send_mobile_otp(mobile_input: str):
    mobile = normalize_mobile(mobile_input)

    if get_user_by_login_id(mobile):
        raise HTTPException(
            status_code=409,
            detail="This mobile number is already verified and registered. Please login with your Mobile Number and DOB.",
        )

    now = datetime.now(timezone.utc)
    existing = get_otp_record(mobile)
    if existing and existing.get("last_sent_at"):
        try:
            last_sent = datetime.fromisoformat(existing["last_sent_at"])
            elapsed = (now - last_sent).total_seconds()
            if elapsed < OTP_RESEND_COOLDOWN_SECONDS:
                wait_sec = int(OTP_RESEND_COOLDOWN_SECONDS - elapsed) + 1
                raise HTTPException(
                    status_code=429,
                    detail=f"Please wait {wait_sec}s before requesting another OTP.",
                )
        except HTTPException:
            raise
        except Exception:
            pass

    otp_code = f"{secrets.randbelow(900000) + 100000:06d}"
    expires_at = (now + timedelta(seconds=OTP_EXPIRY_SECONDS)).isoformat()
    upsert_otp_record(
        mobile=mobile,
        otp_hash=_hash_otp(mobile, otp_code),
        expires_at=expires_at,
        last_sent_at=now.isoformat(),
    )

    sms_configured = has_sms_provider()
    payload = {
        "ok": True,
        "mobile": mobile,
        "expiresInSeconds": OTP_EXPIRY_SECONDS,
        "resendCooldownSeconds": OTP_RESEND_COOLDOWN_SECONDS,
        "delivery": "sms" if sms_configured else "demo",
        "message": (
            "6-digit verification OTP sent via SMS (valid for 5 minutes)."
            if sms_configured
            else "6-digit verification OTP generated in demo mode (valid for 5 minutes)."
        ),
    }
    if not sms_configured:
        logger.info("Demo OTP generated for mobile ending %s", mobile[-4:])
        payload["demo_otp"] = otp_code
        payload["devOtp"] = otp_code

    return payload


def create_access_token(claims: dict, expires_delta: timedelta | None = None) -> str:
    if jwt is None:
        raise HTTPException(status_code=500, detail="JWT library missing on server.")
    now = datetime.now(timezone.utc)
    payload = {
        **claims,
        "iat": now,
        "exp": now + (expires_delta or timedelta(days=JWT_EXPIRY_DAYS_DEFAULT)),
    }
    return jwt.encode(payload, _require_jwt_secret(), algorithm="HS256")


def decode_access_token(token: str) -> dict:
    if jwt is None:
        raise HTTPException(status_code=500, detail="JWT library missing on server.")
    try:
        return jwt.decode(token, _require_jwt_secret(), algorithms=["HS256"])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Session expired. Please login again.")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid authentication token.")


def verify_mobile_otp(mobile_input: str, otp_code: str):
    mobile = normalize_mobile(mobile_input)
    otp_clean = re.sub(r"\D", "", str(otp_code or ""))
    if len(otp_clean) != 6:
        raise HTTPException(status_code=400, detail="Please enter the 6-digit OTP.")

    record = get_otp_record(mobile)
    if not record:
        raise HTTPException(status_code=400, detail="No active OTP found. Please click Send OTP first.")

    now = datetime.now(timezone.utc)
    try:
        expires_at = datetime.fromisoformat(record["expires_at"])
        if now > expires_at:
            raise HTTPException(status_code=400, detail="OTP has expired. Please request a new OTP.")
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid OTP record. Please resend OTP.")

    if int(record.get("attempts") or 0) >= OTP_MAX_ATTEMPTS:
        raise HTTPException(
            status_code=429,
            detail="Maximum wrong OTP attempts (3) exceeded. Please request a fresh OTP.",
        )

    expected_hash = _hash_otp(mobile, otp_clean)
    if not hmac.compare_digest(expected_hash.encode("utf-8"), str(record["otp_hash"]).encode("utf-8")):
        next_attempts = int(record.get("attempts") or 0) + 1
        update_otp_state(mobile, attempts=next_attempts, verified=False)
        remaining = max(0, OTP_MAX_ATTEMPTS - next_attempts)
        if remaining == 0:
            raise HTTPException(
                status_code=429,
                detail="Maximum wrong OTP attempts (3) exceeded. Please request a new OTP.",
            )
        raise HTTPException(
            status_code=400,
            detail=f"Incorrect OTP. {remaining} attempt(s) remaining.",
        )

    update_otp_state(mobile, verified=True)
    otp_token = create_access_token(
        {"sub": mobile, "purpose": "otp_verified"},
        expires_delta=timedelta(minutes=20),
    )
    return {
        "ok": True,
        "verified": True,
        "mobile": mobile,
        "otpVerificationToken": otp_token,
        "message": "Mobile number verified successfully.",
    }


def assert_otp_verified(mobile: str, otp_token: str | None = None):
    if otp_token:
        claims = decode_access_token(otp_token)
        if claims.get("purpose") == "otp_verified" and claims.get("sub") == mobile:
            return True

    record = get_otp_record(mobile)
    if not record or not record.get("verified"):
        raise HTTPException(
            status_code=400,
            detail="Mobile OTP verification is required before completing signup.",
        )
    now = datetime.now(timezone.utc)
    expires_at = datetime.fromisoformat(record["expires_at"])
    if now > expires_at + timedelta(minutes=15):
        raise HTTPException(status_code=400, detail="OTP verification window expired. Please resend OTP.")
    return True


def authenticate_unified_login(login_id: str, dob_password: str, remember_me: bool = False):
    cleaned_id = str(login_id or "").strip()
    raw_pw = str(dob_password or "").strip()

    if not cleaned_id or not raw_pw:
        raise HTTPException(status_code=401, detail="Login ID and Password (DOB) are required.")

    token_ttl = timedelta(
        days=JWT_EXPIRY_DAYS_REMEMBER if remember_me else JWT_EXPIRY_DAYS_DEFAULT
    )

    if ADMIN_LOGIN_ID and ADMIN_PASSWORD:
        id_ok = hmac.compare_digest(cleaned_id.encode("utf-8"), ADMIN_LOGIN_ID.encode("utf-8"))
        pw_ok = hmac.compare_digest(raw_pw.encode("utf-8"), ADMIN_PASSWORD.encode("utf-8"))
        if id_ok and pw_ok:
            token = create_access_token(
                {
                    "sub": "admin",
                    "role": "admin",
                    "userCode": ADMIN_LOGIN_ID,
                    "mobile": "",
                    "name": ADMIN_NAME,
                },
                expires_delta=token_ttl,
            )
            return {
                "accessToken": token,
                "tokenType": "bearer",
                "user": {
                    "id": "admin",
                    "userCode": ADMIN_LOGIN_ID,
                    "mobile": "",
                    "fullName": ADMIN_NAME,
                    "role": "admin",
                    "isVerified": True,
                },
            }

    lookup_id = cleaned_id
    digits_only = re.sub(r"\D", "", cleaned_id)
    if not cleaned_id.upper().startswith("NYA-"):
        if digits_only.startswith("91") and len(digits_only) == 12:
            lookup_id = digits_only[2:]
        elif digits_only.startswith("0") and len(digits_only) == 11:
            lookup_id = digits_only[1:]
        elif len(digits_only) == 10:
            lookup_id = digits_only

    user = get_user_by_login_id(lookup_id)
    if not user or not user.get("is_verified"):
        raise HTTPException(status_code=401, detail="Invalid Login ID or Date of Birth.")

    if not verify_dob_password(raw_pw, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid Login ID or Date of Birth.")

    token = create_access_token(
        {
            "sub": user["id"],
            "role": user.get("role", "user"),
            "userCode": user["user_code"],
            "mobile": user["mobile"],
            "name": user["verified_name"],
        },
        expires_delta=token_ttl,
    )

    return {
        "accessToken": token,
        "tokenType": "bearer",
        "user": {
            "id": user["id"],
            "userCode": user["user_code"],
            "mobile": user["mobile"],
            "fullName": user["verified_name"],
            "verifiedDob": user["verified_dob"],
            "aadhaarLast4": user["aadhaar_last4"],
            "role": user.get("role", "user"),
            "isVerified": True,
        },
    }


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
):
    if not credentials or not credentials.credentials:
        raise HTTPException(status_code=401, detail="Authentication required.")
    claims = decode_access_token(credentials.credentials)
    if not claims.get("sub") or claims.get("purpose") == "otp_verified":
        raise HTTPException(status_code=401, detail="Invalid session token.")
    return claims


def require_admin(current_user: dict = Depends(get_current_user)):
    if current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin privileges required.")
    sub = current_user.get("sub")
    if sub == "admin":
        return current_user
    if sub == "demo-sho-01" and current_user.get("isDemo") is True:
        db_user = get_user_by_id("demo-sho-01")
        if db_user is None:
            return current_user
        if db_user.get("role") == "admin" and db_user.get("is_verified"):
            return current_user
    raise HTTPException(status_code=403, detail="Admin privileges required.")


def authenticate_demo_role(role: str):
    normalized_role = "admin" if role in ("admin", "officer") else "citizen"
    if normalized_role == "admin":
        seed_payload = {
            "id": "demo-sho-01",
            "user_code": "DEMO-SHO-01",
            "mobile": "DEMO-SHO-01",
            "verified_name": "Demo SHO Officer",
            "verified_dob": "15/08/1990",
            "aadhaar_last4": "0002",
            "aadhaar_hash": hash_aadhaar_number("DEMO-SHO-01-INTERNAL"),
            "password_hash": "disabled_demo_only",
            "role": "admin",
            "is_verified": True,
        }
        try:
            user_row = ensure_user_record_if_missing(seed_payload) or seed_payload
        except Exception:
            user_row = seed_payload
        public_mobile = ""
    else:
        seed_payload = {
            "id": "demo-citizen-01",
            "user_code": "DEMO-CITIZEN-01",
            "mobile": "DEMO-CIT-01",
            "verified_name": "Aarav Sharma",
            "verified_dob": "15/08/1998",
            "aadhaar_last4": "5676",
            "aadhaar_hash": hash_aadhaar_number("DEMO-CITIZEN-01-INTERNAL"),
            "password_hash": "disabled_demo_only",
            "role": "user",
            "is_verified": True,
        }
        user_row = ensure_user_record_if_missing(seed_payload)
        public_mobile = ""

    user_role = "admin" if normalized_role == "admin" else "user"
    claims = {
        "sub": user_row["id"],
        "role": user_role,
        "userCode": user_row["user_code"],
        "mobile": public_mobile,
        "name": user_row["verified_name"],
        "isDemo": True,
    }
    token = create_access_token(claims, expires_delta=timedelta(days=JWT_EXPIRY_DAYS_DEFAULT))
    return {
        "accessToken": token,
        "token": token,
        "tokenType": "bearer",
        "user": {
            "id": user_row["id"],
            "userCode": user_row["user_code"],
            "badge_id": user_row["user_code"],
            "mobile": public_mobile,
            "fullName": user_row["verified_name"],
            "name": user_row["verified_name"],
            "verifiedDob": user_row["verified_dob"],
            "aadhaarLast4": user_row["aadhaar_last4"],
            "role": user_role,
            "isVerified": True,
            "isDemo": True,
        },
    }
