"""Secure temporary media upload validation, EXIF stripping, and TTL cleanup."""

import io
import time
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Tuple

from fastapi import HTTPException, UploadFile, status
from PIL import Image, UnidentifiedImageError

from app.core.config import get_settings

ALLOWED_IMAGE_FORMATS = {"JPEG", "PNG", "WEBP"}
ALLOWED_AUDIO_EXTENSIONS = {".m4a", ".mp4", ".wav", ".mp3", ".aac", ".ogg", ".webm"}
ALLOWED_AUDIO_MIMES = {
    "audio/mp4",
    "audio/m4a",
    "audio/x-m4a",
    "audio/wav",
    "audio/x-wav",
    "audio/mpeg",
    "audio/aac",
    "audio/ogg",
    "audio/webm",
    "application/octet-stream",
}


@dataclass
class ValidatedImage:
    token: str
    mime_type: str
    data: bytes
    temp_path: Path
    width: int
    height: int


def cleanup_expired_temp_media() -> int:
    """Remove temporary media files older than TEMP_MEDIA_TTL_SECONDS."""
    settings = get_settings()
    root = settings.temp_media_path
    now = time.time()
    removed = 0
    for item in root.iterdir():
        if item.is_file():
            try:
                if now - item.stat().st_mtime > settings.TEMP_MEDIA_TTL_SECONDS:
                    item.unlink(missing_ok=True)
                    removed += 1
            except OSError:
                continue
    return removed


async def validate_and_sanitize_image(upload: UploadFile) -> ValidatedImage:
    """Read, validate, strip metadata, and store a short-lived copy of an uploaded image."""
    settings = get_settings()
    cleanup_expired_temp_media()

    raw = await upload.read()
    if not raw:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The uploaded image file is empty.",
        )
    if len(raw) > settings.max_upload_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Image exceeds maximum size of {settings.MAX_UPLOAD_MB} MB.",
        )

    try:
        with Image.open(io.BytesIO(raw)) as img:
            img.verify()
        with Image.open(io.BytesIO(raw)) as img:
            fmt = (img.format or "").upper()
            if fmt not in ALLOWED_IMAGE_FORMATS:
                raise HTTPException(
                    status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                    detail="Unsupported image format. Please upload a JPEG, PNG, or WEBP image.",
                )
            width, height = img.size
            rgb = img.convert("RGB")
            sanitized_buf = io.BytesIO()
            rgb.save(sanitized_buf, format="JPEG", quality=85, optimize=True)
            sanitized_bytes = sanitized_buf.getvalue()
    except HTTPException:
        raise
    except (UnidentifiedImageError, OSError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or corrupted image file.",
        )

    token = str(uuid.uuid4())
    temp_path = settings.temp_media_path / f"{token}.jpg"
    temp_path.write_bytes(sanitized_bytes)

    return ValidatedImage(
        token=token,
        mime_type="image/jpeg",
        data=sanitized_bytes,
        temp_path=temp_path,
        width=width,
        height=height,
    )


async def validate_audio_upload(upload: UploadFile) -> Tuple[bytes, str, str]:
    """Validate an uploaded audio clip and return (bytes, filename, content_type)."""
    settings = get_settings()
    raw = await upload.read()
    if not raw:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The uploaded audio recording is empty.",
        )
    if len(raw) > settings.max_upload_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Audio exceeds maximum size of {settings.MAX_UPLOAD_MB} MB.",
        )

    filename = upload.filename or "audio.m4a"
    ext = Path(filename).suffix.lower()
    content_type = (upload.content_type or "audio/mp4").lower()
    if ext and ext not in ALLOWED_AUDIO_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Unsupported audio format.",
        )
    if content_type not in ALLOWED_AUDIO_MIMES:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Unsupported audio MIME type.",
        )
    return raw, filename, content_type
