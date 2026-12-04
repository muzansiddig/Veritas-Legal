import os
import time
from collections import defaultdict, deque
from typing import Deque, Dict, Tuple
from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware


class SlidingWindowRateLimiter(BaseHTTPMiddleware):
    """
    Lightweight sliding-window API rate limiter for FastAPI & Vercel Serverless.
    Applies tighter thresholds on authentication & AI compute endpoints and
    emits standard X-RateLimit-* headers on every API response.
    """

    def __init__(self, app):
        super().__init__(app)
        self._hits: Dict[str, Deque[float]] = defaultdict(deque)
        self.window_seconds = int(os.getenv("RATE_LIMIT_WINDOW_SECONDS", "60"))
        self.auth_limit = int(os.getenv("RATE_LIMIT_AUTH_PER_MIN", "30"))
        self.ai_limit = int(os.getenv("RATE_LIMIT_AI_PER_MIN", "45"))
        self.default_limit = int(os.getenv("RATE_LIMIT_DEFAULT_PER_MIN", "150"))

    def _get_client_ip(self, request: Request) -> str:
        xff = request.headers.get("x-forwarded-for")
        if xff:
            return xff.split(",")[0].strip()
        if request.client and request.client.host:
            return request.client.host
        return "unknown"

    def _select_bucket(self, path: str) -> Tuple[str, int]:
        if "/auth/login" in path or "/auth/signup" in path or "/auth/demo-login" in path:
            return "auth", self.auth_limit
        if "/analysis/" in path:
            return "ai", self.ai_limit
        return "default", self.default_limit

    async def dispatch(self, request: Request, call_next):
        # Allow automated tests to opt out explicitly unless testing rate limit itself
        if os.getenv("DISABLE_RATE_LIMIT") == "1" or request.method == "OPTIONS":
            return await call_next(request)

        path = request.url.path
        if path in ("/", "/health", "/openapi.json", "/docs"):
            return await call_next(request)

        ip = self._get_client_ip(request)
        bucket, limit = self._select_bucket(path)
        key = f"{bucket}:{ip}"
        now = time.time()
        cutoff = now - self.window_seconds

        q = self._hits[key]
        while q and q[0] <= cutoff:
            q.popleft()

        if len(q) >= limit:
            retry_after = max(1, int(self.window_seconds - (now - q[0])))
            return JSONResponse(
                status_code=429,
                content={
                    "detail": "Rate limit exceeded. Please retry after the cooldown window.",
                    "retry_after_seconds": retry_after,
                },
                headers={
                    "X-RateLimit-Limit": str(limit),
                    "X-RateLimit-Remaining": "0",
                    "X-RateLimit-Reset": str(int(now + retry_after)),
                    "Retry-After": str(retry_after),
                },
            )

        q.append(now)
        remaining = max(0, limit - len(q))
        response = await call_next(request)
        response.headers["X-RateLimit-Limit"] = str(limit)
        response.headers["X-RateLimit-Remaining"] = str(remaining)
        response.headers["X-RateLimit-Reset"] = str(int(now + self.window_seconds))
        return response
