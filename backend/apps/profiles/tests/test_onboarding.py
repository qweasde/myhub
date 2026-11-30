URL = "/api/v1/me/onboarding"

COSMETOLOGIST = {
    "profile": {
        "sphere": "beauty",
        "goal": "clients",
        "profession": "Косметолог-эстетист",
        "display_name": "Мария Иванова",
        "location": "Казань",
        "work_formats": ["office"],
        "address": "Казань, ул. Баумана, 10",
        "whatsapp": "8 900 123 45 67",
        "primary_action": "whatsapp",
        "is_published": False,  # not a survey field: ignored
    },
    "services": [
        {"title": "Чистка лица", "price": 3500, "duration": 90},
        {"title": "Пилинг", "price": 2500, "price_type": "from"},
        {"title": "Консультация", "price_type": "negotiable"},
    ],
}


def types(api):
    return [b["type"] for b in api.get("/api/v1/me/blocks").json()]


def test_survey_builds_a_business_card(api):
    response = api.post(URL, COSMETOLOGIST, format="json")
    assert response.status_code == 200, response.json()
    profile = response.json()
    assert profile["sphere"] == "beauty"
    assert profile["profession"] == "Косметолог-эстетист"
    assert profile["whatsapp"] == "+79001234567"
    assert profile["theme"] == "portfolio"
    assert profile["is_published"] is True

    services = api.get("/api/v1/me/services").json()
    assert [s["title"] for s in services] == ["Чистка лица", "Пилинг", "Консультация"]
    # Beauty shows works next to the price list
    assert types(api) == [
        "profile",
        "services",
        "projects",
        "reviews",
        "location",
        "contact",
        "links",
    ]


def test_picked_theme_wins_over_the_sphere_one(api):
    survey = {**COSMETOLOGIST, "profile": {**COSMETOLOGIST["profile"], "theme": "dark"}}
    assert api.post(URL, survey, format="json").json()["theme"] == "dark"


def test_unknown_theme_falls_back_to_the_sphere_one(api):
    survey = {**COSMETOLOGIST, "profile": {**COSMETOLOGIST["profile"], "theme": "neon"}}
    assert api.post(URL, survey, format="json").json()["theme"] == "portfolio"


def test_the_survey_runs_once(api):
    assert api.get("/api/v1/me").json()["onboarded"] is False
    assert api.post(URL, COSMETOLOGIST, format="json").status_code == 200
    assert api.get("/api/v1/me").json()["onboarded"] is True

    # A second run would wipe what was set up in the dashboard since
    api.patch("/api/v1/me/profile", {"bio": "Написано в кабинете"}, format="json")
    again = {**COSMETOLOGIST, "profile": {**COSMETOLOGIST["profile"], "sphere": "law", "bio": ""}}
    assert api.post(URL, again, format="json").status_code == 409
    profile = api.get("/api/v1/me/profile").json()
    assert (profile["sphere"], profile["bio"]) == ("beauty", "Написано в кабинете")
    assert len(api.get("/api/v1/me/services").json()) == 3


def test_job_search_gets_a_resume_layout(api):
    data = {"profile": {"sphere": "it", "goal": "job", "profession": "Python-разработчик"}}
    assert api.post(URL, data, format="json").status_code == 200
    assert types(api) == [
        "profile",
        "links",
        "experience",
        "education",
        "skills",
        "projects",
        "github",
        "languages",
        "contact",
    ]
    assert api.get("/api/v1/me/profile").json()["theme"] == "developer"


def test_a_bad_answer_costs_only_itself(api):
    # The survey comes right after sign-up: one wrong value must not lose the other answers
    survey = {
        "profile": {
            **COSMETOLOGIST["profile"],
            "booking_url": "yclients/abc",
            "hours": [{"from": "20:00", "to": "10:00"}],
        },
        "services": [
            {"title": "Чистка лица", "price": 3500, "duration": 2000},  # more than a day
            {"title": "Пилинг", "price_type": "from"},  # no price: can't be saved
            {"title": "Массаж", "price": 99_999_999_999},
        ],
    }
    response = api.post(URL, survey, format="json")
    assert response.status_code == 200, response.json()
    profile = response.json()
    assert profile["sphere"] == "beauty"
    assert profile["whatsapp"] == "+79001234567"
    assert profile["booking_url"] == ""
    assert profile["hours"] == []

    services = api.get("/api/v1/me/services").json()
    # The duration is dropped, the service is kept; the unpriced ones are skipped
    assert [(s["title"], s["price"], s["duration"]) for s in services] == [
        ("Чистка лица", 3500, None)
    ]


def test_working_hours_are_saved(api):
    hours = [{"from": "10:00", "to": "19:00"}] * 5 + [None, None]
    survey = {**COSMETOLOGIST, "profile": {**COSMETOLOGIST["profile"], "hours": hours}}
    assert api.post(URL, survey, format="json").json()["hours"] == hours


def test_section_overrides_are_validated(api):
    ok = api.patch("/api/v1/me/profile", {"section_overrides": {"github": True}}, format="json")
    assert ok.status_code == 200
    bad = api.patch("/api/v1/me/profile", {"section_overrides": {"github": "yes"}}, format="json")
    assert bad.status_code == 400


def test_public_profile_hides_internal_settings(api, anon):
    api.post(URL, COSMETOLOGIST, format="json")
    public = anon.get("/api/v1/profiles/islam").json()
    assert public["sphere"] == "beauty"
    assert "section_overrides" not in public
    assert "goal" not in public
