"""Production Firebase adapter (used when DEMO_MODE=false and valid credentials are supplied)."""

from __future__ import annotations

from typing import Any, Optional
from app.config import settings


class FirebaseUnavailableError(RuntimeError):
    """Raised when Firebase production mode is requested without configured credentials."""


def get_firebase_status() -> dict[str, Any]:
    """Return non-sensitive Firebase configuration status."""
    return {
        "demo_mode": settings.demo_mode,
        "firebase_project_id_configured": bool(settings.FIREBASE_PROJECT_ID),
        "firebase_credentials_configured": bool(settings.FIREBASE_CREDENTIALS_PATH),
    }


def verify_firebase_token(id_token: str) -> dict[str, Any]:
    """Verify a Firebase ID token in production mode using firebase-admin."""
    if settings.demo_mode:
        raise FirebaseUnavailableError("Firebase verification skipped in Demo Mode.")
    try:
        import firebase_admin
        from firebase_admin import auth, credentials

        if not firebase_admin._apps:
            cred = credentials.Certificate(settings.FIREBASE_CREDENTIALS_PATH)
            firebase_admin.initialize_app(cred, {
                "projectId": settings.FIREBASE_PROJECT_ID or None,
                "storageBucket": settings.FIREBASE_STORAGE_BUCKET or None,
            })
        decoded = auth.verify_id_token(id_token)
        return decoded
    except ImportError as exc:
        raise FirebaseUnavailableError("firebase-admin package is not installed.") from exc
