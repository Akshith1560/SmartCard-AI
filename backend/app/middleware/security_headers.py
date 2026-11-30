"""
Security headers and sliding-window in-memory rate limiting middleware.
"""
from __future__ import annotations

import time
from collections import defaultdict, deque
from typing import Deque

from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse

from app.core.config import settings


class SecurityAndRateLimitMiddleware(BaseHTTPMiddleware):
    """Adds standard security headers and bounded sliding-window rate limiting."""

    MAX_BUCKETS = 2000

    def __init__(self, app):
        super().__init__(app)
        self._buckets: dict[str, Deque[float]] = defaultdict(deque)

    def _evict_stale_buckets(self, now: float) -> None:
        stale_keys = [
            key
            for key, bucket in self._buckets.items()
            if not bucket or (now - bucket[-1] > 120.0)
        ]
        for key in stale_keys:
            del self._buckets[key]

    async def dispatch(self, request: Request, call_next) -> Response:
        # Simple sliding-window rate limit (exempt health check & docs)
        client_ip = request.client.host if request.client else "unknown"
        now = time.monotonic()
        path = request.url.path

        if len(self._buckets) > self.MAX_BUCKETS:
            self._evict_stale_buckets(now)

        limit = settings.RATE_LIMIT_PER_MINUTE
        if path.startswith("/api/v1/auth/login") or path.startswith("/api/v1/auth/register"):
            limit = max(20, settings.RATE_LIMIT_PER_MINUTE // 2)

        if path not in ("/health", "/health/ready", "/openapi.json", "/docs", "/redoc"):
            bucket_scope = path.split('/')[3] if len(path.split('/')) > 3 else 'root'
            q = self._buckets[f"{client_ip}:{bucket_scope}"]
            while q and now - q[0] > 60.0:
                q.popleft()
            if len(q) >= limit:
                return JSONResponse(
                    status_code=429,
                    content={"detail": "Rate limit exceeded. Please wait before retrying."},
                    headers={"Retry-After": "60"},
                )
            q.append(now)

        response = await call_next(request)
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
        return response
