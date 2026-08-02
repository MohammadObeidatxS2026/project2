import hashlib
import os
import secrets
from typing import Any

from flask import Flask, jsonify, render_template, request
from sqlalchemy import (Column, DateTime, Integer, MetaData, String, Table,
                        create_engine, func, select)
from sqlalchemy.exc import SQLAlchemyError

app = Flask(__name__)
app.config["SECRET_KEY"] = os.getenv("SECRET_KEY", "dev-secret-key")

DB_URL = os.getenv(
    "DATABASE_URL",
    "postgresql+psycopg://postgres:postgres@127.0.0.1:5432/project1",
)

engine = create_engine(DB_URL)
metadata = MetaData()

users = Table(
    "users",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(100), nullable=False),
    Column("email", String(255), nullable=False, unique=True),
    Column("password_hash", String(255), nullable=False),
    Column("created_at", DateTime(timezone=True), server_default=func.now()),
)


def hash_password(password: str) -> str:
    salt = secrets.token_hex(8)
    digest = hashlib.sha256(f"{salt}:{password}".encode("utf-8")).hexdigest()
    return f"{salt}:{digest}"


def verify_password(password: str, password_hash: str) -> bool:
    if not password_hash or ":" not in password_hash:
        return False
    salt, digest = password_hash.split(":", 1)
    if digest.startswith("$"):
        digest = digest[1:]
    expected = hashlib.sha256(f"{salt}:{password}".encode("utf-8")).hexdigest()
    return digest == expected


def init_db() -> None:
    try:
        with engine.begin() as connection:
            metadata.create_all(connection)
    except SQLAlchemyError as exc:
        print(f"Database initialization skipped: {exc}")


init_db()


@app.route("/")
def index() -> str:
    return render_template("index.html")


@app.route("/login")
def login_page() -> str:
    return render_template("login.html")


@app.route("/register")
def register_page() -> str:
    return render_template("register.html")


@app.route("/dashboard")
def dashboard_page() -> str:
    return render_template("dashboard.html")


@app.route("/favorites")
def favorites_page() -> str:
    return render_template("favorites.html")


@app.route("/auth/login", methods=["POST"])
def login() -> tuple[Any, int]:
    payload = request.get_json(silent=True) or {}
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
    user_payload = {
        "id": user_row["id"],
        "name": user_row["name"],
        "email": user_row["email"],
    }
    return jsonify({"user": user_payload, "token": token}), 200


@app.route("/auth/register", methods=["POST"])
def register() -> tuple[Any, int]:
    payload = request.get_json(silent=True) or {}
    name = str(payload.get("name", "")).strip()
    email = str(payload.get("email", "")).strip().lower()
    password = str(payload.get("password", ""))

    if not name or not email or not password:
        return jsonify({"error": "Name, email, and password are required."}), 400

    with engine.connect() as connection:
        existing = connection.execute(select(users).where(users.c.email == email)).fetchone()
        if existing:
            return jsonify({"error": "A user with that email already exists."}), 409

        password_hash = hash_password(password)
        inserted = connection.execute(
            users.insert().values(name=name, email=email, password_hash=password_hash)
        )
        user_id = inserted.inserted_primary_key[0]
        connection.commit()

    token = secrets.token_hex(16)
    return jsonify({"user": {"id": user_id, "name": name, "email": email}, "token": token}), 201


if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0", port=5001)
