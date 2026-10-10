from django.contrib import admin

from .models import ResumeImport


@admin.register(ResumeImport)
class ResumeImportAdmin(admin.ModelAdmin):
    list_display = ["filename", "profile", "status", "created_at", "applied_at"]
    list_filter = ["status"]
    readonly_fields = ["draft", "error", "created_at", "applied_at"]
