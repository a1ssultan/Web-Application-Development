"""Application settings. Everything configurable comes from environment variables."""

import os

DATABASE_URL = os.environ["DATABASE_URL"]

# Public path prefix added by Nginx ("/api"); needed only for correct links in Swagger UI
ROOT_PATH = os.getenv("ROOT_PATH", "")

# Must be "true" when the site is served over HTTPS
COOKIE_SECURE = os.getenv("COOKIE_SECURE", "false").lower() == "true"
SESSION_LIFETIME_HOURS = int(os.getenv("SESSION_LIFETIME_HOURS", "168"))

SESSION_COOKIE = "lockerhub_session"
CSRF_COOKIE = "lockerhub_csrf"

# Business rules
MAX_RENTAL_HOURS = 720
CANCELLATION_WINDOW_MINUTES = 15
