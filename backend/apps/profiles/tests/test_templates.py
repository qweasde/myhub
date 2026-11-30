from apps.profiles.serializers import ApplyTemplateSerializer
from apps.profiles.starter_templates import TEMPLATES


def test_template_choices_match_templates():
    assert set(ApplyTemplateSerializer().fields["template"].choices) == set(TEMPLATES)


def test_apply_template_sets_theme_and_blocks_keeps_data(api):
    api.post("/api/v1/me/links", {"title": "GitHub", "url": "https://github.com/x"}, format="json")
    api.post("/api/v1/me/blocks", {"type": "text", "config": {"body": "Моё"}}, format="json")

    response = api.post("/api/v1/me/template", {"template": "student"}, format="json")
    assert response.status_code == 200
    types = [b["type"] for b in response.json()]
    assert types == [t for t, _ in TEMPLATES["student"][1]] + ["text"]
    assert api.get("/api/v1/me/profile").json()["theme"] == "dark"
    assert len(api.get("/api/v1/me/links").json()) == 1


def test_template_keeps_blocks_with_data_it_has_no_place_for(api):
    # A specialist's page from the survey: prices, address, a hidden reviews block
    api.post("/api/v1/me/services", {"title": "Чистка", "price": 3500}, format="json")
    api.patch("/api/v1/me/profile", {"address": "Казань, Баумана, 10"}, format="json")
    blocks = {b["type"]: b for b in api.get("/api/v1/me/blocks").json()}
    api.patch(
        f"/api/v1/me/blocks/{blocks['services']['id']}",
        {"config": {"title": "Прайс"}},
        format="json",
    )

    blocks = api.post("/api/v1/me/template", {"template": "developer"}, format="json").json()
    types = [b["type"] for b in blocks]
    # Services and location have data: kept, before "contact"; reviews (none yet) is dropped
    assert types == [
        "profile",
        "links",
        "skills",
        "projects",
        "github",
        "experience",
        "services",
        "location",
        "contact",
    ]
    services = next(b for b in blocks if b["type"] == "services")
    assert services["config"]["title"] == "Прайс"


def test_specialist_template_has_a_place_for_everything(api):
    api.post("/api/v1/me/services", {"title": "Чистка", "price": 3500}, format="json")
    blocks = api.post("/api/v1/me/template", {"template": "specialist"}, format="json").json()
    assert [b["type"] for b in blocks] == [t for t, _ in TEMPLATES["specialist"][1]]


def test_unknown_template_rejected(api):
    assert api.post("/api/v1/me/template", {"template": "x"}, format="json").status_code == 400
