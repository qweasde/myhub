"""Read-only client for the public GitHub REST API (no OAuth token of the user is needed)."""

from collections import Counter

import requests
from django.conf import settings
from django.utils import timezone

from .models import GitHubAccount

API = "https://api.github.com"
TIMEOUT = 10
MAX_REPO_PAGES = 3  # 300 repositories is plenty for a profile page


class GitHubError(Exception):
    """Message is safe to show to the user."""


class GitHubNotFound(GitHubError):
    pass


def _get(path: str, **params):
    headers = {"Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28"}
    if settings.GITHUB_TOKEN:
        headers["Authorization"] = f"Bearer {settings.GITHUB_TOKEN}"
    try:
        response = requests.get(f"{API}{path}", headers=headers, params=params, timeout=TIMEOUT)
    except requests.RequestException as exc:
        raise GitHubError("GitHub не отвечает. Попробуйте позже.") from exc
    if response.status_code == 404:
        raise GitHubNotFound("Пользователь GitHub не найден.")
    if response.status_code in (403, 429):
        raise GitHubError("GitHub временно ограничил запросы. Попробуйте через час.")
    if not response.ok:
        raise GitHubError(f"GitHub вернул ошибку {response.status_code}.")
    return response.json()


def fetch_user(login: str) -> dict:
    return _get(f"/users/{login}")


def fetch_repos(login: str) -> list[dict]:
    repos = []
    for page in range(1, MAX_REPO_PAGES + 1):
        batch = _get(f"/users/{login}/repos", type="owner", sort="pushed", per_page=100, page=page)
        repos.extend(batch)
        if len(batch) < 100:
            break
    return repos


def repo_summary(repo: dict) -> dict:
    return {
        "name": repo["name"],
        "description": (repo.get("description") or "")[:2000],
        "html_url": repo["html_url"],
        "homepage": repo.get("homepage") or "",
        "language": repo.get("language") or "",
        "topics": repo.get("topics") or [],
        "stars": repo.get("stargazers_count", 0),
        "pushed_at": repo.get("pushed_at"),
    }


def sync(account: GitHubAccount) -> GitHubAccount:
    """Refresh stats and the repo cache. Errors are stored on the account and re-raised."""
    try:
        user = fetch_user(account.login)
        repos = [r for r in fetch_repos(account.login) if not r.get("fork")]
    except GitHubError as exc:
        account.sync_error = str(exc)[:255]
        account.save(update_fields=["sync_error"])
        raise

    languages = Counter(r["language"] for r in repos if r.get("language"))
    account.login = user["login"]  # canonical casing
    account.name = user.get("name") or ""
    account.html_url = user.get("html_url") or f"https://github.com/{user['login']}"
    account.public_repos = user.get("public_repos", 0)
    account.followers = user.get("followers", 0)
    account.total_stars = sum(r.get("stargazers_count", 0) for r in repos)
    account.languages = [{"name": n, "repos": c} for n, c in languages.most_common(8)]
    account.repos = [repo_summary(r) for r in repos]
    account.synced_at = timezone.now()
    account.sync_error = ""
    account.save()
    return account
