import re
import secrets

from allauth.account.adapter import DefaultAccountAdapter
from allauth.account.utils import user_username
from allauth.socialaccount.adapter import DefaultSocialAccountAdapter
from django.core.exceptions import ValidationError

from .models import RESERVED_USERNAMES, User, username_validator


class AccountAdapter(DefaultAccountAdapter):
    def clean_username(self, username, shallow=False):
        username = username.lower()
        username_validator(username)
        if username in RESERVED_USERNAMES:
            raise ValidationError("Этот username зарезервирован.")
        return super().clean_username(username, shallow=shallow)


def username_from_login(login: str) -> str:
    """GitHub login -> a free MyHub username: `Jane-Doe` becomes `jane_doe` (or `jane_doe_4821`)."""
    base = re.sub(r"[^a-z0-9_]", "_", login.lower())[:26].strip("_") or "user"
    if len(base) < 3:
        base = f"{base}_gh"
    candidate = base
    while candidate in RESERVED_USERNAMES or User.objects.filter(username=candidate).exists():
        candidate = f"{base}_{secrets.randbelow(9000) + 1000}"
    return candidate


class SocialAccountAdapter(DefaultSocialAccountAdapter):
    def populate_user(self, request, sociallogin, data):
        user = super().populate_user(request, sociallogin, data)
        login = sociallogin.account.extra_data.get("login") or user_username(user) or ""
        user_username(user, username_from_login(login))
        return user
