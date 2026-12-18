"""Create an administrator account.

Interactive:      python -m scripts.create_admin
Non-interactive:  set ADMIN_EMAIL, ADMIN_FULL_NAME and ADMIN_PASSWORD environment variables
"""

import os
import sys
from getpass import getpass

from pydantic import ValidationError

from app import crud
from app.database import SessionLocal
from app.schemas import SignupRequest


def read_credentials() -> dict[str, str]:
    email = os.getenv("ADMIN_EMAIL") or input("Email: ")
    full_name = os.getenv("ADMIN_FULL_NAME") or input("Full name: ")
    password = os.getenv("ADMIN_PASSWORD")
    if not password:
        password = getpass("Password (at least 8 characters): ")
        if getpass("Repeat password: ") != password:
            sys.exit("Error: passwords do not match")
    return {"email": email, "full_name": full_name, "password": password}


def main() -> None:
    try:
        data = SignupRequest(**read_credentials())  # same validation rules as public signup
    except ValidationError as exc:
        # Print only field names and messages, never the entered values
        sys.exit("Error: " + "; ".join(f"{e['loc'][0]}: {e['msg']}" for e in exc.errors()))

    with SessionLocal() as db:
        if crud.get_user_by_email(db, data.email):
            sys.exit("Error: an account with this email already exists")
        user = crud.create_user(db, data.email, data.password, data.full_name, role="ADMIN")
        print(f"Administrator {user.email} created")


if __name__ == "__main__":
    main()
