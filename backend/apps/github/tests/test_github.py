from unittest import mock

import pytest

from apps.github import services
from apps.github.models import GitHubAccount

USER = {
    "login": "Jane-Doe",
    "name": "Jane",
    "html_url": "https://github.com/Jane-Doe",
    "public_repos": 3,
    "followers": 7,
}
REPOS = [
    {
        "name": "api",
        "description": "REST API",
        "html_url": "https://github.com/Jane-Doe/api",
        "homepage": "https://api.example.com",
        "language": "Python",
        "topics": ["django"],
        "stargazers_count": 5,
        "fork": False,
        "pushed_at": "2026-09-01T00:00:00Z",
    },
    {
        "name": "site",
        "description": None,
        "html_url": "https://github.com/Jane-Doe/site",
        "homepage": "",
        "language": "TypeScript",
        "topics": [],
        "stargazers_count": 2,
        "fork": False,
        "pushed_at": "2026-08-01T00:00:00Z",
    },
    {
        "name": "forked",
        "html_url": "https://github.com/Jane-Doe/forked",
        "language": "Go",
        "stargazers_count": 100,
        "fork": True,
    },
]


@pytest.fixture
def fake_github():
    def get(path, **params):
        if path.endswith("/repos"):
            return REPOS
        if "nobody" in path:
            raise services.GitHubNotFound("Пользователь GitHub не найден.")
        return USER

    with mock.patch.object(services, "_get", side_effect=get) as patched:
        yield patched


def connect(api, login="Jane-Doe"):
    return api.put("/api/v1/me/github", {"login": login}, format="json")


def test_connect_syncs_stats_and_skips_forks(api, fake_github):
    response = connect(api, "https://github.com/Jane-Doe/")
    assert response.status_code == 200, response.json()
    account = response.json()["account"]
    assert account["login"] == "Jane-Doe"
    assert account["total_stars"] == 7
    assert [lang["name"] for lang in account["languages"]] == ["Python", "TypeScript"]


def test_connect_unknown_user_is_not_saved(api, fake_github):
    response = connect(api, "nobody")
    assert response.status_code == 400
    assert "login" in response.json()
    assert not GitHubAccount.objects.exists()


def test_import_repos_into_projects_once(api, fake_github):
    connect(api)
    response = api.post("/api/v1/me/github/import", {"names": ["api"]}, format="json")
    assert response.json() == {"created": 1, "skipped": 0}

    project = api.get("/api/v1/me/projects").json()[0]
    assert project["github_url"] == "https://github.com/Jane-Doe/api"
    assert project["demo_url"] == "https://api.example.com"
    assert project["technologies"] == ["Python", "django"]

    again = api.post("/api/v1/me/github/import", {"names": ["api", "site"]}, format="json")
    assert again.json() == {"created": 1, "skipped": 1}
    assert all(r["imported"] for r in api.get("/api/v1/me/github/repos").json())


def test_public_profile_shows_github_stats(api, anon, fake_github):
    connect(api)
    github = anon.get("/api/v1/profiles/islam").json()["github"]
    assert github["login"] == "Jane-Doe"
    assert github["public_repos"] == 3


def test_disconnect(api, fake_github):
    connect(api)
    assert api.delete("/api/v1/me/github").status_code == 204
    assert api.get("/api/v1/me/github").json() == {"account": None}


def test_github_block_is_allowed(api):
    assert api.post("/api/v1/me/blocks", {"type": "github"}, format="json").status_code == 201
