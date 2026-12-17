import boto3
from config import AWS_REGION, DYNAMODB_TABLE_NAME


def get_dynamodb_table():
    dynamodb = boto3.resource(
        "dynamodb",
        region_name=AWS_REGION
    )

    return dynamodb.Table(DYNAMODB_TABLE_NAME)


def save_complaint(complaint_data):
    table = get_dynamodb_table()

    table.put_item(
        Item=complaint_data
    )

    return {
        "success": True,
        "message": "Complaint saved successfully"
    }


def get_complaint(tracking_id):
    table = get_dynamodb_table()

    response = table.get_item(
        Key={"trackingId": tracking_id}
    )

    return response.get("Item")