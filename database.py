import hashlib
import os
import secrets
from typing import Any

from sqlalchemy import (
    Column,
    DateTime,
    Float,
    Integer,
    MetaData,
    String,
    Table,
    create_engine,
    func,
)
from sqlalchemy.exc import SQLAlchemyError

DB_URL = os.getenv("DATABASE_URL") or "postgresql+psycopg://postgres:postgres@127.0.0.1:5432/project1"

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

favorites = Table(
    "favorites",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("user_id", Integer, nullable=False),
    Column("place_id", String(100), nullable=False),
    Column("place_name", String(255), nullable=False),
    Column("place_type", String(100), nullable=False),
    Column("place_location", String(255), nullable=False),
    Column("place_rating", Float, nullable=False),
    Column("place_description", String(500), nullable=False),
    Column("created_at", DateTime(timezone=True), server_default=func.now()),
)


# Places table to store canonical place records (optional persistent source)
places = Table(
    "places",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(255), nullable=False),
    Column("type", String(100), nullable=False),
    Column("location", String(255), nullable=False),
    Column("rating", Float, nullable=False),
    Column("description", String(1000), nullable=True),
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
            # Seed the `places` table from sample data if missing
            try:
                from sqlalchemy import select
                from sample_data import sample_places

                existing_ids = {
                    row[0]
                    for row in connection.execute(select(places.c.id)).fetchall()
                }
                for p in sample_places:
                    place_id = p.get("id")
                    if place_id in existing_ids:
                        continue
                    try:
                        connection.execute(
                            places.insert().values(
                                id=place_id,
                                name=p.get("name"),
                                type=p.get("type"),
                                location=p.get("location"),
                                rating=p.get("rating", 0.0),
                                description=p.get("description", ""),
                            )
                        )
                    except Exception:
                        # ignore individual insert errors (e.g., id conflicts)
                        pass
            except Exception as exc2:
                print(f"Place seeding skipped: {exc2}")
    except SQLAlchemyError as exc:
        print(f"Database initialization skipped: {exc}")
