from django.contrib import admin

from .models import GitHubAccount


@admin.register(GitHubAccount)
class GitHubAccountAdmin(admin.ModelAdmin):
    list_display = ["login", "profile", "public_repos", "total_stars", "synced_at"]
    search_fields = ["login", "profile__user__username"]
    readonly_fields = ["repos", "languages", "synced_at", "sync_error"]
