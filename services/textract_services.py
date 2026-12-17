import re
from io import BytesIO

from config import AWS_REGION, has_aws_credentials

try:
    import boto3
except ImportError:
    boto3 = None

try:
    from pypdf import PdfReader
except ImportError:
    PdfReader = None

try:
    from PIL import Image
except ImportError:
    Image = None

try:
    import pytesseract
except ImportError:
    pytesseract = None


def get_textract_client():
    if boto3 is None:
        raise ImportError("boto3 is not installed")
    return boto3.client("textract", region_name=AWS_REGION)


def _extract_entities(text):
    imei_numbers = re.findall(r"\b\d{15}\b", text or "")
    utr_numbers = re.findall(r"\b\d{12}\b", text or "")
    return imei_numbers, utr_numbers


def extract_bill_details(image_bytes, filename="", content_type=""):
    if not image_bytes:
        return {
            "extracted_text": "",
            "imei_numbers": [],
            "utr_numbers": [],
            "status": "empty",
        }

    is_pdf = (
        str(content_type).lower() == "application/pdf"
        or str(filename).lower().endswith(".pdf")
        or image_bytes[:5].startswith(b"%PDF")
    )

    if has_aws_credentials() and boto3 is not None and not is_pdf:
        try:
            client = get_textract_client()
            response = client.detect_document_text(Document={"Bytes": image_bytes})
            extracted_lines = [
                block.get("Text", "")
                for block in response.get("Blocks", [])
                if block.get("BlockType") == "LINE"
            ]
            full_text = "\n".join(extracted_lines)
            imei_numbers, utr_numbers = _extract_entities(full_text)
            return {
                "extracted_text": full_text,
                "imei_numbers": imei_numbers,
                "utr_numbers": utr_numbers,
                "status": "success",
            }
        except Exception:
            pass

    extracted_lines = []

    if is_pdf and PdfReader is not None:
        try:
            reader = PdfReader(BytesIO(image_bytes))
            for page in reader.pages[:15]:
                page_text = (page.extract_text() or "").strip()
                if page_text:
                    extracted_lines.append(page_text)
        except Exception:
            pass
    elif not is_pdf and Image is not None:
        try:
            img = Image.open(BytesIO(image_bytes))
            if pytesseract is not None:
                try:
                    ocr_text = (pytesseract.image_to_string(img) or "").strip()
                    if ocr_text:
                        extracted_lines.append(ocr_text)
                except Exception:
                    pass
            if not extracted_lines:
                extracted_lines.append(
                    f"Image attached ({img.format or 'IMG'} {img.width}x{img.height}px)"
                )
        except Exception:
            pass

    full_text = "\n".join(extracted_lines)
    imei_numbers, utr_numbers = _extract_entities(full_text)

    return {
        "extracted_text": full_text,
        "imei_numbers": imei_numbers,
        "utr_numbers": utr_numbers,
        "status": "success",
    }
