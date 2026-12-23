"""
FOODBRIDGE Two-Stage AI Food Image Recognition Service (FastAPI)
Stage 1: Image quality & food-presence validation (FOOD_DETECTED | NON_FOOD_IMAGE | UNCLEAR_IMAGE | LOW_QUALITY_IMAGE)
Stage 2: Food identification (only when Stage 1 == FOOD_DETECTED)
Never manufactures confidence scores or food descriptions for non-food images.
"""

from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, ImageFilter, ImageStat
import base64
import io
import json
import os
import urllib.request

app = FastAPI(title="FoodBridge Two-Stage AI Service", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("ALLOWED_ORIGINS", "*").split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

ALLOWED_MIME_TYPES = {"image/jpeg", "image/png", "image/webp"}
MAX_FILE_SIZE_BYTES = 8 * 1024 * 1024  # 8 MB
VALID_CATEGORIES = {
    "Rice",
    "Biryani",
    "Curries",
    "Vegetables",
    "Fruits",
    "Bakery",
    "Snacks",
    "Packaged Food",
    "Other",
}

VISION_PROMPT = """You are a strict two-stage food donation image validator for FoodBridge.
STAGE 1 (IMAGE VALIDATION):
Determine if this photograph clearly shows identifiable human food suitable for donation.
Reject (is_food=false) any human selfies, people, animals/dogs, vehicles/cars, landscapes, buildings, documents, screenshots of UI/text, empty tables, or random non-food objects.
If the image is too blurry, dark, or ambiguous to tell, set classification to UNCLEAR_IMAGE or LOW_QUALITY_IMAGE and is_food=false.

STAGE 2 (FOOD IDENTIFICATION - ONLY IF is_food=true AND classification=FOOD_DETECTED):
Identify food_name (or "Unknown Food" if unsure), food_category (one of: Rice, Biryani, Curries, Vegetables, Fruits, Bakery, Snacks, Packaged Food, Other), visible_observations (list of short strings of what is actually visible), and image_quality (GOOD, UNCLEAR, or LOW_QUALITY).
Set recognition_confidence to null (do not invent calibrated probabilities).

Return ONLY valid JSON matching this exact schema:
{
  "is_food": boolean,
  "classification": "FOOD_DETECTED" | "NON_FOOD_IMAGE" | "UNCLEAR_IMAGE" | "LOW_QUALITY_IMAGE",
  "food_name": string | null,
  "food_category": string | null,
  "recognition_confidence": null,
  "visible_observations": string[],
  "image_quality": "GOOD" | "UNCLEAR" | "LOW_QUALITY",
  "requires_manual_review": true,
  "message": string
}"""


def assess_image_quality(img: Image.Image) -> tuple[str, str | None]:
    """Deterministic PIL quality gate before calling Vision LLM."""
    w, h = img.size
    if w < 160 or h < 160:
        return "LOW_QUALITY", "LOW_QUALITY_IMAGE"

    gray = img.convert("L")
    mean_brightness = ImageStat.Stat(gray).mean[0]
    if mean_brightness < 28 or mean_brightness > 246:
        return "LOW_QUALITY", "LOW_QUALITY_IMAGE"

    edges = gray.filter(ImageFilter.FIND_EDGES)
    edge_mean = ImageStat.Stat(edges).mean[0]
    if edge_mean < 6.0:
        return "UNCLEAR", "UNCLEAR_IMAGE"

    return "GOOD", None


def call_gemini_vision(image_bytes: bytes, mime_type: str, api_key: str) -> dict:
    b64 = base64.b64encode(image_bytes).decode("utf-8")
    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={api_key}"
    payload = {
        "contents": [
            {
                "parts": [
                    {"text": VISION_PROMPT},
                    {"inline_data": {"mime_type": mime_type, "data": b64}},
                ]
            }
        ],
        "generationConfig": {
            "response_mime_type": "application/json",
            "temperature": 0.1,
        },
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        body = json.loads(resp.read().decode("utf-8"))
    text = body["candidates"][0]["content"]["parts"][0]["text"]
    parsed = json.loads(text)

    classification = parsed.get("classification")
    if classification not in {"FOOD_DETECTED", "NON_FOOD_IMAGE", "UNCLEAR_IMAGE", "LOW_QUALITY_IMAGE"}:
        raise ValueError("Invalid classification from vision model")

    if classification != "FOOD_DETECTED" or not parsed.get("is_food"):
        return {
            "is_food": False,
            "classification": classification if classification != "FOOD_DETECTED" else "NON_FOOD_IMAGE",
            "food_name": None,
            "food_category": None,
            "recognition_confidence": None,
            "visible_observations": [],
            "image_quality": parsed.get("image_quality", "GOOD"),
            "requires_manual_review": True,
            "message": parsed.get("message") or "No identifiable food detected. Please upload a food photograph.",
        }

    cat = parsed.get("food_category")
    if cat not in VALID_CATEGORIES:
        cat = "Other"

    return {
        "is_food": True,
        "classification": "FOOD_DETECTED",
        "food_name": parsed.get("food_name") or "Unknown Food",
        "food_category": cat,
        "recognition_confidence": None,
        "visible_observations": parsed.get("visible_observations") or [],
        "image_quality": parsed.get("image_quality", "GOOD"),
        "requires_manual_review": True,
        "message": "Food identified. Please verify the details.",
    }


@app.get("/health")
async def health():
    return {"status": "ok", "service": "foodbridge-ai-v2", "vision_configured": bool(os.getenv("GEMINI_API_KEY"))}


@app.post("/classify")
async def classify_food(file: UploadFile = File(...)):
    if file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(status_code=400, detail="Unsupported image format. Use JPEG, PNG, or WebP.")

    contents = await file.read()
    if len(contents) > MAX_FILE_SIZE_BYTES:
        raise HTTPException(status_code=400, detail="Image exceeds 8 MB limit.")

    try:
        image = Image.open(io.BytesIO(contents))
        image.verify()
        image = Image.open(io.BytesIO(contents))
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Invalid image file: {exc}")

    # Stage 1A: Deterministic image quality gate
    quality, quality_failure = assess_image_quality(image)
    if quality_failure is not None:
        return {
            "is_food": False,
            "classification": quality_failure,
            "food_name": None,
            "food_category": None,
            "recognition_confidence": None,
            "visible_observations": [],
            "image_quality": quality,
            "requires_manual_review": True,
            "message": "Image is too blurry, dark, or low resolution. Please upload a clearer photograph.",
        }

    # Stage 1B + Stage 2: Vision model validation & food identification
    gemini_key = os.getenv("GEMINI_API_KEY")
    if not gemini_key:
        # Abstain rather than inventing food descriptions or fake confidence
        return {
            "is_food": False,
            "classification": "UNCLEAR_IMAGE",
            "food_name": None,
            "food_category": None,
            "recognition_confidence": None,
            "visible_observations": [],
            "image_quality": quality,
            "requires_manual_review": True,
            "message": "AI vision provider key is not configured on the server. Please enter food details manually.",
        }

    try:
        return call_gemini_vision(contents, file.content_type, gemini_key)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Vision AI error: {exc}")
