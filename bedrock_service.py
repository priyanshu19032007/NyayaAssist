import json
import boto3

from config import AWS_REGION, BEDROCK_MODEL_ID


def get_bedrock_client():
    return boto3.client(
        service_name="bedrock-runtime",
        region_name=AWS_REGION
    )


def analyze_complaint(complaint, language="en"):

    if not BEDROCK_MODEL_ID:
        raise ValueError("BEDROCK_MODEL_ID is missing in .env")

    client = get_bedrock_client()

    prompt = f"""
You are an AI assistant helping users prepare
a factual police complaint draft.

Analyze the following complaint.

Complaint:
{complaint}

Language: {language}

Tasks:
1. Summarize the complaint.
2. Identify missing information.
3. Ask relevant follow-up questions.
4. Suggest potentially relevant BNS provisions
   for human verification.
5. Do not invent facts or legal sections.

Return the result in JSON format:
{{
    "summary": "",
    "missing_information": [],
    "questions": [],
    "suggested_sections": [],
    "draft": ""
}}
"""

    response = client.converse(
        modelId=BEDROCK_MODEL_ID,
        messages=[
            {
                "role": "user",
                "content": [{"text": prompt}]
            }
        ],
        inferenceConfig={
            "maxTokens": 1500,
            "temperature": 0.2
        }
    )

    output = response["output"]["message"]["content"][0]["text"]

    try:
        return json.loads(output)
    except json.JSONDecodeError:
        return {
            "summary": output,
            "missing_information": [],
            "questions": [],
            "suggested_sections": [],
            "draft": output
        }