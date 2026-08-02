# Project One

A simple Flask application with HTML, CSS, JavaScript, and PostgreSQL integration.

## Setup

1. Create and activate a virtual environment:
   - python3 -m venv venv
   - source venv/bin/activate
2. Install dependencies:
   - pip install -r requirements.txt
3. Start the app:
   - python app.py

## Notes

- Update the DATABASE_URL in app.py or your environment if PostgreSQL is running on a different host.
- The app currently creates the users table automatically on startup if the database is reachable.
