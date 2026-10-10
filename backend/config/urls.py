from allauth.socialaccount.providers.github import views as github_oauth
from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

from apps.accounts.views import MeView, UsernameCheckView
from apps.core.views import health

# API routes have no trailing slash: the Next.js proxy strips them.
api_urlpatterns = [
    path("health", health, name="health"),
    path("me", MeView.as_view(), name="me"),
    path("username-check", UsernameCheckView.as_view(), name="username-check"),
    path("schema", SpectacularAPIView.as_view(), name="schema"),
    path("docs", SpectacularSwaggerView.as_view(url_name="schema"), name="docs"),
]

urlpatterns = [
    path("admin/", admin.site.urls),
    path("_allauth/", include("allauth.headless.urls")),
    # OAuth callback of "Sign in with GitHub" (headless mode has no other provider URLs).
    # No trailing slash: the Next.js proxy strips it.
    path(
        "accounts/github/login/callback",
        github_oauth.oauth2_callback,
        name="github_callback",
    ),
    path("api/v1/", include(api_urlpatterns)),
    path("api/v1/", include("apps.profiles.urls")),
    path("api/v1/", include("apps.analytics.urls")),
    path("api/v1/", include("apps.github.urls")),
    path("api/v1/", include("apps.importer.urls")),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
