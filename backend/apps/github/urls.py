from django.urls import path

from . import views

urlpatterns = [
    path("me/github", views.MyGitHubView.as_view(), name="my-github"),
    path("me/github/sync", views.MyGitHubSyncView.as_view(), name="my-github-sync"),
    path("me/github/repos", views.MyGitHubReposView.as_view(), name="my-github-repos"),
    path("me/github/import", views.MyGitHubImportView.as_view(), name="my-github-import"),
]
