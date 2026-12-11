"""Build a synthetic password-protected PDF for the browser test suite."""
from pathlib import Path
from reportlab.pdfgen.canvas import Canvas

target = Path(__file__).resolve().parents[1] / "tests/fixtures/encrypted.pdf"
document = Canvas(str(target), encrypt="fixture-only")
document.drawString(72, 720, "StudySnap synthetic password-protection test.")
document.save()
