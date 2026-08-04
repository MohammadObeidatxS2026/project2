import re
import secrets
from typing import Any, Optional

from flask import jsonify, request
from sqlalchemy import select

from database import engine, users, verify_password


EMAIL_PATTERN = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]+$")
PASSWORD_PATTERN = re.compile(r"^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{6,12}$")

def parse_bearer_token() -> Optional[str]:
    header = request.headers.get("Authorization", "")
    if header.startswith("Bearer "):
        return header.split(" ", 1)[1].strip()
    return None


def is_valid_email(email: str) -> bool:
    return bool(EMAIL_PATTERN.fullmatch(email))


def is_valid_password(password: str) -> bool:
    return bool(PASSWORD_PATTERN.fullmatch(password))


def get_authenticated_user(token_store: dict[str, int]) -> Optional[dict[str, Any]]:
    token = parse_bearer_token()
    if not token or token not in token_store:
        return None

    with engine.connect() as connection:
        result = connection.execute(select(users).where(users.c.id == token_store[token])).fetchone()

    if not result:
        return None

    return dict(result._mapping)


def login_user(payload: dict[str, Any], token_store: dict[str, int]) -> tuple[Any, int]:
    email = str(payload.get("email", "")).strip().lower()
    password = str(payload.get("password", ""))

    if not email or not password:
        return jsonify({"error": "Email and password are required."}), 400

    with engine.connect() as connection:
        result = connection.execute(select(users).where(users.c.email == email)).fetchone()

    if not result:
        return jsonify({"error": "Invalid credentials."}), 401

    user_row = dict(result._mapping)
    if not verify_password(password, user_row["password_hash"]):
        return jsonify({"error": "Invalid credentials."}), 401

    token = secrets.token_hex(16)
    token_store[token] = user_row["id"]
    user_payload = {
        "id": user_row["id"],
        "name": user_row["name"],
        "email": user_row["email"],
    }
    return jsonify({"user": user_payload, "token": token}), 200


def register_user(payload: dict[str, Any], token_store: dict[str, int]) -> tuple[Any, int]:
    name = str(payload.get("name", ""))
    email = str(payload.get("email", "")).strip().lower()
    password = str(payload.get("password", ""))

    if not name or not email or not password:
        return jsonify({"error": "Name, email, and password are required."}), 400

    if name != name.strip():
        return jsonify({"error": "Name cannot contain leading or trailing spaces."}), 400

    if not re.fullmatch(r"[A-Za-z ]+", name):
        return jsonify({"error": "Name must contain only letters and spaces."}), 400

    if not is_valid_email(email):
        return jsonify({"error": "Email address is invalid. The domain suffix must contain only letters."}), 400

    if not is_valid_password(password):
        return jsonify({"error": "Password must be 6-12 characters and include uppercase letters, lowercase letters, numbers, and symbols."}), 400

    try:
        with engine.connect() as connection:
            existing = connection.execute(select(users).where(users.c.email == email)).fetchone()
            if existing:
                return jsonify({"error": "A user with that email already exists."}), 409

            from database import hash_password
            password_hash = hash_password(password)
            inserted = connection.execute(
                users.insert().values(name=name, email=email, password_hash=password_hash)
            )
            user_id = inserted.inserted_primary_key[0]
            # commit handled by connection context for most DBAPIs, but keep explicit for safety
            try:
                connection.commit()
            except Exception:
                pass
    except Exception:
        return jsonify({"error": "Database unavailable."}), 503

    token = secrets.token_hex(16)
    token_store[token] = user_id
    return jsonify({"user": {"id": user_id, "name": name, "email": email}, "token": token}), 201
