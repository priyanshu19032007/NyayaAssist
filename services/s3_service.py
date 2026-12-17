from io import BytesIO
import boto3

from config import AWS_REGION, S3_BUCKET_NAME


def get_s3_client():
    return boto3.client(
        "s3",
        region_name=AWS_REGION
    )


def upload_file(file_bytes, object_key, content_type):
    if not S3_BUCKET_NAME:
        raise ValueError("S3_BUCKET_NAME is not configured")

    if not file_bytes:
        raise ValueError("File is empty")

    client = get_s3_client()

    client.upload_fileobj(
        BytesIO(file_bytes),
        S3_BUCKET_NAME,
        object_key,
        ExtraArgs={
            "ContentType": content_type
        }
    )

    return object_key


def generate_file_url(object_key, expires_in=3600):
    if not S3_BUCKET_NAME:
        raise ValueError("S3_BUCKET_NAME is not configured")

    client = get_s3_client()

    return client.generate_presigned_url(
        "get_object",
        Params={
            "Bucket": S3_BUCKET_NAME,
            "Key": object_key
        },
        ExpiresIn=expires_in
    )