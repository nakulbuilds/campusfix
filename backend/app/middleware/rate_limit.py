"""Sliding-window in-memory rate limiter and security headers middleware."""

from __future__ import annotations

import threading
import time
from collections import defaultdict, deque
from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Protects auth, upload, and API endpoints from abuse."""

    def __init__(self, app, general_limit: int = 180, auth_limit: int = 30, window_seconds: int = 60):
        super().__init__(app)
        self.general_limit = general_limit
        self.auth_limit = auth_limit
        self.window_seconds = window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    async def dispatch(self, request: Request, call_next):
        client_ip = request.client.host if request.client else "unknown"
        path = request.url.path
        is_sensitive = path.startswith("/api/auth/") or path.endswith("/upload")
        bucket = f"{client_ip}:{'auth' if is_sensitive else 'api'}"
        limit = self.auth_limit if is_sensitive else self.general_limit

        now = time.monotonic()
        cutoff = now - self.window_seconds

        with self._lock:
            q = self._hits[bucket]
            while q and q[0] < cutoff:
                q.popleft()
            if len(q) >= limit:
                retry_after = max(1, int(self.window_seconds - (now - q[0])))
                return JSONResponse(
                    status_code=429,
                    content={"detail": "Too many requests. Please wait a moment and try again."},
                    headers={"Retry-After": str(retry_after)},
                )
            q.append(now)

        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        return response
