import hashlib
import hmac
import os
import secrets
from typing import Optional

PBKDF2_ITERATIONS = 100_000
HASH_PREFIX = "pbkdf2_sha256"


def get_default_seed_password() -> str:
    return os.getenv("DEFAULT_SEED_PASSWORD", "EcoRAEE2026*").strip() or "EcoRAEE2026*"


def hash_password(plain_password: str) -> str:
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac(
        "sha256",
        plain_password.encode("utf-8"),
        salt.encode("utf-8"),
        PBKDF2_ITERATIONS,
    )
    return f"{HASH_PREFIX}${salt}${dk.hex()}"


def verify_password(plain_password: str, stored_hash: Optional[str]) -> bool:
    if not plain_password or not stored_hash:
        return False
    parts = stored_hash.split("$")
    if len(parts) != 3 or parts[0] != HASH_PREFIX:
        return False
    _, salt, expected_hex = parts
    dk = hashlib.pbkdf2_hmac(
        "sha256",
        plain_password.encode("utf-8"),
        salt.encode("utf-8"),
        PBKDF2_ITERATIONS,
    )
    return hmac.compare_digest(dk.hex(), expected_hex)
