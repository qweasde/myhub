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


def test_unknown_template_rejected(api):
    assert api.post("/api/v1/me/template", {"template": "x"}, format="json").status_code == 400
