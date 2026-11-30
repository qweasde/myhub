import pytest

PROFILE = "/api/v1/me/profile"
SERVICES = "/api/v1/me/services"


def test_new_profile_is_a_business_card(api):
    types = [b["type"] for b in api.get("/api/v1/me/blocks").json()]
    assert types[:5] == ["profile", "services", "reviews", "location", "contact"]


def test_services_crud_and_price_rules(api):
    fixed = api.post(SERVICES, {"title": "Чистка", "price": 4500}, format="json")
    assert fixed.status_code == 201
    assert fixed.json()["price_type"] == "fixed"

    no_price = api.post(SERVICES, {"title": "Лечение", "price_type": "from"}, format="json")
    assert no_price.status_code == 400
    assert "price" in no_price.json()

    deal = api.post(
        SERVICES,
        {"title": "Имплантация", "price": 90000, "price_type": "negotiable", "duration": 90},
        format="json",
    )
    assert deal.json()["price"] is None  # "по договорённости" drops the number

    titles = [s["title"] for s in api.get(SERVICES).json()]
    assert titles == ["Чистка", "Имплантация"]


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("8 (999) 123-45-67", "+79991234567"),
        ("+7 999 123 45 67", "+79991234567"),
        ("9991234567", "+79991234567"),
        ("+44 20 7946 0958", "+442079460958"),
        ("", ""),
    ],
)
def test_phone_is_normalized(api, raw, expected):
    response = api.patch(PROFILE, {"phone": raw}, format="json")
    assert response.status_code == 200, response.json()
    assert response.json()["phone"] == expected


def test_bad_phone_and_telegram(api):
    assert api.patch(PROFILE, {"phone": "12345"}, format="json").status_code == 400
    assert api.patch(PROFILE, {"telegram": "@ab"}, format="json").status_code == 400
    ok = api.patch(PROFILE, {"telegram": "https://t.me/ivanova_cosmo"}, format="json")
    assert ok.json()["telegram"] == "ivanova_cosmo"


def test_primary_action_needs_a_filled_channel(api):
    response = api.patch(PROFILE, {"primary_action": "whatsapp"}, format="json")
    assert response.status_code == 400
    response = api.patch(
        PROFILE, {"whatsapp": "+79991234567", "primary_action": "whatsapp"}, format="json"
    )
    assert response.status_code == 200


def test_hours_and_formats(api):
    week = [{"from": "10:00", "to": "20:00"}] * 5 + [None, None]
    response = api.patch(
        PROFILE,
        {"hours": week, "work_formats": ["office", "online", "office"], "address": "Тверская, 1"},
        format="json",
    )
    assert response.status_code == 200, response.json()
    assert response.json()["hours"][0] == {"from": "10:00", "to": "20:00"}
    assert response.json()["hours"][6] is None
    assert response.json()["work_formats"] == ["office", "online"]

    bad = api.patch(
        PROFILE, {"hours": [{"from": "20:00", "to": "10:00"}] + [None] * 6}, format="json"
    )
    assert bad.status_code == 400
    assert api.patch(PROFILE, {"hours": [None] * 3}, format="json").status_code == 400


def test_public_profile_has_services_and_contacts(api, anon):
    api.post(SERVICES, {"title": "Консультация", "price": 2000}, format="json")
    api.patch(PROFILE, {"phone": "89991234567", "status": "Принимаю запись"}, format="json")
    public = anon.get("/api/v1/profiles/islam").json()
    assert public["services"][0]["title"] == "Консультация"
    assert public["phone"] == "+79991234567"
    assert public["status"] == "Принимаю запись"
