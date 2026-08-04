import os
from typing import Any

from flask import Flask, jsonify, render_template, request
from sqlalchemy import select

from auth import get_authenticated_user, login_user, register_user
from database import engine, favorites, init_db, users, places
from sample_data import sample_places

app = Flask(__name__)
app.config["SECRET_KEY"] = os.getenv("SECRET_KEY", "dev-secret-key")

token_store: dict[str, int] = {}


def find_place_by_id(place_id: str) -> dict[str, Any] | None:
    return next((place for place in sample_places if str(place["id"]) == str(place_id)), None)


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


@app.route("/profile-page")
def profile_page() -> str:
    return render_template("profile.html")


@app.route("/favorites")
def favorites_page() -> str:
    return render_template("favorites.html")


@app.route("/auth/login", methods=["POST"])
def login() -> tuple[Any, int]:
    payload = request.get_json(silent=True) or {}
    return login_user(payload, token_store)


@app.route("/auth/register", methods=["POST"])
def register() -> tuple[Any, int]:
    payload = request.get_json(silent=True) or {}
    return register_user(payload, token_store)


@app.route("/places/search")
def search_places() -> tuple[Any, int]:
    keyword = str(request.args.get("q", "")).strip().lower()
    place_type = str(request.args.get("type", "")).strip().lower()
    location = str(request.args.get("location", "")).strip().lower()
    rating = request.args.get("rating") or request.args.get("rate", "")

    # attempt to load places from the persistent `places` table; fall back to sample_places
    try:
        with engine.connect() as connection:
            rows = connection.execute(select(places)).fetchall()
            place_list = [dict(r._mapping) for r in rows]
    except Exception:
        place_list = sample_places

    def matches_filters(place: dict[str, Any], use_keyword: bool) -> bool:
        if use_keyword and keyword:
            if keyword not in str(place.get("name", "")).lower() and keyword not in str(place.get("description", "")).lower():
                return False
        if place_type and place_type != str(place.get("type", "")).lower():
            return False
        if location and location not in str(place.get("location", "")).lower():
            return False
        if rating:
            try:
                if float(place.get("rating", 0)) < float(rating):
                    return False
            except ValueError:
                return False
        return True

    matches = [place for place in place_list if matches_filters(place, True)]
    if matches:
        return jsonify(matches), 200

    # If user only provided a keyword (no other filters), return no matches
    has_other_filters = bool(place_type or location or rating)
    if keyword and not has_other_filters:
        return jsonify([]), 200

    # If keyword provided together with other filters, fall back to ignore the keyword
    fallback_matches = [place for place in place_list if matches_filters(place, False)]
    return jsonify(fallback_matches), 200


@app.route("/profile")
def profile() -> tuple[Any, int]:
    user = get_authenticated_user(token_store)
    if not user:
        return jsonify({"error": "Authentication required."}), 401

    return jsonify({
        "id": user["id"],
        "name": user["name"],
        "email": user["email"],
    }), 200


@app.route("/profile/favorites")
def list_favorites() -> tuple[Any, int]:
    user = get_authenticated_user(token_store)
    if not user:
        return jsonify({"error": "Authentication required."}), 401

    with engine.connect() as connection:
        rows = connection.execute(
            select(favorites).where(favorites.c.user_id == user["id"])
        ).fetchall()

    favorites_payload = [
        {
            "id": row["id"],
            "place_id": row["place_id"],
            "place_name": row["place_name"],
            "place_type": row["place_type"],
            "place_location": row["place_location"],
            "place_rating": row["place_rating"],
            "place_description": row["place_description"],
        }
        for row in [dict(item._mapping) for item in rows]
    ]
    return jsonify(favorites_payload), 200


@app.route("/profile/favorites/<place_id>", methods=["POST"])
def toggle_favorite(place_id: str) -> tuple[Any, int]:
    user = get_authenticated_user(token_store)
    if not user:
        return jsonify({"error": "Authentication required."}), 401

    place = find_place_by_id(place_id)
    if not place:
        return jsonify({"error": "Place not found."}), 404

    with engine.begin() as connection:
        existing = connection.execute(
            select(favorites).where(favorites.c.user_id == user["id"]).where(favorites.c.place_id == str(place_id))
        ).fetchone()
        if existing:
            connection.execute(
                favorites.delete().where(favorites.c.user_id == user["id"]).where(favorites.c.place_id == str(place_id))
            )
            action = "removed"
        else:
            connection.execute(
                favorites.insert().values(
                    user_id=user["id"],
                    place_id=str(place_id),
                    place_name=place["name"],
                    place_type=place["type"],
                    place_location=place["location"],
                    place_rating=place["rating"],
                    place_description=place["description"],
                )
            )
            action = "added"

    return jsonify({"action": action}), 200


if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0", port=5001)
