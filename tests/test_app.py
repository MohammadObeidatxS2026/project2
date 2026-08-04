import importlib
import os
import unittest
from unittest.mock import patch

os.environ.setdefault("DATABASE_URL", "sqlite:///:memory:")

import app as app_module


class TravellyAppTests(unittest.TestCase):
    def setUp(self):
        self.app = app_module.app
        self.app.config.update(TESTING=True)
        self.client = self.app.test_client()

    def test_default_database_url_is_postgres(self):
        original_database_url = os.environ.get("DATABASE_URL")
        os.environ.pop("DATABASE_URL", None)
        try:
            database_module = importlib.reload(importlib.import_module("database"))
            self.assertTrue(database_module.DB_URL.startswith("postgresql"))
        finally:
            if original_database_url is None:
                os.environ.pop("DATABASE_URL", None)
            else:
                os.environ["DATABASE_URL"] = original_database_url
            importlib.reload(importlib.import_module("database"))

    def test_places_search_filters_results(self):
        response = self.client.get("/places/search?q=food&type=restaurant&location=Amman&rating=4")
        self.assertEqual(response.status_code, 200)
        payload = response.get_json()
        self.assertIsInstance(payload, list)
        self.assertTrue(payload)
        self.assertEqual(payload[0]["type"], "restaurant")

    def test_register_returns_json_error_when_db_fails(self):
        with patch("auth.engine.connect", side_effect=Exception("db down")):
            response = self.client.post(
                "/auth/register",
                json={"name": "Test User", "email": "test@example.com", "password": "secret123"},
            )

        self.assertEqual(response.status_code, 503)
        self.assertIn("error", response.get_json())

    def test_register_rejects_name_with_digits(self):
        response = self.client.post(
            "/auth/register",
            json={"name": "Test123", "email": "test@example.com", "password": "secret123"},
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.get_json()["error"], "Name must contain only letters and spaces.")

    def test_register_rejects_short_password(self):
        response = self.client.post(
            "/auth/register",
            json={"name": "Test User", "email": "test@example.com", "password": "Short1!"},
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("Password must be", response.get_json()["error"])

    def test_register_rejects_password_without_symbol(self):
        response = self.client.post(
            "/auth/register",
            json={"name": "Test User", "email": "test@example.com", "password": "Password1234"},
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("Password must", response.get_json()["error"])

    def test_register_accepts_valid_email_tld(self):
        response = self.client.post(
            "/auth/register",
            json={"name": "Test User", "email": "test@example.net", "password": "secret123"},
        )
        self.assertEqual(response.status_code, 201)

    def test_register_rejects_invalid_email_tld(self):
        response = self.client.post(
            "/auth/register",
            json={"name": "Test User", "email": "test@example.n3t", "password": "secret123"},
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.get_json()["error"], "Email address is invalid. The domain suffix must contain only letters.")

    def test_profile_and_favorites_flow(self):
        register_response = self.client.post(
            "/auth/register",
            json={"name": "Test User", "email": "test@example.com", "password": "secret123"},
        )
        self.assertEqual(register_response.status_code, 201)
        token = register_response.get_json()["token"]

        profile_response = self.client.get(
            "/profile",
            headers={"Authorization": f"Bearer {token}"},
        )
        self.assertEqual(profile_response.status_code, 200)
        profile_payload = profile_response.get_json()
        self.assertEqual(profile_payload["email"], "test@example.com")

        favorite_response = self.client.post(
            "/profile/favorites/1",
            headers={"Authorization": f"Bearer {token}"},
        )
        self.assertEqual(favorite_response.status_code, 200)
        self.assertEqual(favorite_response.get_json()["action"], "added")

        favorites_response = self.client.get(
            "/profile/favorites",
            headers={"Authorization": f"Bearer {token}"},
        )
        self.assertEqual(favorites_response.status_code, 200)
        self.assertEqual(len(favorites_response.get_json()), 1)


if __name__ == "__main__":
    unittest.main()
