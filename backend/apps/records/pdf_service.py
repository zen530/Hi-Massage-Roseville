"""PDF generation for intake forms (requires reportlab).

If reportlab is not installed the intake is still saved; only the PDF
is skipped. Install with: pip install reportlab
"""
import base64
import io
import logging

from django.conf import settings
from django.core.files.base import ContentFile

logger = logging.getLogger(__name__)

try:
    from reportlab.lib.pagesizes import letter
    from reportlab.lib.units import inch
    from reportlab.lib.utils import ImageReader
    from reportlab.pdfgen import canvas as pdf_canvas
    REPORTLAB_AVAILABLE = True
except ImportError:
    REPORTLAB_AVAILABLE = False


def _wrap_text(text, max_chars=95):
    words = str(text).split()
    lines, current = [], ''
    for word in words:
        candidate = f"{current} {word}".strip()
        if len(candidate) > max_chars:
            if current:
                lines.append(current)
            current = word
        else:
            current = candidate
    if current:
        lines.append(current)
    return lines or ['']


def generate_intake_pdf(intake):
    """Render an intake form to PDF and attach it to intake.pdf_file.

    Returns True if the PDF was generated, False otherwise.
    """
    if not REPORTLAB_AVAILABLE:
        logger.warning("reportlab not installed; skipping intake PDF generation")
        return False

    try:
        buffer = io.BytesIO()
        c = pdf_canvas.Canvas(buffer, pagesize=letter)
        width, height = letter
        margin = 0.75 * inch
        y = height - margin

        business = settings.BUSINESS_CONFIG

        def ensure_space(needed=40):
            nonlocal y
            if y < margin + needed:
                c.showPage()
                y = height - margin

        def line(text, font='Helvetica', size=10, gap=14, color=(0.1, 0.23, 0.29)):
            nonlocal y
            ensure_space()
            c.setFont(font, size)
            c.setFillColorRGB(*color)
            c.drawString(margin, y, text)
            y -= gap

        def heading(text):
            nonlocal y
            y -= 6
            line(text, font='Helvetica-Bold', size=12, gap=18, color=(0.24, 0.54, 0.54))

        # Header
        line(business.get('name', 'Massage Studio'), font='Helvetica-Bold', size=18, gap=20)
        line('Client Intake & Consultation Form', font='Helvetica-Bold', size=13, gap=16)
        line(business.get('address', ''), size=9, gap=12, color=(0.4, 0.45, 0.5))
        line(f"Phone: {business.get('phone', '')}", size=9, gap=18, color=(0.4, 0.45, 0.5))

        # Client info
        heading('Client Information')
        client = intake.client
        line(f"Name: {client.get_full_name()}")
        if client.email and not client.email.endswith('@placeholder.local'):
            line(f"Email: {client.email}")
        if client.phone:
            line(f"Phone: {client.phone}")
        line(f"Date: {intake.created_at.strftime('%B %d, %Y %I:%M %p')}")
        if intake.therapist:
            line(f"Therapist: {intake.therapist.name}")

        # Answers
        data = intake.data or {}
        label_map = {
            'visit_reasons': 'Reason for Visit',
            'pain_areas': 'Areas of Pain / Discomfort',
            'pain_level': 'Pain Level (0-10)',
            'pressure': 'Preferred Pressure',
            'focus_areas': 'Areas to Focus On',
            'avoid_areas': 'Areas to Avoid',
            'conditions': 'Health Conditions',
            'medications': 'Medications',
            'allergies': 'Allergies / Skin Sensitivities',
            'pregnancy': 'Pregnancy',
            'recent_injury': 'Recent Injury or Surgery',
            'massage_experience': 'Massage Experience',
            'goals': 'Session Goals',
            'notes': 'Additional Notes',
        }
        heading('Consultation Answers')
        for key, label in label_map.items():
            value = data.get(key)
            if value in (None, '', [], {}):
                continue
            if isinstance(value, list):
                value = ', '.join(str(v) for v in value)
            for i, wrapped in enumerate(_wrap_text(f"{label}: {value}")):
                line(wrapped, gap=13)
        # Any extra keys not in the label map
        for key, value in data.items():
            if key in label_map or value in (None, '', [], {}):
                continue
            if isinstance(value, list):
                value = ', '.join(str(v) for v in value)
            pretty = key.replace('_', ' ').title()
            for wrapped in _wrap_text(f"{pretty}: {value}"):
                line(wrapped, gap=13)

        # Consent + signature
        heading('Consent')
        consent_text = data.get(
            'consent_text',
            'I confirm the information provided is accurate. I consent to receive '
            'massage therapy and understand it is not a substitute for medical care.'
        )
        for wrapped in _wrap_text(consent_text):
            line(wrapped, size=9, gap=12, color=(0.3, 0.35, 0.4))
        line(f"Agreed: {'Yes' if intake.consent_agreed else 'No'}")
        if intake.signed_name:
            line(f"Signed by: {intake.signed_name}")
        if intake.signed_at:
            line(f"Signed at: {intake.signed_at.strftime('%B %d, %Y %I:%M %p')}")

        # Signature image
        if intake.signature and intake.signature.startswith('data:image'):
            try:
                b64 = intake.signature.split(',', 1)[1]
                sig_bytes = base64.b64decode(b64)
                img = ImageReader(io.BytesIO(sig_bytes))
                ensure_space(110)
                c.drawImage(img, margin, y - 80, width=220, height=80,
                            preserveAspectRatio=True, mask='auto')
                y -= 95
            except Exception as e:
                logger.warning(f"Could not embed signature image in PDF: {e}")

        c.showPage()
        c.save()
        buffer.seek(0)

        filename = f"intake_{intake.client_id}_{intake.created_at.strftime('%Y%m%d_%H%M%S')}.pdf"
        intake.pdf_file.save(filename, ContentFile(buffer.read()), save=True)
        return True
    except Exception as e:
        logger.error(f"Intake PDF generation failed: {e}", exc_info=True)
        return False
