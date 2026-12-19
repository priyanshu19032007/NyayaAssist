import json
import logging
import sqlite3
import time
from contextlib import closing
from datetime import datetime, timezone

from config import DATABASE_URL, SQLITE_DB_PATH

logger = logging.getLogger("nyayaassist.db")

try:
    import psycopg
    from psycopg.types.json import Jsonb
except ImportError:
    psycopg = None
    Jsonb = None

URGENCY_WEIGHT = {"High": 3, "Medium": 2, "Low": 1}

SEED_DEMO_COMPLAINTS = [
    {
        "trackingId": "CMP-2026-00123",
        "user_id": "demo-seed",
        "isDemo": True,
        "citizenName": "Anita Deshmukh",
        "complainantName": "Anita Deshmukh",
        "phone": "9811456720",
        "email": "anita.deshmukh@example.in",
        "language": "hi",
        "category": "theft",
        "urgency": "High",
        "status": "Submitted",
        "currentStageIndex": 0,
        "bnsSections": [
            {"bns": "304", "ipc": "New in BNS", "title": "Snatching", "cognizable": True},
            {"bns": "303(2)", "ipc": "IPC 379", "title": "Theft", "cognizable": True},
        ],
        "narrative": (
            "Two unidentified riders on a black motorcycle snatched my mobile phone "
            "near Rajiv Chowk Metro Gate No. 4 around 7:45 PM and sped toward Barakhamba Road."
        ),
        "evidenceFiles": ["Metro_Gate4_Location_Pin.png", "Phone_IMEI_Invoice.pdf"],
        "policeStation": "Connaught Place Police Station, New Delhi",
        "latestNote": (
            "Zero-FIR complaint logged via citizen portal. Pending station SHO verification "
            "and Metro CCTV review."
        ),
        "officerNote": (
            "Zero-FIR complaint logged via citizen portal. Pending station SHO verification "
            "and Metro CCTV review."
        ),
        "createdAt": "2026-12-17T08:10:00.000Z",
        "submittedAt": "2026-12-17T08:10:00.000Z",
        "updatedAt": "2026-12-17T08:10:00.000Z",
        "lastUpdated": "2026-12-17T08:10:00.000Z",
    },
    {
        "trackingId": "CMP-2026-00124",
        "user_id": "demo-seed",
        "isDemo": True,
        "citizenName": "Priya Nair",
        "complainantName": "Priya Nair",
        "phone": "9820456712",
        "email": "priya.nair@example.in",
        "language": "ml",
        "category": "fraud",
        "urgency": "High",
        "status": "Submitted",
        "currentStageIndex": 0,
        "bnsSections": [
            {
                "bns": "318(4)",
                "ipc": "IPC 420",
                "title": "Cheating & Cyber/UPI Fraud",
                "cognizable": True,
            }
        ],
        "narrative": (
            "Caller impersonating bank KYC support sent a fraudulent UPI collect link on "
            "WhatsApp and debited Rs. 24,500 without authorization."
        ),
        "evidenceFiles": ["UPI_Transaction_UTR_Receipt.png", "Caller_Log_Screenshot.jpg"],
        "policeStation": "DN Nagar Police Station, Mumbai",
        "latestNote": (
            "Reported within golden hour. Needs immediate bank lien request and cyber cell escalation."
        ),
        "officerNote": (
            "Reported within golden hour. Needs immediate bank lien request and cyber cell escalation."
        ),
        "createdAt": "2026-12-17T07:35:00.000Z",
        "submittedAt": "2026-12-17T07:35:00.000Z",
        "updatedAt": "2026-12-17T07:35:00.000Z",
        "lastUpdated": "2026-12-17T07:35:00.000Z",
    },
    {
        "trackingId": "CMP-2026-00125",
        "user_id": "demo-seed",
        "isDemo": True,
        "citizenName": "Kavita Sharma",
        "complainantName": "Kavita Sharma",
        "phone": "9876501234",
        "email": "kavita.sharma@example.in",
        "language": "mr",
        "category": "harassment",
        "urgency": "High",
        "status": "Verified by Thane",
        "currentStageIndex": 1,
        "bnsSections": [
            {"bns": "78", "ipc": "IPC 354D", "title": "Stalking", "cognizable": True},
            {"bns": "351", "ipc": "IPC 506", "title": "Criminal Intimidation", "cognizable": False},
        ],
        "narrative": (
            "An unknown man has been repeatedly waiting outside my office gate for the past 4 evenings, "
            "following me to the bus stop and sending threatening messages from multiple numbers."
        ),
        "evidenceFiles": ["WhatsApp_Threat_Chat.pdf", "Blocked_Numbers_List.png"],
        "policeStation": "Shivajinagar Police Station, Pune",
        "latestNote": (
            "Verified by Women Help Desk Officer WPSI M. Kulkarni. Ready for investigating officer assignment."
        ),
        "officerNote": (
            "Verified by Women Help Desk Officer WPSI M. Kulkarni. Ready for investigating officer assignment."
        ),
        "createdAt": "2026-12-16T17:20:00.000Z",
        "submittedAt": "2026-12-16T17:20:00.000Z",
        "updatedAt": "2026-12-17T06:45:00.000Z",
        "lastUpdated": "2026-12-17T06:45:00.000Z",
    },
    {
        "trackingId": "CMP-2026-00126",
        "user_id": "demo-seed",
        "isDemo": True,
        "citizenName": "Vikram Singh Rathore",
        "complainantName": "Vikram Singh Rathore",
        "phone": "9414087654",
        "email": "vikram.rathore@example.in",
        "language": "en",
        "category": "traffic",
        "urgency": "Medium",
        "status": "Verified by Thane",
        "currentStageIndex": 1,
        "bnsSections": [
            {"bns": "281", "ipc": "IPC 279", "title": "Rash Driving", "cognizable": True},
            {
                "bns": "125(a)",
                "ipc": "IPC 337",
                "title": "Endangering Life / Safety",
                "cognizable": True,
            },
        ],
        "narrative": (
            "A speeding white SUV jumped the red signal at Tonk Road crossing around 9:15 PM, "
            "hit my two-wheeler from the side causing a collarbone fracture, and fled."
        ),
        "evidenceFiles": ["SMS_Hospital_MLC_Slip.pdf", "Damaged_Scooter_Photo.jpg"],
        "policeStation": "Bajaj Nagar Police Station, Jaipur",
        "latestNote": (
            "MLC report verified by Thane duty officer. Traffic camera request queued for Tonk Road junction."
        ),
        "officerNote": (
            "MLC report verified by Thane duty officer. Traffic camera request queued for Tonk Road junction."
        ),
        "createdAt": "2026-12-16T15:50:00.000Z",
        "submittedAt": "2026-12-16T15:50:00.000Z",
        "updatedAt": "2026-12-17T05:30:00.000Z",
        "lastUpdated": "2026-12-17T05:30:00.000Z",
    },
    {
        "trackingId": "CMP-2026-00127",
        "user_id": "demo-seed",
        "isDemo": True,
        "citizenName": "Suresh Patel",
        "complainantName": "Suresh Patel",
        "phone": "9898112233",
        "email": "suresh.patel@example.in",
        "language": "gu",
        "category": "assault",
        "urgency": "Medium",
        "status": "Under Investigation",
        "currentStageIndex": 2,
        "bnsSections": [
            {"bns": "329", "ipc": "IPC 448", "title": "House Trespass", "cognizable": True},
            {"bns": "115", "ipc": "IPC 323", "title": "Voluntarily Causing Hurt", "cognizable": False},
        ],
        "narrative": (
            "Two individuals forcibly broke our residential compound gate lock at 9:40 PM, "
            "pushed me onto the steps injuring my left shoulder, and issued verbal threats."
        ),
        "evidenceFiles": ["Broken_Gate_Lock.jpg", "Clinic_Prescription.pdf"],
        "policeStation": "Navrangpura Police Station, Ahmedabad",
        "latestNote": (
            "SI D. Jadeja assigned. Spot panchnama scheduled and neighbour witness statements being recorded."
        ),
        "officerNote": (
            "SI D. Jadeja assigned. Spot panchnama scheduled and neighbour witness statements being recorded."
        ),
        "createdAt": "2026-12-15T16:15:00.000Z",
        "submittedAt": "2026-12-15T16:15:00.000Z",
        "updatedAt": "2026-12-16T11:20:00.000Z",
        "lastUpdated": "2026-12-16T11:20:00.000Z",
    },
    {
        "trackingId": "CMP-2026-00128",
        "user_id": "demo-seed",
        "isDemo": True,
        "citizenName": "Ramesh Iyer",
        "complainantName": "Ramesh Iyer",
        "phone": "9840123987",
        "email": "ramesh.iyer@example.in",
        "language": "ta",
        "category": "other",
        "urgency": "Low",
        "status": "Submitted",
        "currentStageIndex": 0,
        "bnsSections": [
            {"bns": "324", "ipc": "IPC 427", "title": "Mischief / Property Damage", "cognizable": False},
            {"bns": "270", "ipc": "IPC 268", "title": "Public Nuisance", "cognizable": False},
        ],
        "narrative": (
            "Adjacent commercial contractor repeatedly dumps construction debris against our "
            "compound wall, damaging the plaster and blocking the street drainage line."
        ),
        "evidenceFiles": ["Compound_Wall_Crack.jpg"],
        "policeStation": "Adyar Police Station, Chennai",
        "latestNote": "Non-cognizable civic dispute awaiting beat officer inspection and notice.",
        "officerNote": "Non-cognizable civic dispute awaiting beat officer inspection and notice.",
        "createdAt": "2026-12-14T11:00:00.000Z",
        "submittedAt": "2026-12-14T11:00:00.000Z",
        "updatedAt": "2026-12-14T11:00:00.000Z",
        "lastUpdated": "2026-12-14T11:00:00.000Z",
    },
]

SEED_ALERTS = [
    {
        "id": "SNS-1002",
        "trackingId": "CMP-2026-00127",
        "citizenName": "Suresh Patel",
        "channels": ["SMS", "Email"],
        "phone": "9898112233",
        "email": "suresh.patel@example.in",
        "status": "Under Investigation",
        "policeStation": "Navrangpura Police Station, Ahmedabad",
        "message": (
            "NyayaAssist Update: Your complaint CMP-2026-00127 is now Under Investigation "
            "at Navrangpura Police Station, Ahmedabad."
        ),
        "timestamp": "2026-12-16T11:20:00.000Z",
    },
    {
        "id": "SNS-1001",
        "trackingId": "CMP-2026-00125",
        "citizenName": "Kavita Sharma",
        "channels": ["SMS", "Email"],
        "phone": "9876501234",
        "email": "kavita.sharma@example.in",
        "status": "Verified by Thane",
        "policeStation": "Shivajinagar Police Station, Pune",
        "message": (
            "NyayaAssist Update: Your complaint CMP-2026-00125 has been Verified by Thane "
            "at Shivajinagar Police Station, Pune."
        ),
        "timestamp": "2026-12-17T06:45:00.000Z",
    },
]

_ACTIVE_BACKEND = None


def _use_postgres():
    return bool(DATABASE_URL and psycopg is not None and Jsonb is not None)


def get_storage_backend():
    if _ACTIVE_BACKEND:
        return _ACTIVE_BACKEND
    return "postgres" if _use_postgres() else "sqlite"


def get_neon_connection():
    if not DATABASE_URL:
        raise ValueError("DATABASE_URL is not configured")
    if psycopg is None:
        raise ImportError("psycopg is not installed")
    is_local = any(host in DATABASE_URL for host in ("localhost", "127.0.0.1", "::1"))
    if not is_local and "sslmode=" not in DATABASE_URL:
        return psycopg.connect(DATABASE_URL, sslmode="require", connect_timeout=8)
    return psycopg.connect(DATABASE_URL, connect_timeout=8)


def _get_sqlite_connection():
    SQLITE_DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(SQLITE_DB_PATH), timeout=15.0, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return closing(conn)


def _normalize_complaint_record(raw_data, status_override=None):
    data = dict(raw_data or {})
    status = status_override or data.get("status") or "Submitted"
    note = (
        data.get("officerNote")
        or data.get("latestNote")
        or data.get("reviewRemarks")
        or ""
    )
    updated = (
        data.get("lastUpdated")
        or data.get("updatedAt")
        or data.get("createdAt")
        or datetime.now(timezone.utc).isoformat()
    )
    created = data.get("createdAt") or data.get("submittedAt") or updated
    name = data.get("citizenName") or data.get("complainantName") or "Citizen Complainant"

    data["status"] = status
    data["citizenName"] = name
    data["complainantName"] = name
    data["latestNote"] = note
    data["officerNote"] = note
    data["reviewRemarks"] = data.get("reviewRemarks") or note
    data["updatedAt"] = updated
    data["lastUpdated"] = updated
    data["createdAt"] = created
    data["submittedAt"] = created
    is_deleted = bool(data.get("isDeletedByUser") or data.get("deleted_by_user"))
    data["isDeletedByUser"] = is_deleted
    data["deleted_by_user"] = is_deleted
    data["deletedAt"] = str(data.get("deletedAt") or data.get("deleted_at") or "")
    if "currentStageIndex" not in data:
        lower = status.lower()
        if "reject" in lower:
            data["currentStageIndex"] = 1
        elif any(k in lower for k in ("investigation", "action taken", "verified")):
            data["currentStageIndex"] = 2 if ("investigation" in lower or "action taken" in lower) else 1
        elif "review" in lower:
            data["currentStageIndex"] = 1
        else:
            data["currentStageIndex"] = 0
    return data


def _seed_defaults_if_empty():
    try:
        existing = list_complaints(include_deleted=True)
        if not existing:
            for item in SEED_DEMO_COMPLAINTS:
                save_complaint(item)
        existing_alerts = get_alert_logs(limit=1)
        if not existing_alerts:
            for alert in reversed(SEED_ALERTS):
                save_alert_log(alert)
    except Exception:
        pass


def create_complaints_table():
    global _ACTIVE_BACKEND
    if _use_postgres():
        try:
            with get_neon_connection() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        """
                        CREATE TABLE IF NOT EXISTS complaints (
                            "trackingId" VARCHAR(100) PRIMARY KEY,
                            complaint_data JSONB NOT NULL,
                            status VARCHAR(50) DEFAULT 'Submitted',
                            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                        );
                        """
                    )
                    cursor.execute(
                        """
                        CREATE TABLE IF NOT EXISTS alert_logs (
                            id VARCHAR(100) PRIMARY KEY,
                            alert_data JSONB NOT NULL,
                            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                        );
                        """
                    )
                    cursor.execute(
                        """
                        CREATE TABLE IF NOT EXISTS users (
                            id VARCHAR(100) PRIMARY KEY,
                            user_code VARCHAR(32) UNIQUE NOT NULL,
                            mobile VARCHAR(20) UNIQUE NOT NULL,
                            verified_name VARCHAR(255) NOT NULL,
                            verified_dob VARCHAR(20) NOT NULL,
                            aadhaar_last4 VARCHAR(8) NOT NULL,
                            aadhaar_hash VARCHAR(128) UNIQUE NOT NULL,
                            password_hash TEXT NOT NULL,
                            role VARCHAR(20) DEFAULT 'user',
                            is_verified BOOLEAN DEFAULT TRUE,
                            email VARCHAR(255) DEFAULT '',
                            address TEXT DEFAULT '',
                            emergency_contact VARCHAR(32) DEFAULT '',
                            preferred_language VARCHAR(32) DEFAULT '',
                            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                        );
                        """
                    )
                    cursor.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS email VARCHAR(255) DEFAULT '';")
                    cursor.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS address TEXT DEFAULT '';")
                    cursor.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS emergency_contact VARCHAR(32) DEFAULT '';")
                    cursor.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS preferred_language VARCHAR(32) DEFAULT '';")
                    cursor.execute(
                        """
                        CREATE TABLE IF NOT EXISTS otp_verifications (
                            mobile VARCHAR(20) PRIMARY KEY,
                            otp_hash VARCHAR(128) NOT NULL,
                            expires_at VARCHAR(64) NOT NULL,
                            attempts INTEGER DEFAULT 0,
                            verified BOOLEAN DEFAULT FALSE,
                            last_sent_at VARCHAR(64) NOT NULL
                        );
                        """
                    )
                    cursor.execute(
                        """
                        CREATE TABLE IF NOT EXISTS notifications (
                            id VARCHAR(100) PRIMARY KEY,
                            user_id VARCHAR(100) NOT NULL,
                            complaint_id VARCHAR(100) DEFAULT '',
                            event_type VARCHAR(50) NOT NULL,
                            title VARCHAR(255) NOT NULL,
                            message TEXT NOT NULL,
                            is_read BOOLEAN DEFAULT FALSE,
                            created_at VARCHAR(64) NOT NULL
                        );
                        """
                    )
                    cursor.execute(
                        """
                        CREATE TABLE IF NOT EXISTS rate_limits (
                            bucket_key VARCHAR(160) PRIMARY KEY,
                            hit_count INTEGER NOT NULL DEFAULT 1,
                            reset_at DOUBLE PRECISION NOT NULL
                        );
                        """
                    )
            _ACTIVE_BACKEND = "postgres"
            _seed_defaults_if_empty()
            return
        except Exception as err:
            logger.warning("PostgreSQL unavailable at init (%s); falling back to SQLite.", type(err).__name__)
            _ACTIVE_BACKEND = "sqlite"

    _ACTIVE_BACKEND = "sqlite"
    with _get_sqlite_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS complaints (
                trackingId TEXT PRIMARY KEY,
                complaint_data TEXT NOT NULL,
                status TEXT DEFAULT 'Submitted',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS alert_logs (
                id TEXT PRIMARY KEY,
                alert_data TEXT NOT NULL,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                user_code TEXT UNIQUE NOT NULL,
                mobile TEXT UNIQUE NOT NULL,
                verified_name TEXT NOT NULL,
                verified_dob TEXT NOT NULL,
                aadhaar_last4 TEXT NOT NULL,
                aadhaar_hash TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                role TEXT DEFAULT 'user',
                is_verified INTEGER DEFAULT 1,
                email TEXT DEFAULT '',
                address TEXT DEFAULT '',
                emergency_contact TEXT DEFAULT '',
                preferred_language TEXT DEFAULT '',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            """
        )
        existing_user_cols = {
            row["name"] for row in conn.execute("PRAGMA table_info(users);").fetchall()
        }
        for col_name, col_def in (
            ("email", "TEXT DEFAULT ''"),
            ("address", "TEXT DEFAULT ''"),
            ("emergency_contact", "TEXT DEFAULT ''"),
            ("preferred_language", "TEXT DEFAULT ''"),
        ):
            if col_name not in existing_user_cols:
                conn.execute(f"ALTER TABLE users ADD COLUMN {col_name} {col_def};")
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS otp_verifications (
                mobile TEXT PRIMARY KEY,
                otp_hash TEXT NOT NULL,
                expires_at TEXT NOT NULL,
                attempts INTEGER DEFAULT 0,
                verified INTEGER DEFAULT 0,
                last_sent_at TEXT NOT NULL
            );
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS notifications (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                complaint_id TEXT DEFAULT '',
                event_type TEXT NOT NULL,
                title TEXT NOT NULL,
                message TEXT NOT NULL,
                is_read INTEGER DEFAULT 0,
                created_at TEXT NOT NULL
            );
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS rate_limits (
                bucket_key TEXT PRIMARY KEY,
                hit_count INTEGER NOT NULL DEFAULT 1,
                reset_at REAL NOT NULL
            );
            """
        )
        conn.commit()
    _seed_defaults_if_empty()


def check_rate_limit_bucket(bucket_key: str, max_requests: int, window_seconds: int) -> tuple[bool, int]:
    now = time.time()
    next_reset = now + window_seconds

    if get_storage_backend() == "postgres":
        try:
            with get_neon_connection() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        """
                        INSERT INTO rate_limits (bucket_key, hit_count, reset_at)
                        VALUES (%s, 1, %s)
                        ON CONFLICT (bucket_key) DO UPDATE SET
                            hit_count = CASE
                                WHEN rate_limits.reset_at <= %s THEN 1
                                ELSE rate_limits.hit_count + 1
                            END,
                            reset_at = CASE
                                WHEN rate_limits.reset_at <= %s THEN %s
                                ELSE rate_limits.reset_at
                            END
                        RETURNING hit_count, reset_at;
                        """,
                        (bucket_key, next_reset, now, now, next_reset),
                    )
                    row = cursor.fetchone()
            if row:
                count, reset_at = int(row[0]), float(row[1])
                if count > max_requests:
                    return False, max(1, int(reset_at - now) + 1)
                return True, 0
        except Exception:
            pass

    try:
        with _get_sqlite_connection() as conn:
            row = conn.execute(
                "SELECT hit_count, reset_at FROM rate_limits WHERE bucket_key = ?;",
                (bucket_key,),
            ).fetchone()
            if not row or float(row["reset_at"]) <= now:
                conn.execute(
                    """
                    INSERT INTO rate_limits (bucket_key, hit_count, reset_at)
                    VALUES (?, 1, ?)
                    ON CONFLICT(bucket_key) DO UPDATE SET
                        hit_count = 1,
                        reset_at = excluded.reset_at;
                    """,
                    (bucket_key, next_reset),
                )
                conn.commit()
                return True, 0

            count = int(row["hit_count"]) + 1
            reset_at = float(row["reset_at"])
            conn.execute(
                "UPDATE rate_limits SET hit_count = ? WHERE bucket_key = ?;",
                (count, bucket_key),
            )
            conn.commit()
            if count > max_requests:
                return False, max(1, int(reset_at - now) + 1)
            return True, 0
    except Exception:
        return True, 0


def save_complaint(complaint_data):
    normalized = _normalize_complaint_record(complaint_data)
    tracking_id = normalized["trackingId"]
    status = normalized["status"]

    if get_storage_backend() == "postgres":
        try:
            with get_neon_connection() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        """
                        INSERT INTO complaints ("trackingId", complaint_data, status)
                        VALUES (%s, %s, %s)
                        ON CONFLICT ("trackingId") DO UPDATE
                        SET complaint_data = EXCLUDED.complaint_data,
                            status = EXCLUDED.status;
                        """,
                        (tracking_id, Jsonb(normalized), status),
                    )
                connection.commit()
            return {"success": True}
        except Exception as err:
            logger.warning("Failed to save complaint in PostgreSQL: %s", type(err).__name__)
            if _ACTIVE_BACKEND == "postgres":
                raise

    with _get_sqlite_connection() as conn:
        conn.execute(
            """
            INSERT INTO complaints (trackingId, complaint_data, status, created_at)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(trackingId) DO UPDATE SET
                complaint_data = excluded.complaint_data,
                status = excluded.status;
            """,
            (tracking_id, json.dumps(normalized, ensure_ascii=False), status, normalized["createdAt"]),
        )
        conn.commit()

    return {"success": True}


def get_complaint(tracking_id):
    normalized_id = str(tracking_id or "").strip().upper()
    if not normalized_id:
        return None

    if get_storage_backend() == "postgres":
        try:
            with get_neon_connection() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        """
                        SELECT complaint_data, status
                        FROM complaints
                        WHERE UPPER("trackingId") = %s;
                        """,
                        (normalized_id,),
                    )
                    result = cursor.fetchone()
            if result is None:
                return None
            return _normalize_complaint_record(result[0], status_override=result[1])
        except Exception:
            pass

    with _get_sqlite_connection() as conn:
        row = conn.execute(
            """
            SELECT complaint_data, status
            FROM complaints
            WHERE UPPER(trackingId) = ?;
            """,
            (normalized_id,),
        ).fetchone()
    if row is None:
        return None
    parsed = json.loads(row["complaint_data"])
    return _normalize_complaint_record(parsed, status_override=row["status"])


def list_complaints(user_id=None, include_deleted=False):
    rows_data = None
    if get_storage_backend() == "postgres":
        try:
            with get_neon_connection() as connection:
                with connection.cursor() as cursor:
                    cursor.execute('SELECT complaint_data, status FROM complaints;')
                    rows = cursor.fetchall()
            rows_data = [
                _normalize_complaint_record(r[0], status_override=r[1]) for r in rows
            ]
        except Exception:
            rows_data = None

    if rows_data is None:
        rows_data = []
        with _get_sqlite_connection() as conn:
            rows = conn.execute(
                "SELECT complaint_data, status FROM complaints;"
            ).fetchall()
        for row in rows:
            try:
                parsed = json.loads(row["complaint_data"])
                rows_data.append(
                    _normalize_complaint_record(parsed, status_override=row["status"])
                )
            except Exception:
                continue

    if user_id is not None:
        rows_data = [c for c in rows_data if c.get("user_id") == user_id]

    if not include_deleted:
        rows_data = [c for c in rows_data if not c.get("isDeletedByUser")]

    rows_data.sort(
        key=lambda c: (
            0 if c.get("isDemo") else 1,
            URGENCY_WEIGHT.get(c.get("urgency", "Medium"), 2),
            str(c.get("createdAt") or ""),
        ),
        reverse=True,
    )
    return rows_data


def update_complaint_record(tracking_id, patch):
    existing = get_complaint(tracking_id)
    if existing is None:
        return None

    now = datetime.now(timezone.utc).isoformat()
    merged = {**existing}
    if patch.get("status"):
        merged["status"] = patch["status"]
        if patch.get("currentStageIndex") is None:
            lower = str(patch["status"]).lower()
            if "action taken" in lower or "investigation" in lower or "rejected" in lower:
                merged["currentStageIndex"] = 2
            elif "verified" in lower or "review" in lower:
                merged["currentStageIndex"] = 1
            else:
                merged["currentStageIndex"] = 0
    if patch.get("currentStageIndex") is not None:
        merged["currentStageIndex"] = int(patch["currentStageIndex"])
    if patch.get("policeStation"):
        merged["policeStation"] = patch["policeStation"]

    note = (
        patch.get("reviewRemarks")
        if "reviewRemarks" in patch
        else (patch.get("officerNote") if "officerNote" in patch else patch.get("latestNote"))
    )
    if note is not None:
        merged["officerNote"] = note
        merged["latestNote"] = note
        merged["reviewRemarks"] = note

    merged["updatedAt"] = patch.get("updatedAt") or now
    merged["lastUpdated"] = merged["updatedAt"]

    save_complaint(merged)
    return merged


def soft_delete_complaint_record(tracking_id, deleted_by_user_id=None):
    existing = get_complaint(tracking_id)
    if existing is None:
        return None

    now = datetime.now(timezone.utc).isoformat()
    merged = {
        **existing,
        "isDeletedByUser": True,
        "deleted_by_user": True,
        "deletedAt": now,
        "updatedAt": now,
        "lastUpdated": now,
    }
    if deleted_by_user_id is not None:
        merged["deletedByUserId"] = str(deleted_by_user_id)

    save_complaint(merged)
    return _normalize_complaint_record(merged)


def delete_complaint_record(tracking_id):
    normalized_id = str(tracking_id or "").strip().upper()
    if not normalized_id:
        return False

    if get_storage_backend() == "postgres":
        try:
            with get_neon_connection() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        'DELETE FROM complaints WHERE UPPER("trackingId") = %s;',
                        (normalized_id,),
                    )
                    deleted_rows = cursor.rowcount
                    if deleted_rows > 0:
                        cursor.execute(
                            "DELETE FROM notifications WHERE UPPER(complaint_id) = %s;",
                            (normalized_id,),
                        )
                    return deleted_rows > 0
        except Exception:
            pass

    with _get_sqlite_connection() as conn:
        cur = conn.execute(
            "DELETE FROM complaints WHERE UPPER(trackingId) = ?;",
            (normalized_id,),
        )
        if cur.rowcount > 0:
            conn.execute(
                "DELETE FROM notifications WHERE UPPER(complaint_id) = ?;",
                (normalized_id,),
            )
        conn.commit()
        return cur.rowcount > 0


def save_alert_log(alert_entry):
    alert_id = alert_entry.get("id") or f"SNS-{int(datetime.now(timezone.utc).timestamp() * 1000)}"
    payload = {**alert_entry, "id": alert_id}
    ts = payload.get("timestamp") or datetime.now(timezone.utc).isoformat()
    payload["timestamp"] = ts

    if get_storage_backend() == "postgres":
        try:
            with get_neon_connection() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        """
                        INSERT INTO alert_logs (id, alert_data)
                        VALUES (%s, %s)
                        ON CONFLICT (id) DO UPDATE
                        SET alert_data = EXCLUDED.alert_data;
                        """,
                        (alert_id, Jsonb(payload)),
                    )
            return payload
        except Exception:
            pass

    with _get_sqlite_connection() as conn:
        conn.execute(
            """
            INSERT INTO alert_logs (id, alert_data, created_at)
            VALUES (?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET alert_data = excluded.alert_data;
            """,
            (alert_id, json.dumps(payload, ensure_ascii=False), ts),
        )
        conn.commit()
    return payload


def get_alert_logs(limit=50):
    logs = []
    if get_storage_backend() == "postgres":
        try:
            with get_neon_connection() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        "SELECT alert_data FROM alert_logs ORDER BY created_at DESC LIMIT %s;",
                        (limit,),
                    )
                    logs = [r[0] for r in cursor.fetchall()]
            return logs
        except Exception:
            pass

    with _get_sqlite_connection() as conn:
        rows = conn.execute(
            "SELECT alert_data FROM alert_logs ORDER BY created_at DESC LIMIT ?;",
            (limit,),
        ).fetchall()
    for row in rows:
        try:
            logs.append(json.loads(row["alert_data"]))
        except Exception:
            continue
    return logs


def upsert_otp_record(mobile, otp_hash, expires_at, last_sent_at):
    if get_storage_backend() == "postgres":
        try:
            with get_neon_connection() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        """
                        INSERT INTO otp_verifications (mobile, otp_hash, expires_at, attempts, verified, last_sent_at)
                        VALUES (%s, %s, %s, 0, FALSE, %s)
                        ON CONFLICT (mobile) DO UPDATE SET
                            otp_hash = EXCLUDED.otp_hash,
                            expires_at = EXCLUDED.expires_at,
                            attempts = 0,
                            verified = FALSE,
                            last_sent_at = EXCLUDED.last_sent_at;
                        """,
                        (mobile, otp_hash, expires_at, last_sent_at),
                    )
            return
        except Exception:
            pass

    with _get_sqlite_connection() as conn:
        conn.execute(
            """
            INSERT INTO otp_verifications (mobile, otp_hash, expires_at, attempts, verified, last_sent_at)
            VALUES (?, ?, ?, 0, 0, ?)
            ON CONFLICT(mobile) DO UPDATE SET
                otp_hash = excluded.otp_hash,
                expires_at = excluded.expires_at,
                attempts = 0,
                verified = 0,
                last_sent_at = excluded.last_sent_at;
            """,
            (mobile, otp_hash, expires_at, last_sent_at),
        )
        conn.commit()


def get_otp_record(mobile):
    if get_storage_backend() == "postgres":
        try:
            with get_neon_connection() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        "SELECT mobile, otp_hash, expires_at, attempts, verified, last_sent_at FROM otp_verifications WHERE mobile = %s;",
                        (mobile,),
                    )
                    row = cursor.fetchone()
            if not row:
                return None
            return {
                "mobile": row[0],
                "otp_hash": row[1],
                "expires_at": row[2],
                "attempts": int(row[3] or 0),
                "verified": bool(row[4]),
                "last_sent_at": row[5],
            }
        except Exception:
            pass

    with _get_sqlite_connection() as conn:
        row = conn.execute(
            "SELECT mobile, otp_hash, expires_at, attempts, verified, last_sent_at FROM otp_verifications WHERE mobile = ?;",
            (mobile,),
        ).fetchone()
    if not row:
        return None
    return {
        "mobile": row["mobile"],
        "otp_hash": row["otp_hash"],
        "expires_at": row["expires_at"],
        "attempts": int(row["attempts"] or 0),
        "verified": bool(row["verified"]),
        "last_sent_at": row["last_sent_at"],
    }


def update_otp_state(mobile, attempts=None, verified=None):
    existing = get_otp_record(mobile)
    if not existing:
        return
    next_attempts = existing["attempts"] if attempts is None else int(attempts)
    next_verified = existing["verified"] if verified is None else bool(verified)

    if get_storage_backend() == "postgres":
        try:
            with get_neon_connection() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        "UPDATE otp_verifications SET attempts = %s, verified = %s WHERE mobile = %s;",
                        (next_attempts, next_verified, mobile),
                    )
            return
        except Exception:
            pass

    with _get_sqlite_connection() as conn:
        conn.execute(
            "UPDATE otp_verifications SET attempts = ?, verified = ? WHERE mobile = ?;",
            (next_attempts, int(next_verified), mobile),
        )
        conn.commit()


def create_user_record(user_dict):
    created_at = user_dict.get("created_at") or datetime.now(timezone.utc).isoformat()
    payload = {**user_dict, "created_at": created_at}

    if get_storage_backend() == "postgres":
        try:
            with get_neon_connection() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        """
                        INSERT INTO users (
                            id, user_code, mobile, verified_name, verified_dob,
                            aadhaar_last4, aadhaar_hash, password_hash, role,
                            is_verified, email, created_at
                        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s);
                        """,
                        (
                            payload["id"],
                            payload["user_code"],
                            payload["mobile"],
                            payload["verified_name"],
                            payload["verified_dob"],
                            payload["aadhaar_last4"],
                            payload["aadhaar_hash"],
                            payload["password_hash"],
                            payload.get("role", "user"),
                            bool(payload.get("is_verified", True)),
                            payload.get("email", ""),
                            created_at,
                        ),
                    )
            return payload
        except Exception as err:
            if psycopg is not None and isinstance(err, psycopg.errors.UniqueViolation):
                raise ValueError("Account already exists with these details.") from err

    try:
        with _get_sqlite_connection() as conn:
            conn.execute(
                """
                INSERT INTO users (
                    id, user_code, mobile, verified_name, verified_dob,
                    aadhaar_last4, aadhaar_hash, password_hash, role,
                    is_verified, email, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
                """,
                (
                    payload["id"],
                    payload["user_code"],
                    payload["mobile"],
                    payload["verified_name"],
                    payload["verified_dob"],
                    payload["aadhaar_last4"],
                    payload["aadhaar_hash"],
                    payload["password_hash"],
                    payload.get("role", "user"),
                    1 if payload.get("is_verified", True) else 0,
                    payload.get("email", ""),
                    created_at,
                ),
            )
            conn.commit()
    except sqlite3.IntegrityError as err:
        raise ValueError("Account already exists with these details.") from err
    return payload


def ensure_user_record_if_missing(user_dict):
    existing = get_user_by_id(user_dict["id"])
    if existing:
        return existing

    created_at = user_dict.get("created_at") or datetime.now(timezone.utc).isoformat()
    payload = {**user_dict, "created_at": created_at}

    if get_storage_backend() == "postgres":
        try:
            with get_neon_connection() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        """
                        INSERT INTO users (
                            id, user_code, mobile, verified_name, verified_dob,
                            aadhaar_last4, aadhaar_hash, password_hash, role,
                            is_verified, email, created_at
                        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                        ON CONFLICT (id) DO NOTHING;
                        """,
                        (
                            payload["id"],
                            payload["user_code"],
                            payload["mobile"],
                            payload["verified_name"],
                            payload["verified_dob"],
                            payload["aadhaar_last4"],
                            payload["aadhaar_hash"],
                            payload["password_hash"],
                            payload.get("role", "user"),
                            bool(payload.get("is_verified", True)),
                            payload.get("email", ""),
                            created_at,
                        ),
                    )
            found = get_user_by_id(payload["id"])
            if found:
                return found
        except Exception:
            pass

    with _get_sqlite_connection() as conn:
        conn.execute(
            """
            INSERT OR IGNORE INTO users (
                id, user_code, mobile, verified_name, verified_dob,
                aadhaar_last4, aadhaar_hash, password_hash, role,
                is_verified, email, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
            """,
            (
                payload["id"],
                payload["user_code"],
                payload["mobile"],
                payload["verified_name"],
                payload["verified_dob"],
                payload["aadhaar_last4"],
                payload["aadhaar_hash"],
                payload["password_hash"],
                payload.get("role", "user"),
                1 if payload.get("is_verified", True) else 0,
                payload.get("email", ""),
                created_at,
            ),
        )
        conn.commit()
    return get_user_by_id(payload["id"]) or payload


def _row_to_user_dict(row, is_pg=False):
    if not row:
        return None
    if is_pg:
        return {
            "id": row[0],
            "user_code": row[1],
            "mobile": row[2],
            "verified_name": row[3],
            "verified_dob": row[4],
            "aadhaar_last4": row[5],
            "aadhaar_hash": row[6],
            "password_hash": row[7],
            "role": row[8],
            "is_verified": bool(row[9]),
            "email": row[10] or "",
            "address": row[11] or "",
            "emergency_contact": row[12] or "",
            "preferred_language": row[13] or "",
            "created_at": str(row[14]),
        }
    row_keys = set(row.keys())
    return {
        "id": row["id"],
        "user_code": row["user_code"],
        "mobile": row["mobile"],
        "verified_name": row["verified_name"],
        "verified_dob": row["verified_dob"],
        "aadhaar_last4": row["aadhaar_last4"],
        "aadhaar_hash": row["aadhaar_hash"],
        "password_hash": row["password_hash"],
        "role": row["role"],
        "is_verified": bool(row["is_verified"]),
        "email": row["email"] or "",
        "address": (row["address"] or "") if "address" in row_keys else "",
        "emergency_contact": (row["emergency_contact"] or "") if "emergency_contact" in row_keys else "",
        "preferred_language": (row["preferred_language"] or "") if "preferred_language" in row_keys else "",
        "created_at": row["created_at"],
    }


def get_user_by_login_id(login_id):
    cleaned = str(login_id or "").strip()
    if not cleaned:
        return None
    upper_code = cleaned.upper()

    if get_storage_backend() == "postgres":
        try:
            with get_neon_connection() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        """
                        SELECT id, user_code, mobile, verified_name, verified_dob,
                               aadhaar_last4, aadhaar_hash, password_hash, role,
                               is_verified, email, address, emergency_contact,
                               preferred_language, created_at
                        FROM users
                        WHERE mobile = %s OR UPPER(user_code) = %s;
                        """,
                        (cleaned, upper_code),
                    )
                    row = cursor.fetchone()
            return _row_to_user_dict(row, is_pg=True)
        except Exception:
            pass

    with _get_sqlite_connection() as conn:
        row = conn.execute(
            """
            SELECT id, user_code, mobile, verified_name, verified_dob,
                   aadhaar_last4, aadhaar_hash, password_hash, role,
                   is_verified, email, address, emergency_contact,
                   preferred_language, created_at
            FROM users
            WHERE mobile = ? OR UPPER(user_code) = ?;
            """,
            (cleaned, upper_code),
        ).fetchone()
    return _row_to_user_dict(row, is_pg=False)


def get_user_by_id(user_id):
    cleaned = str(user_id or "").strip()
    if not cleaned:
        return None

    if get_storage_backend() == "postgres":
        try:
            with get_neon_connection() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        """
                        SELECT id, user_code, mobile, verified_name, verified_dob,
                               aadhaar_last4, aadhaar_hash, password_hash, role,
                               is_verified, email, address, emergency_contact,
                               preferred_language, created_at
                        FROM users WHERE id = %s;
                        """,
                        (cleaned,),
                    )
                    row = cursor.fetchone()
            return _row_to_user_dict(row, is_pg=True)
        except Exception:
            pass

    with _get_sqlite_connection() as conn:
        row = conn.execute(
            """
            SELECT id, user_code, mobile, verified_name, verified_dob,
                   aadhaar_last4, aadhaar_hash, password_hash, role,
                   is_verified, email, address, emergency_contact,
                   preferred_language, created_at
            FROM users WHERE id = ?;
            """,
            (cleaned,),
        ).fetchone()
    return _row_to_user_dict(row, is_pg=False)


def get_user_by_aadhaar_hash(aadhaar_hash):
    if not aadhaar_hash:
        return None

    if get_storage_backend() == "postgres":
        try:
            with get_neon_connection() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        """
                        SELECT id, user_code, mobile, verified_name, verified_dob,
                               aadhaar_last4, aadhaar_hash, password_hash, role,
                               is_verified, email, address, emergency_contact,
                               preferred_language, created_at
                        FROM users WHERE aadhaar_hash = %s;
                        """,
                        (aadhaar_hash,),
                    )
                    row = cursor.fetchone()
            return _row_to_user_dict(row, is_pg=True)
        except Exception:
            pass

    with _get_sqlite_connection() as conn:
        row = conn.execute(
            """
            SELECT id, user_code, mobile, verified_name, verified_dob,
                   aadhaar_last4, aadhaar_hash, password_hash, role,
                   is_verified, email, address, emergency_contact,
                   preferred_language, created_at
            FROM users WHERE aadhaar_hash = ?;
            """,
            (aadhaar_hash,),
        ).fetchone()
    return _row_to_user_dict(row, is_pg=False)


def update_user_profile(
    user_id,
    email="",
    address="",
    emergency_contact="",
    preferred_language="",
):
    """Update only optional citizen profile fields without altering verified registration columns."""
    cleaned_id = str(user_id or "").strip()
    if not cleaned_id:
        return None

    if get_storage_backend() == "postgres":
        try:
            with get_neon_connection() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        """
                        UPDATE users
                        SET email = %s,
                            address = %s,
                            emergency_contact = %s,
                            preferred_language = %s
                        WHERE id = %s;
                        """,
                        (email, address, emergency_contact, preferred_language, cleaned_id),
                    )
                    updated = cursor.rowcount > 0
                connection.commit()
            return get_user_by_id(cleaned_id) if updated else None
        except Exception as err:
            logger.warning("Failed to update user profile in PostgreSQL: %s", type(err).__name__)
            if _ACTIVE_BACKEND == "postgres":
                raise

    with _get_sqlite_connection() as conn:
        cur = conn.execute(
            """
            UPDATE users
            SET email = ?,
                address = ?,
                emergency_contact = ?,
                preferred_language = ?
            WHERE id = ?;
            """,
            (email, address, emergency_contact, preferred_language, cleaned_id),
        )
        conn.commit()
        updated = cur.rowcount > 0
    return get_user_by_id(cleaned_id) if updated else None


def delete_user_account(user_id):
    """Delete a citizen account while keeping existing complaint audit rows intact for Admin triage."""
    cleaned_id = str(user_id or "").strip()
    if not cleaned_id:
        return False

    existing = get_user_by_id(cleaned_id)
    if not existing:
        return False

    mobile = str(existing.get("mobile") or "").strip()

    if get_storage_backend() == "postgres":
        try:
            with get_neon_connection() as connection:
                with connection.cursor() as cursor:
                    cursor.execute("DELETE FROM notifications WHERE user_id = %s;", (cleaned_id,))
                    if mobile:
                        cursor.execute("DELETE FROM otp_verifications WHERE mobile = %s;", (mobile,))
                    cursor.execute("DELETE FROM users WHERE id = %s;", (cleaned_id,))
                    deleted = cursor.rowcount > 0
                connection.commit()
            return deleted
        except Exception as err:
            logger.warning("Failed to delete user account in PostgreSQL: %s", type(err).__name__)
            if _ACTIVE_BACKEND == "postgres":
                raise

    with _get_sqlite_connection() as conn:
        conn.execute("DELETE FROM notifications WHERE user_id = ?;", (cleaned_id,))
        if mobile:
            conn.execute("DELETE FROM otp_verifications WHERE mobile = ?;", (mobile,))
        cur = conn.execute("DELETE FROM users WHERE id = ?;", (cleaned_id,))
        conn.commit()
        return cur.rowcount > 0


def count_users():
    if get_storage_backend() == "postgres":
        try:
            with get_neon_connection() as connection:
                with connection.cursor() as cursor:
                    cursor.execute("SELECT COUNT(*) FROM users;")
                    return int(cursor.fetchone()[0])
        except Exception:
            pass
    with _get_sqlite_connection() as conn:
        row = conn.execute("SELECT COUNT(*) AS cnt FROM users;").fetchone()
        return int(row["cnt"] if row else 0)


def _normalize_user_ids(user_id):
    if isinstance(user_id, (list, tuple, set)):
        seen = []
        for uid in user_id:
            cleaned = str(uid or "").strip()
            if cleaned and cleaned not in seen:
                seen.append(cleaned)
        return seen
    cleaned = str(user_id or "").strip()
    return [cleaned] if cleaned else []


def _format_notification_dict(
    notif_id,
    user_id,
    complaint_id,
    event_type,
    title,
    message,
    is_read,
    created_at,
):
    cid = str(complaint_id or "")
    etype = str(event_type or "")
    ts = str(created_at or "")
    return {
        "id": notif_id,
        "user_id": user_id,
        "complaint_id": cid,
        "tracking_id": cid,
        "event_type": etype,
        "type": etype,
        "title": title,
        "message": message,
        "is_read": bool(is_read),
        "created_at": ts,
        "timestamp": ts,
    }


def create_notification(entry):
    created_at = (
        entry.get("created_at")
        or entry.get("timestamp")
        or datetime.now(timezone.utc).isoformat()
    )
    complaint_id = str(entry.get("complaint_id") or entry.get("tracking_id") or "")
    event_type = str(entry.get("event_type") or entry.get("type") or "INFO")
    title = str(entry.get("title") or "Notification")
    payload = _format_notification_dict(
        notif_id=entry["id"],
        user_id=str(entry["user_id"]),
        complaint_id=complaint_id,
        event_type=event_type,
        title=title,
        message=str(entry["message"]),
        is_read=bool(entry.get("is_read", False)),
        created_at=created_at,
    )

    if get_storage_backend() == "postgres":
        try:
            with get_neon_connection() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        """
                        INSERT INTO notifications (
                            id, user_id, complaint_id, event_type, title, message, is_read, created_at
                        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s);
                        """,
                        (
                            payload["id"],
                            payload["user_id"],
                            payload["complaint_id"],
                            payload["event_type"],
                            payload["title"],
                            payload["message"],
                            payload["is_read"],
                            payload["created_at"],
                        ),
                    )
                connection.commit()
            return payload
        except Exception as err:
            logger.warning("Failed to insert notification in PostgreSQL: %s", type(err).__name__)
            if _ACTIVE_BACKEND == "postgres":
                raise

    with _get_sqlite_connection() as conn:
        conn.execute(
            """
            INSERT INTO notifications (
                id, user_id, complaint_id, event_type, title, message, is_read, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?);
            """,
            (
                payload["id"],
                payload["user_id"],
                payload["complaint_id"],
                payload["event_type"],
                payload["title"],
                payload["message"],
                1 if payload["is_read"] else 0,
                payload["created_at"],
            ),
        )
        conn.commit()
    return payload


def list_notifications(user_id, limit=50):
    user_ids = _normalize_user_ids(user_id)
    if not user_ids:
        return []

    items = []
    if get_storage_backend() == "postgres":
        try:
            with get_neon_connection() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        """
                        SELECT id, user_id, complaint_id, event_type, title, message, is_read, created_at
                        FROM notifications
                        WHERE user_id = ANY(%s)
                        ORDER BY created_at DESC
                        LIMIT %s;
                        """,
                        (user_ids, limit),
                    )
                    for row in cursor.fetchall():
                        items.append(
                            _format_notification_dict(
                                row[0], row[1], row[2], row[3], row[4], row[5], row[6], row[7]
                            )
                        )
            return items
        except Exception as err:
            logger.warning("Failed to list notifications in PostgreSQL: %s", type(err).__name__)
            if _ACTIVE_BACKEND == "postgres":
                raise
            items = []

    placeholders = ", ".join("?" for _ in user_ids)
    with _get_sqlite_connection() as conn:
        rows = conn.execute(
            f"""
            SELECT id, user_id, complaint_id, event_type, title, message, is_read, created_at
            FROM notifications
            WHERE user_id IN ({placeholders})
            ORDER BY created_at DESC
            LIMIT ?;
            """,
            (*user_ids, limit),
        ).fetchall()
    for row in rows:
        items.append(
            _format_notification_dict(
                row["id"],
                row["user_id"],
                row["complaint_id"],
                row["event_type"],
                row["title"],
                row["message"],
                row["is_read"],
                row["created_at"],
            )
        )
    return items


def get_notification_by_id(notification_id):
    if get_storage_backend() == "postgres":
        try:
            with get_neon_connection() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        """
                        SELECT id, user_id, complaint_id, event_type, title, message, is_read, created_at
                        FROM notifications WHERE id = %s;
                        """,
                        (notification_id,),
                    )
                    row = cursor.fetchone()
            if not row:
                return None
            return _format_notification_dict(
                row[0], row[1], row[2], row[3], row[4], row[5], row[6], row[7]
            )
        except Exception as err:
            logger.warning("Failed to get notification in PostgreSQL: %s", type(err).__name__)
            if _ACTIVE_BACKEND == "postgres":
                raise

    with _get_sqlite_connection() as conn:
        row = conn.execute(
            """
            SELECT id, user_id, complaint_id, event_type, title, message, is_read, created_at
            FROM notifications WHERE id = ?;
            """,
            (notification_id,),
        ).fetchone()
    if not row:
        return None
    return _format_notification_dict(
        row["id"],
        row["user_id"],
        row["complaint_id"],
        row["event_type"],
        row["title"],
        row["message"],
        row["is_read"],
        row["created_at"],
    )


def mark_notification_read(notification_id):
    cleaned_id = str(notification_id or "").strip()
    if not cleaned_id:
        return False

    if get_storage_backend() == "postgres":
        try:
            with get_neon_connection() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        "UPDATE notifications SET is_read = TRUE WHERE id = %s;",
                        (cleaned_id,),
                    )
                    updated = cursor.rowcount > 0
                connection.commit()
                return updated
        except Exception as err:
            logger.warning("Failed to mark notification read in PostgreSQL: %s", type(err).__name__)
            if _ACTIVE_BACKEND == "postgres":
                raise

    with _get_sqlite_connection() as conn:
        cur = conn.execute(
            "UPDATE notifications SET is_read = 1 WHERE id = ?;",
            (cleaned_id,),
        )
        conn.commit()
        return cur.rowcount > 0


def mark_all_notifications_read(user_id):
    user_ids = _normalize_user_ids(user_id)
    if not user_ids:
        return 0

    if get_storage_backend() == "postgres":
        try:
            with get_neon_connection() as connection:
                with connection.cursor() as cursor:
                    cursor.execute(
                        """
                        UPDATE notifications
                        SET is_read = TRUE
                        WHERE user_id = ANY(%s) AND COALESCE(is_read, FALSE) = FALSE;
                        """,
                        (user_ids,),
                    )
                    updated_count = cursor.rowcount
                connection.commit()
                return updated_count
        except Exception as err:
            logger.warning("Failed to mark all notifications read in PostgreSQL: %s", type(err).__name__)
            if _ACTIVE_BACKEND == "postgres":
                raise

    placeholders = ", ".join("?" for _ in user_ids)
    with _get_sqlite_connection() as conn:
        cur = conn.execute(
            f"""
            UPDATE notifications
            SET is_read = 1
            WHERE user_id IN ({placeholders}) AND COALESCE(is_read, 0) = 0;
            """,
            tuple(user_ids),
        )
        conn.commit()
        return cur.rowcount
