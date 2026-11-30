from django.urls import path
from rest_framework.routers import SimpleRouter

from . import views

router = SimpleRouter(trailing_slash=False)
router.register("me/links", views.MyLinksViewSet, basename="my-links")
router.register("me/projects", views.MyProjectsViewSet, basename="my-projects")
router.register("me/skills", views.MySkillsViewSet, basename="my-skills")
router.register("me/services", views.MyServicesViewSet, basename="my-services")
router.register("me/blocks", views.MyBlocksViewSet, basename="my-blocks")
router.register("me/experience", views.MyExperienceViewSet, basename="my-experience")
router.register("me/education", views.MyEducationViewSet, basename="my-education")
router.register("me/languages", views.MyLanguagesViewSet, basename="my-languages")
router.register("me/reviews", views.MyReviewsViewSet, basename="my-reviews")

urlpatterns = [
    path("me/profile", views.MyProfileView.as_view(), name="my-profile"),
    path("me/profile/avatar", views.MyAvatarView.as_view(), name="my-avatar"),
    path("me/template", views.MyTemplateView.as_view(), name="my-template"),
    path("me/onboarding", views.MyOnboardingView.as_view(), name="my-onboarding"),
    path("sitemap", views.SitemapView.as_view(), name="sitemap"),
    path("profiles/<str:username>", views.PublicProfileView.as_view(), name="public-profile"),
    path(
        "profiles/<str:username>/reviews",
        views.PublicReviewCreateView.as_view(),
        name="public-review-create",
    ),
    *router.urls,
]
