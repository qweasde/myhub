import pytest

from apps.accounts.adapter import username_from_login


@pytest.mark.django_db
def test_username_from_github_login(user):
    assert username_from_login("Jane-Doe") == "jane_doe"
    assert username_from_login("ab") == "ab_gh"
    # "islam" belongs to the fixture user, so a suffix is added
    taken = username_from_login("Islam")
    assert taken.startswith("islam_")


def test_github_callback_without_oauth_app_redirects(client, settings):
    settings.GITHUB_CLIENT_ID = ""
    response = client.get("/accounts/github/login/callback?code=x&state=y")
    assert response.status_code == 302
    assert response["Location"] == f"{settings.FRONTEND_URL}/auth/callback?error=not_configured"
