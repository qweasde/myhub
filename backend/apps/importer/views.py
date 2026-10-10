from django.conf import settings
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.parsers import MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle
from rest_framework.views import APIView

from apps.profiles.views import get_own_profile

from .applier import SECTIONS, apply_draft
from .models import ResumeImport
from .tasks import process_resume

MAX_PDF_SIZE = 10 * 1024 * 1024


class ResumeImportSerializer(serializers.ModelSerializer):
    class Meta:
        model = ResumeImport
        fields = ["id", "status", "filename", "draft", "error", "created_at", "applied_at"]
        read_only_fields = fields


class UploadSerializer(serializers.Serializer):
    file = serializers.FileField()

    def validate_file(self, file):
        if file.size > MAX_PDF_SIZE:
            raise serializers.ValidationError("Файл больше 10 МБ.")
        if file.read(5) != b"%PDF-":
            raise serializers.ValidationError("Нужен файл в формате PDF.")
        file.seek(0)
        return file


class ApplySerializer(serializers.Serializer):
    sections = serializers.ListField(child=serializers.ChoiceField(choices=SECTIONS), min_length=1)
    overwrite_profile = serializers.BooleanField(default=False)


class ApplyResultSerializer(serializers.Serializer):
    profile = serializers.IntegerField()
    experience = serializers.IntegerField()
    education = serializers.IntegerField()
    languages = serializers.IntegerField()
    skills = serializers.IntegerField()
    projects = serializers.IntegerField()
    links = serializers.IntegerField()


class NotConfigured(APIException):
    status_code = 503
    default_detail = "Импорт резюме не настроен на сервере."


class ResumeUploadThrottle(UserRateThrottle):
    scope = "resume_import"


class MyResumeImportView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser]
    throttle_classes = [ResumeUploadThrottle]

    @extend_schema(request=UploadSerializer, responses={202: ResumeImportSerializer})
    def post(self, request):
        if not settings.ANTHROPIC_API_KEY:
            raise NotConfigured()
        upload = UploadSerializer(data=request.data)
        upload.is_valid(raise_exception=True)
        file = upload.validated_data["file"]
        job = ResumeImport.objects.create(
            profile=get_own_profile(request), filename=file.name[:255], source=file.read()
        )
        transaction.on_commit(lambda: process_resume.delay(job.pk))
        return Response(ResumeImportSerializer(job).data, status=status.HTTP_202_ACCEPTED)


class MyResumeImportDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get_job(self, request, pk):
        return get_object_or_404(ResumeImport, pk=pk, profile__user=request.user)

    @extend_schema(responses=ResumeImportSerializer)
    def get(self, request, pk):
        return Response(ResumeImportSerializer(self.get_job(request, pk)).data)


class MyResumeImportApplyView(MyResumeImportDetailView):
    @extend_schema(request=ApplySerializer, responses=ApplyResultSerializer)
    def post(self, request, pk):
        job = self.get_job(request, pk)
        if job.status != ResumeImport.Status.DONE:
            raise ValidationError({"detail": "Резюме ещё не обработано."})
        payload = ApplySerializer(data=request.data)
        payload.is_valid(raise_exception=True)
        result = apply_draft(
            job.profile,
            job.draft,
            set(payload.validated_data["sections"]),
            overwrite_profile=payload.validated_data["overwrite_profile"],
        )
        job.applied_at = timezone.now()
        job.save(update_fields=["applied_at"])
        return Response(ApplyResultSerializer(result).data)
