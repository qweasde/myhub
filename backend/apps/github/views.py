from datetime import timedelta

from django.db import transaction
from django.db.models import Max
from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.profiles.models import Project
from apps.profiles.views import MyProjectsViewSet, get_own_profile

from .models import GitHubAccount
from .serializers import (
    ConnectSerializer,
    GitHubStatusSerializer,
    ImportResultSerializer,
    ImportSerializer,
    RepoSerializer,
)
from .services import GitHubError, sync

RESYNC_COOLDOWN = timedelta(minutes=1)


def status_response(account):
    return Response(GitHubStatusSerializer({"account": account}).data)


def own_account(request) -> GitHubAccount | None:
    return GitHubAccount.objects.filter(profile=get_own_profile(request)).first()


class MyGitHubView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses=GitHubStatusSerializer)
    def get(self, request):
        return status_response(own_account(request))

    @extend_schema(request=ConnectSerializer, responses=GitHubStatusSerializer)
    def put(self, request):
        payload = ConnectSerializer(data=request.data)
        payload.is_valid(raise_exception=True)
        profile = get_own_profile(request)
        account = GitHubAccount.objects.filter(profile=profile).first()
        account = account or GitHubAccount(profile=profile)
        account.login = payload.validated_data["login"]
        # Check against GitHub first, so a typo never gets stored
        try:
            with transaction.atomic():
                account.save()
                sync(account)
        except GitHubError as exc:
            raise ValidationError({"login": str(exc)}) from exc
        return status_response(account)

    @extend_schema(responses={204: None})
    def delete(self, request):
        GitHubAccount.objects.filter(profile=get_own_profile(request)).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class MyGitHubSyncView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(request=None, responses=GitHubStatusSerializer)
    def post(self, request):
        account = own_account(request)
        if not account:
            raise ValidationError({"detail": "GitHub не подключён."})
        if account.synced_at and timezone.now() - account.synced_at < RESYNC_COOLDOWN:
            return status_response(account)
        try:
            sync(account)
        except GitHubError as exc:
            raise ValidationError({"detail": str(exc)}) from exc
        return status_response(account)


def imported_urls(profile) -> set[str]:
    return {url.lower() for url in profile.projects.values_list("github_url", flat=True) if url}


class MyGitHubReposView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses=RepoSerializer(many=True))
    def get(self, request):
        profile = get_own_profile(request)
        account = GitHubAccount.objects.filter(profile=profile).first()
        if not account:
            return Response([])
        done = imported_urls(profile)
        repos = [{**r, "imported": r["html_url"].lower() in done} for r in account.repos]
        return Response(RepoSerializer(repos, many=True).data)


def repo_to_project(repo: dict, **fields) -> Project:
    language = repo["language"]
    technologies = [language] if language else []
    technologies += [t for t in repo["topics"] if t.lower() != language.lower()]
    homepage = repo["homepage"]
    return Project(
        title=repo["name"][:100],
        description=repo["description"],
        github_url=repo["html_url"],
        demo_url=homepage[:500] if homepage.startswith(("http://", "https://")) else "",
        technologies=technologies[:15],
        **fields,
    )


class MyGitHubImportView(APIView):
    """Turn selected repositories into projects. Already imported ones are skipped."""

    permission_classes = [IsAuthenticated]

    @extend_schema(request=ImportSerializer, responses=ImportResultSerializer)
    def post(self, request):
        payload = ImportSerializer(data=request.data)
        payload.is_valid(raise_exception=True)
        profile = get_own_profile(request)
        account = GitHubAccount.objects.filter(profile=profile).first()
        if not account:
            raise ValidationError({"detail": "GitHub не подключён."})

        wanted = set(payload.validated_data["names"])
        done = imported_urls(profile)
        repos = [
            r for r in account.repos if r["name"] in wanted and r["html_url"].lower() not in done
        ]
        room = MyProjectsViewSet.limit - profile.projects.count()
        if len(repos) > room:
            raise ValidationError(
                {"detail": f"Можно добавить ещё {max(room, 0)} проектов, выбрано {len(repos)}."}
            )

        order = (profile.projects.aggregate(m=Max("order"))["m"] or 0) + 1
        Project.objects.bulk_create(
            repo_to_project(repo, profile=profile, order=order + i) for i, repo in enumerate(repos)
        )
        result = {"created": len(repos), "skipped": len(wanted) - len(repos)}
        return Response(ImportResultSerializer(result).data)
