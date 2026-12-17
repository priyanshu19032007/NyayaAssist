import os
import json
import psycopg
from dotenv import load_dotenv
from psycopg.types.json import Jsonb

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")


def get_neon_connection():
    if not DATABASE_URL:
        raise ValueError("DATABASE_URL is not configured")

    return psycopg.connect(DATABASE_URL)


def create_complaints_table():
    with get_neon_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS complaints (
                    "trackingId" VARCHAR(100) PRIMARY KEY,
                    complaint_data JSONB NOT NULL,
                    status VARCHAR(50) DEFAULT 'Submitted',
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
            """)


def save_complaint(complaint_data):
    with get_neon_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute("""
                INSERT INTO complaints
                ("trackingId", complaint_data, status)
                VALUES (%s, %s, %s)
            """, (
                complaint_data["trackingId"],
                jsonb(complaint_data),
                "Submitted"
            ))

    return {"success": True}


def get_complaint(tracking_id):
    with get_neon_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT complaint_data, status
                FROM complaints
                WHERE "trackingId" = %s
            """, (tracking_id,))

            result = cursor.fetchone()

    if result is None:
        return None

    return {
        **result[0],
        "status": result[1]
    }


def update_complaint_status(tracking_id, new_status):
    with get_neon_connection() as connection:
        with connection.cursor() as cursor:
            cursor.execute("""
                UPDATE complaints
                SET status = %s
                WHERE "trackingId" = %s
            """, (new_status, tracking_id))

            return cursor.rowcount > 0