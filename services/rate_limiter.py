import threading
import time
from fastapi import HTTPException, Request

from database.neon_db import check_rate_limit_bucket

_MEMORY_BUCKETS: dict[str, tuple[int, float]] = {}
_LOCK = threading.Lock()
_MAX_MEMORY_BUCKETS = 2500


def get_client_ip(request: Request) -> str:
    for header in ("x-vercel-forwarded-for", "x-real-ip", "x-forwarded-for"):
        raw = request.headers.get(header)
        if raw:
            first = raw.split(",")[0].strip()
            if first:
                return first[:64]
    if request.client and request.client.host:
        return str(request.client.host)[:64]
    return "unknown"


def _prune_memory_buckets(now: float) -> None:
    if len(_MEMORY_BUCKETS) < _MAX_MEMORY_BUCKETS:
        return
    expired = [k for k, (_, reset_at) in _MEMORY_BUCKETS.items() if reset_at <= now]
    for k in expired:
        _MEMORY_BUCKETS.pop(k, None)
    if len(_MEMORY_BUCKETS) >= _MAX_MEMORY_BUCKETS:
        for k in list(_MEMORY_BUCKETS.keys())[: _MAX_MEMORY_BUCKETS // 2]:
            _MEMORY_BUCKETS.pop(k, None)


def _check_memory_bucket(bucket_key: str, max_requests: int, window_seconds: int) -> tuple[bool, int]:
    now = time.time()
    with _LOCK:
        _prune_memory_buckets(now)
        entry = _MEMORY_BUCKETS.get(bucket_key)
        if not entry or entry[1] <= now:
            _MEMORY_BUCKETS[bucket_key] = (1, now + window_seconds)
            return True, 0
        count, reset_at = entry
        if count >= max_requests:
            retry_after = max(1, int(reset_at - now) + 1)
            return False, retry_after
        _MEMORY_BUCKETS[bucket_key] = (count + 1, reset_at)
        return True, 0


def enforce_rate_limit(
    request: Request,
    scope: str,
    max_requests: int,
    window_seconds: int,
    persistent: bool = False,
    subject_key: str | None = None,
) -> None:
    client_id = subject_key or get_client_ip(request)
    bucket_key = f"{scope}:{client_id}"

    if persistent:
        allowed, retry_after = check_rate_limit_bucket(
            bucket_key=bucket_key,
            max_requests=max_requests,
            window_seconds=window_seconds,
        )
    else:
        allowed, retry_after = _check_memory_bucket(
            bucket_key=bucket_key,
            max_requests=max_requests,
            window_seconds=window_seconds,
        )

    if not allowed:
        raise HTTPException(
            status_code=429,
            detail=f"Too many requests. Please wait {retry_after} seconds before retrying.",
            headers={"Retry-After": str(retry_after)},
        )
