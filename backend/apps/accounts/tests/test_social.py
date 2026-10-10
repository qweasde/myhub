import pytest

from apps.accounts.adapter import username_from_login


@pytest.mark.django_db
def test_username_from_github_login(user):
    assert username_from_login("Jane-Doe") == "jane_doe"
    assert username_from_login("ab") == "ab_gh"
    # "islam" belongs to the fixture user, so a suffix is added
    taken = username_from_login("Islam")
    assert taken.startswith("islam_")
