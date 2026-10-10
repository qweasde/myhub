from django.apps import AppConfig


class GithubConfig(AppConfig):
    name = "apps.github"
    label = "github_profile"
    verbose_name = "GitHub"

    def ready(self):
        from . import signals  # noqa: F401
