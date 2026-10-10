from django.urls import path

from . import views

urlpatterns = [
    path("me/import/resume", views.MyResumeImportView.as_view(), name="my-resume-import"),
    path(
        "me/import/resume/<int:pk>",
        views.MyResumeImportDetailView.as_view(),
        name="my-resume-import-detail",
    ),
    path(
        "me/import/resume/<int:pk>/apply",
        views.MyResumeImportApplyView.as_view(),
        name="my-resume-import-apply",
    ),
]
