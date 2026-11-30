from allauth.account.models import EmailAddress
from rest_framework import serializers

from apps.profiles.models import Profile

from .models import User


class MeSerializer(serializers.ModelSerializer):
    email_verified = serializers.SerializerMethodField()
    # The sign-up survey has built the page; /start then sends the user to the dashboard
    onboarded = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "username", "email", "email_verified", "date_joined", "onboarded"]
        read_only_fields = fields

    def get_email_verified(self, user) -> bool:
        return EmailAddress.objects.filter(user=user, email=user.email, verified=True).exists()

    def get_onboarded(self, user) -> bool:
        # A query, not user.profile: the cached profile may predate the survey in this request
        return Profile.objects.filter(user=user, onboarded_at__isnull=False).exists()


class UsernameCheckSerializer(serializers.Serializer):
    username = serializers.CharField()
    available = serializers.BooleanField()
    reason = serializers.CharField(allow_blank=True)
