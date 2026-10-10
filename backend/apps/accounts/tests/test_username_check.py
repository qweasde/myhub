import pytest

URL = "/api/v1/username-check"


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("username", "available"),
    [
        ("free_name", True),
        ("Free_Name", True),
        ("islam", False),
        ("ISLAM", False),
        ("dashboard", False),
        ("ab", False),
        ("bad-name", False),
        ("имя", False),
    ],
)
def test_username_check(anon, user, username, available):
    response = anon.get(URL, {"username": username})
    assert response.status_code == 200
    assert response.json()["available"] is available
    if not available:
        assert response.json()["reason"]
