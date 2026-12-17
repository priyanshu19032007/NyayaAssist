import boto3
import re

from config import AWS_REGION


def get_textract_client():
    return boto3.client(
        "textract",
        region_name=AWS_REGION
    )


def extract_bill_details(image_bytes):

    client = get_textract_client()

    response = client.detect_document_text(
        Document={
            "Bytes": image_bytes
        }
    )

    extracted_lines = []

    for block in response.get("Blocks", []):
        if block.get("BlockType") == "LINE":
            extracted_lines.append(block.get("Text", ""))

    full_text = "\n".join(extracted_lines)

    imei_pattern = r"\b\d{15}\b"

    imei_numbers = re.findall(
        imei_pattern,
        full_text
    )

    return {
        "extracted_text": full_text,
        "imei_numbers": imei_numbers,
        "status": "success"
    }