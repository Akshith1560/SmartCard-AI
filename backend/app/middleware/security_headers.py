"""
Security headers and sliding-window rate limiting middleware.
Supports optional async Redis when settings.REDIS_URL is configured,
with a clean fallback to process-local bounded sliding-window buckets.
"""
from __future__ import annotations

import asyncio
import logging
import os
import time
import uuid
from collections import defaultdict, deque
from typing import Any, Deque, Optional

from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse

from app.core.config import settings

logger = logging.getLogger(__name__)

try:
    import redis.asyncio as aioredis  # type: ignore[import-not-found]
except ImportError:
    aioredis = None



def build_hsts_header() -> str:
    """Build a domain-compatible HSTS header (exact host by default for shared domains like *.up.railway.app)."""
    parts = ["max-age=63072000"]
    include_sub = os.getenv("HSTS_INCLUDE_SUBDOMAINS", "").lower() == "true"
    preload = os.getenv("HSTS_PRELOAD", "").lower() == "true"
    if include_sub:
        parts.append("includeSubDomains")
    if preload and include_sub:
        parts.append("preload")
    return "; ".join(parts)


class SecurityAndRateLimitMiddleware(BaseHTTPMiddleware):
    """Adds standard security headers and bounded sliding-window rate limiting."""

    MAX_BUCKETS = 2000
    WINDOW_SECONDS = 60.0

    def __init__(self, app, redis_client: Optional[Any] = None):
        super().__init__(app)
        self._buckets: dict[str, Deque[float]] = defaultdict(deque)
        self._lock = asyncio.Lock()
        self._redis_client: Optional[Any] = redis_client
        self._redis_url: Optional[str] = settings.REDIS_URL

    def _evict_stale_buckets(self, now: float) -> None:
        stale_keys = [
            key
            for key, bucket in self._buckets.items()
            if not bucket or (now - bucket[-1] > 120.0)
        ]
        for key in stale_keys:
            del self._buckets[key]

    def _get_redis(self) -> Optional[Any]:
        if self._redis_client is not None:
            return self._redis_client
        redis_url = settings.REDIS_URL
        if not redis_url or aioredis is None:
            return None
        if self._redis_url != redis_url or self._redis_client is None:
            self._redis_url = redis_url
            self._redis_client = aioredis.from_url(
                redis_url,
                encoding="utf-8",
                decode_responses=True,
                socket_connect_timeout=1.0,
                socket_timeout=1.0,
            )
        return self._redis_client

    async def _check_rate_limit_redis(self, redis_client: Any, key: str, limit: int) -> bool:
        """Sliding-window rate limit in Redis using a sorted set. Returns True if allowed."""
        now_ms = int(time.time() * 1000)
        window_start_ms = now_ms - int(self.WINDOW_SECONDS * 1000)
        member = f"{now_ms}:{uuid.uuid4().hex[:8]}"
        redis_key = f"ratelimit:{key}"

        async with redis_client.pipeline(transaction=True) as pipe:
            pipe.zremrangebyscore(redis_key, 0, window_start_ms)
            pipe.zcard(redis_key)
            pipe.zadd(redis_key, {member: now_ms})
            pipe.expire(redis_key, int(self.WINDOW_SECONDS) + 5)
            results = await pipe.execute()

        current_count = int(results[1])
        if current_count >= limit:
            # Remove the speculative entry we just added so blocked requests don't consume quota
            await redis_client.zrem(redis_key, member)
            return False
        return True

    async def _check_rate_limit_local(self, key: str, limit: int) -> bool:
        """Process-local bounded sliding-window rate limit. Returns True if allowed."""
        now = time.monotonic()
        async with self._lock:
            if len(self._buckets) > self.MAX_BUCKETS:
                self._evict_stale_buckets(now)
            q = self._buckets[key]
            while q and now - q[0] > self.WINDOW_SECONDS:
                q.popleft()
            if len(q) >= limit:
                return False
            q.append(now)
            return True

    async def _is_allowed(self, key: str, limit: int) -> bool:
        redis_client = self._get_redis()
        if redis_client is not None:
            try:
                return await self._check_rate_limit_redis(redis_client, key, limit)
            except Exception as exc:
                logger.warning("Redis rate-limit check failed, falling back to local buckets: %s", exc)
        return await self._check_rate_limit_local(key, limit)

    async def dispatch(self, request: Request, call_next) -> Response:
        # Simple sliding-window rate limit (exempt health check & docs)
        client_ip = request.client.host if request.client else "unknown"
        path = request.url.path

        limit = settings.RATE_LIMIT_PER_MINUTE
        strict_auth_paths = (
            "/api/v1/auth/login",
            "/api/v1/auth/register",
            "/api/v1/auth/totp/login",
            "/api/v1/auth/otp/verify",
            "/api/v1/auth/magic-link/verify",
            "/api/v1/auth/pin/login",
            "/api/v1/auth/recovery-codes/login",
            "/api/v1/auth/guest",
        )
        if path in strict_auth_paths:
            limit = 10
        elif path.startswith("/api/v1/auth/"):
            limit = max(20, settings.RATE_LIMIT_PER_MINUTE // 2)

        if path not in ("/health", "/health/ready", "/openapi.json", "/docs", "/redoc"):
            bucket_scope = path if path in strict_auth_paths else (path.split('/')[3] if len(path.split('/')) > 3 else 'root')
            rate_key = f"{client_ip}:{bucket_scope}"
            if not await self._is_allowed(rate_key, limit):
                return JSONResponse(
                    status_code=429,
                    content={"detail": "Rate limit exceeded. Please wait before retrying."},
                    headers={"Retry-After": "60"},
                )

        response = await call_next(request)
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=(), payment=()"
        response.headers["Cross-Origin-Opener-Policy"] = "same-origin"
        response.headers["Cross-Origin-Resource-Policy"] = "same-site"
        response.headers["X-Permitted-Cross-Domain-Policies"] = "none"
        if path not in ("/docs", "/redoc", "/openapi.json"):
            response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'"
        if settings.ENVIRONMENT == "production":
            response.headers["Strict-Transport-Security"] = build_hsts_header()
        sensitive_financial_prefixes = (
            "/api/v1/auth/",
            "/api/v1/wallet",
            "/api/v1/cards",
            "/api/v1/analytics",
            "/api/v1/recommendations",
            "/api/v1/transactions",
            "/api/v1/profile",
            "/api/v1/settings",
            "/api/v1/records",
            "/api/v1/trust",
            "/api/v1/rewards",
            "/api/v1/notifications",
            "/api/v1/admin",
        )
        if (
            path.startswith(sensitive_financial_prefixes)
            or request.headers.get("authorization")
            or request.headers.get("x-api-key")
        ):
            response.headers["Cache-Control"] = "private, no-store, no-cache, must-revalidate"
            response.headers["Pragma"] = "no-cache"
            response.headers["Vary"] = "Authorization, Cookie"
        return response
