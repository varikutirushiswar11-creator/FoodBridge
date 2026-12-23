"""
Unit tests for FoodBridge Stage-1 PIL Image Quality Gate (no network/API required).
Verifies that low-res, dark, and blurry images are rejected before Stage 2.
"""
from PIL import Image, ImageDraw, ImageFilter, ImageStat
import random


def assess_image_quality(img: Image.Image) -> tuple[str, str | None]:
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


def run_tests():
    # 1. Low-resolution image -> LOW_QUALITY_IMAGE
    small = Image.new("RGB", (64, 64), (120, 120, 120))
    q, fail = assess_image_quality(small)
    assert fail == "LOW_QUALITY_IMAGE", f"Expected LOW_QUALITY_IMAGE, got {fail}"

    # 2. Very dark image -> LOW_QUALITY_IMAGE
    dark = Image.new("RGB", (300, 300), (5, 5, 5))
    q, fail = assess_image_quality(dark)
    assert fail == "LOW_QUALITY_IMAGE", f"Expected LOW_QUALITY_IMAGE, got {fail}"

    # 3. Blurry / flat image -> UNCLEAR_IMAGE
    flat = Image.new("RGB", (300, 300), (140, 140, 140))
    q, fail = assess_image_quality(flat)
    assert fail == "UNCLEAR_IMAGE", f"Expected UNCLEAR_IMAGE, got {fail}"

    # 4. Crisp textured image -> GOOD
    crisp = Image.new("RGB", (300, 300), (200, 160, 90))
    draw = ImageDraw.Draw(crisp)
    random.seed(42)
    for _ in range(120):
        x0, y0 = random.randint(0, 260), random.randint(0, 260)
        draw.rectangle([x0, y0, x0 + 25, y0 + 25], fill=(random.randint(30, 220), 90, 40))
    q, fail = assess_image_quality(crisp)
    assert fail is None and q == "GOOD", f"Expected GOOD/None, got {q}/{fail}"

    print("All 4 Python Stage-1 image quality gate tests PASSED.")


if __name__ == "__main__":
    run_tests()
