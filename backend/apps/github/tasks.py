import logging

from celery import shared_task

from .models import GitHubAccount
from .services import GitHubError, sync

logger = logging.getLogger(__name__)


@shared_task
def sync_account(account_id: int):
    account = GitHubAccount.objects.filter(pk=account_id).first()
    if account:
        try:
            sync(account)
        except GitHubError as exc:
            logger.warning("GitHub sync failed for %s: %s", account.login, exc)


@shared_task
def sync_all():
    """Nightly refresh so stats on public pages stay current without user action."""
    for account_id in GitHubAccount.objects.values_list("pk", flat=True):
        sync_account.delay(account_id)
