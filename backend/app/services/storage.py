"""Local development and Vercel Blob image storage."""

from __future__ import annotations

import os
from pathlib import Path

from app.config import settings


async def store_complaint_image(filename: str, content: bytes, content_type: str) -> str:
    if settings.BLOB_READ_WRITE_TOKEN or (
        settings.BLOB_STORE_ID and os.getenv("VERCEL_OIDC_TOKEN")
    ):
        from vercel import blob

        result = await blob.put_blob(
            f"complaints/{filename}",
            content,
            access="public",
            add_random_suffix=False,
            content_type=content_type,
        )
        return result.url

    if os.getenv("VERCEL"):
        raise RuntimeError("Vercel Blob is not configured for image uploads.")

    destination = settings.UPLOAD_DIR / Path(filename).name
    destination.write_bytes(content)
    return f"/uploads/{destination.name}"
