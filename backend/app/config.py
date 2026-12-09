"""Application configuration for CampusFix backend."""

from __future__ import annotations

import os
import secrets
from pathlib import Path


BASE_DIR = Path(__file__).resolve().parent.parent


def _load_env_file() -> None:
    """Load simple KEY=VALUE pairs from backend/.env if present without overwriting existing env."""
    env_path = BASE_DIR / ".env"
    if not env_path.exists():
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


_load_env_file()


class Settings:
    """Runtime settings for Demo Mode and persistent production storage."""

    APP_NAME: str = "CampusFix API"
    APP_VERSION: str = "1.0.0"

    FIREBASE_PROJECT_ID: str = os.getenv("FIREBASE_PROJECT_ID", "").strip()
    FIREBASE_CREDENTIALS_PATH: str = os.getenv("FIREBASE_CREDENTIALS_PATH", "").strip()
    FIREBASE_STORAGE_BUCKET: str = os.getenv("FIREBASE_STORAGE_BUCKET", "").strip()

    @property
    def demo_mode(self) -> bool:
        raw = os.getenv("DEMO_MODE", "true").strip().lower()
        has_firebase = bool(self.FIREBASE_CREDENTIALS_PATH and Path(self.FIREBASE_CREDENTIALS_PATH).exists())
        if raw == "false" and has_firebase:
            return False
        return True

    JWT_SECRET: str = os.getenv("JWT_SECRET") or secrets.token_urlsafe(32)
    JWT_EXPIRY_HOURS: int = int(os.getenv("JWT_EXPIRY_HOURS", "24"))

    CORS_ORIGINS: list[str] = [
        origin.strip()
        for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
        if origin.strip()
    ]

    DATABASE_URL: str = os.getenv("DATABASE_URL", "").strip()
    SQLITE_DB_PATH: Path = BASE_DIR / os.getenv("SQLITE_DB_PATH", "campusfix_demo.db")
    UPLOAD_DIR: Path = Path(os.getenv("UPLOAD_DIR", str(BASE_DIR / "uploads")))
    BLOB_READ_WRITE_TOKEN: str = os.getenv(
        "BLOB_READ_WRITE_TOKEN", os.getenv("VERCEL_BLOB_READ_WRITE_TOKEN", "")
    ).strip()
    BLOB_STORE_ID: str = os.getenv("BLOB_STORE_ID", "").strip()
    MAX_UPLOAD_SIZE_MB: int = int(os.getenv("MAX_UPLOAD_SIZE_MB", "5"))
    MAX_UPLOAD_BYTES: int = MAX_UPLOAD_SIZE_MB * 1024 * 1024

    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "").strip()


settings = Settings()
settings.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
