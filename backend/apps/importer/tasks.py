import logging
from datetime import timedelta

from celery import shared_task
from django.utils import timezone

from .models import ResumeImport
from .parser import ParseError, parse_resume

logger = logging.getLogger(__name__)


@shared_task
def process_resume(import_id: int):
    job = ResumeImport.objects.filter(pk=import_id, status=ResumeImport.Status.PENDING).first()
    if not job:
        return
    try:
        job.draft = parse_resume(bytes(job.source))
        job.status = ResumeImport.Status.DONE
    except ParseError as exc:
        job.status, job.error = ResumeImport.Status.FAILED, str(exc)
    except Exception:
        logger.exception("Resume import %s crashed", import_id)
        job.status = ResumeImport.Status.FAILED
        job.error = "Что-то пошло не так. Попробуйте ещё раз."
    job.source = None  # the PDF is not needed after parsing
    job.save(update_fields=["draft", "status", "error", "source"])


@shared_task
def purge_old_imports():
    ResumeImport.objects.filter(created_at__lt=timezone.now() - timedelta(days=7)).delete()
