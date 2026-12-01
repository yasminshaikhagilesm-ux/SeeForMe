"""Redis-compatible cache and rate limiter with automatic in-memory local fallback."""

import threading
import time
from typing import Dict, List, Optional, Tuple

from app.core.config import get_settings


class InMemoryStore:
    """Thread-safe TTL cache and sliding-window rate limiter for local testing."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._kv: Dict[str, Tuple[str, Optional[float]]] = {}
        self._rate_hits: Dict[str, List[float]] = {}

    def get(self, key: str) -> Optional[str]:
        now = time.monotonic()
        with self._lock:
            entry = self._kv.get(key)
            if not entry:
                return None
            value, expires_at = entry
            if expires_at is not None and now >= expires_at:
                del self._kv[key]
                return None
            return value

    def set(self, key: str, value: str, ttl_seconds: Optional[int] = None) -> None:
        expires_at = (time.monotonic() + ttl_seconds) if ttl_seconds else None
        with self._lock:
            self._kv[key] = (value, expires_at)

    def delete(self, key: str) -> None:
        with self._lock:
            self._kv.pop(key, None)

    def allow_request(self, key: str, limit: int, window_seconds: int = 60) -> Tuple[bool, int]:
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            hits = [t for t in self._rate_hits.get(key, []) if t > cutoff]
            if len(hits) >= limit:
                self._rate_hits[key] = hits
                return False, 0
            hits.append(now)
            self._rate_hits[key] = hits
            return True, max(0, limit - len(hits))


class CacheBackend:
    """Wrapper selecting Redis when configured or falling back to InMemoryStore."""

    def __init__(self) -> None:
        self._memory = InMemoryStore()
        self._redis = None
        settings = get_settings()
        if settings.REDIS_URL and not settings.REDIS_URL.startswith("memory://"):
            try:
                import redis

                client = redis.Redis.from_url(
                    settings.REDIS_URL,
                    decode_responses=True,
                    socket_connect_timeout=2,
                )
                client.ping()
                self._redis = client
            except Exception:
                # Fall back cleanly to in-memory store if Redis is unreachable locally
                self._redis = None

    @property
    def is_redis(self) -> bool:
        return self._redis is not None

    def get(self, key: str) -> Optional[str]:
        if self._redis is not None:
            try:
                return self._redis.get(key)
            except Exception:
                pass
        return self._memory.get(key)

    def set(self, key: str, value: str, ttl_seconds: Optional[int] = None) -> None:
        if self._redis is not None:
            try:
                self._redis.set(key, value, ex=ttl_seconds)
                return
            except Exception:
                pass
        self._memory.set(key, value, ttl_seconds=ttl_seconds)

    def delete(self, key: str) -> None:
        if self._redis is not None:
            try:
                self._redis.delete(key)
                return
            except Exception:
                pass
        self._memory.delete(key)

    def allow_request(self, key: str, limit: int, window_seconds: int = 60) -> Tuple[bool, int]:
        if self._redis is not None:
            try:
                pipe = self._redis.pipeline()
                pipe.incr(key)
                pipe.expire(key, window_seconds)
                count, _ = pipe.execute()
                allowed = int(count) <= limit
                return allowed, max(0, limit - int(count))
            except Exception:
                pass
        return self._memory.allow_request(key, limit=limit, window_seconds=window_seconds)


_cache_instance: Optional[CacheBackend] = None


def get_cache() -> CacheBackend:
    global _cache_instance
    if _cache_instance is None:
        _cache_instance = CacheBackend()
    return _cache_instance
