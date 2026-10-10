from allauth.account.signals import user_signed_up
from allauth.socialaccount.signals import social_account_added
from django.db import transaction
from django.dispatch import receiver

from apps.profiles.models import Profile

from .models import GitHubAccount


def link_github(user, sociallogin):
    """Signing in with GitHub also connects the GitHub block, unless one is connected already."""
    if not sociallogin or sociallogin.account.provider != "github":
        return
    login = sociallogin.account.extra_data.get("login")
    if not login:
        return
    profile, _ = Profile.objects.get_or_create(user=user)
    account, created = GitHubAccount.objects.get_or_create(
        profile=profile, defaults={"login": login}
    )
    if created:
        from .tasks import sync_account

        transaction.on_commit(lambda: sync_account.delay(account.pk))


@receiver(user_signed_up)
def on_signup(request, user, sociallogin=None, **kwargs):
    link_github(user, sociallogin)


@receiver(social_account_added)
def on_account_added(request, sociallogin, **kwargs):
    link_github(sociallogin.user, sociallogin)
