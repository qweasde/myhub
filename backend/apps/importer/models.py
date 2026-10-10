from django.db import models

from apps.profiles.models import Profile


class ResumeImport(models.Model):
    """One uploaded PDF resume: parsed in the background into a draft the user reviews."""

    class Status(models.TextChoices):
        PENDING = "pending", "В очереди"
        DONE = "done", "Готово"
        FAILED = "failed", "Ошибка"

    profile = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name="resume_imports")
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING)
    filename = models.CharField(max_length=255, blank=True)
    # The PDF itself, kept only until it is parsed
    source = models.BinaryField(null=True, blank=True, editable=False)
    draft = models.JSONField(null=True, blank=True)
    error = models.CharField(max_length=500, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    applied_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.filename} ({self.status})"
