import re

from rest_framework import serializers

from .models import GitHubAccount

# GitHub logins: alphanumerics and single hyphens, up to 39 chars
LOGIN_RE = re.compile(r"^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$")


class LanguageSerializer(serializers.Serializer):
    name = serializers.CharField()
    repos = serializers.IntegerField()


class GitHubAccountSerializer(serializers.ModelSerializer):
    languages = LanguageSerializer(many=True, read_only=True)

    class Meta:
        model = GitHubAccount
        fields = [
            "login",
            "name",
            "html_url",
            "public_repos",
            "followers",
            "total_stars",
            "languages",
            "synced_at",
            "sync_error",
        ]
        read_only_fields = fields


class GitHubStatusSerializer(serializers.Serializer):
    account = GitHubAccountSerializer(allow_null=True)


class ConnectSerializer(serializers.Serializer):
    login = serializers.CharField(max_length=100)

    def validate_login(self, value):
        # Accept a profile URL or @login as well as the bare login
        value = value.strip().removeprefix("@").rstrip("/")
        value = re.sub(r"^(https?://)?(www\.)?github\.com/", "", value, flags=re.I)
        if not LOGIN_RE.match(value):
            raise serializers.ValidationError("Введите логин GitHub или ссылку на профиль.")
        return value


class RepoSerializer(serializers.Serializer):
    name = serializers.CharField()
    description = serializers.CharField(allow_blank=True)
    html_url = serializers.URLField()
    homepage = serializers.CharField(allow_blank=True)
    language = serializers.CharField(allow_blank=True)
    topics = serializers.ListField(child=serializers.CharField())
    stars = serializers.IntegerField()
    pushed_at = serializers.DateTimeField(allow_null=True)
    imported = serializers.BooleanField()


class ImportSerializer(serializers.Serializer):
    names = serializers.ListField(child=serializers.CharField(max_length=100), min_length=1)


class ImportResultSerializer(serializers.Serializer):
    created = serializers.IntegerField()
    skipped = serializers.IntegerField()
