from database.neon_db import create_complaints_table

try:
    create_complaints_table()
    print("Neon connected successfully!")
    print("Complaints table created successfully!")

except Exception as error:
    print("Neon connection failed:")
    print(error)