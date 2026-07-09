"""Compress receipt images server-side (backup for client compression)."""
from io import BytesIO

from django.core.files.uploadedfile import InMemoryUploadedFile

MAX_BYTES = 450_000
MAX_DIMENSION = 1200


def compress_receipt_file(uploaded_file):
    """Return a smaller JPEG for image receipts; pass PDF/other types through."""
    if not uploaded_file:
        return uploaded_file

    content_type = getattr(uploaded_file, 'content_type', '') or ''
    if not content_type.startswith('image/'):
        return uploaded_file

    if uploaded_file.size <= MAX_BYTES:
        return uploaded_file

    from PIL import Image

    uploaded_file.seek(0)
    img = Image.open(uploaded_file)
    if img.mode in ('RGBA', 'P', 'LA'):
        background = Image.new('RGB', img.size, (255, 255, 255))
        if img.mode == 'P':
            img = img.convert('RGBA')
        background.paste(img, mask=img.split()[-1] if img.mode in ('RGBA', 'LA') else None)
        img = background
    elif img.mode != 'RGB':
        img = img.convert('RGB')

    img.thumbnail((MAX_DIMENSION, MAX_DIMENSION), Image.Resampling.LANCZOS)

    quality = 82
    buf = BytesIO()
    img.save(buf, format='JPEG', quality=quality, optimize=True)

    while buf.tell() > MAX_BYTES and quality > 45:
        buf.seek(0)
        buf.truncate(0)
        quality -= 8
        img.save(buf, format='JPEG', quality=quality, optimize=True)

    buf.seek(0)
    base = (uploaded_file.name or 'receipt').rsplit('.', 1)[0]
    return InMemoryUploadedFile(
        buf, 'receipt', f'{base}.jpg', 'image/jpeg', buf.getbuffer().nbytes, None,
    )
