"""Build a synthetic password-protected PDF for the browser test suite."""
from pathlib import Path
from reportlab.pdfgen.canvas import Canvas

target = Path(__file__).resolve().parents[1] / "tests/fixtures/encrypted.pdf"
document = Canvas(str(target), encrypt="fixture-only")
document.drawString(72, 720, "StudySnap synthetic password-protection test.")
document.save()

# Selectable prose plus a dark screenshot: character count alone misses this.
from PIL import Image, ImageDraw, ImageFont
from reportlab.lib.utils import ImageReader

image = Image.new("RGB", (980, 400), "#161616")
ImageDraw.Draw(image).text((40, 160), "Hidden state carries memory", font=ImageFont.load_default(size=52), fill="white")
document = Canvas(str(target.with_name("mixed.pdf")), pagesize=(720, 420))
document.drawString(40, 330, "Recurrent networks process sequence data in order. A diagram below shows the main idea.")
document.drawImage(ImageReader(image), 40, 40, 640, 260)
document.save()
