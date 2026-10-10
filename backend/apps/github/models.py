from django.db import models

from apps.profiles.models import Profile


class GitHubAccount(models.Model):
    """A public GitHub profile linked to a MyHub profile. Filled from the public REST API."""

    profile = models.OneToOneField(Profile, on_delete=models.CASCADE, related_name="github")
    login = models.CharField(max_length=39)
    name = models.CharField(max_length=255, blank=True)
    html_url = models.URLField(blank=True)
    public_repos = models.PositiveIntegerField(default=0)
    followers = models.PositiveIntegerField(default=0)
    total_stars = models.PositiveIntegerField(default=0)
    # [{"name": "Python", "repos": 12}, ...], most used first
    languages = models.JSONField(default=list, blank=True)
    # Cached owned, non-fork repositories for the import picker (see services.repo_summary)
    repos = models.JSONField(default=list, blank=True)
    synced_at = models.DateTimeField(null=True, blank=True)
    sync_error = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.login} (@{self.profile.user.username})"
