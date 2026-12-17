from database.neon_db import (
    create_complaints_table,
    save_complaint,
    get_complaint,
    update_complaint_status
)

complaint = {
    "trackingId": "TEST-001",
    "name": "Test User",
    "description": "Test complaint for database verification"
}

try:
    create_complaints_table()

    print("Saving complaint...")
    print(save_complaint(complaint))

    print("Retrieving complaint...")
    result = get_complaint("TEST-001")
    print(result)

    print("Updating complaint status...")
    print(update_complaint_status("TEST-001", "Under Review"))

    print("Final complaint:")
    print(get_complaint("TEST-001"))

except Exception as error:
    print("Error:", error)