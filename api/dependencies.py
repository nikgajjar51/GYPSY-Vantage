"""Shared request dependencies, including the dashboard access gate."""

import hmac
import os

from fastapi import Depends, HTTPException
from fastapi.security import HTTPBasic, HTTPBasicCredentials


_basic_auth = HTTPBasic()


def require_dashboard_auth(
    credentials: HTTPBasicCredentials = Depends(_basic_auth),
) -> None:
    """Allow access only when the configured single-user password matches."""
    expected_user = os.getenv("DASHBOARD_USERNAME", "vantage")
    expected_password = os.getenv("DASHBOARD_PASSWORD", "")

    # Fail closed until an operator has configured a password for this public URL.
    if not expected_password:
        raise HTTPException(
            status_code=503,
            detail="Dashboard password is not configured.",
        )

    valid_user = hmac.compare_digest(credentials.username, expected_user)
    valid_password = hmac.compare_digest(credentials.password, expected_password)
    if not (valid_user and valid_password):
        raise HTTPException(
            status_code=401,
            detail="Sign-in required.",
            headers={"WWW-Authenticate": "Basic"},
        )
