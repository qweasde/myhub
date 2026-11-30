"""Answers of the sign-up survey -> a ready business card: profile, prices, blocks, theme."""

import logging

from django.db import transaction
from django.db.models import Max
from django.utils import timezone
from rest_framework import serializers

from .models import Block, Profile, Service
from .serializers import ProfileSerializer, ServiceSerializer, clean_block_config

T = Block.Type
S = Profile.Sphere

logger = logging.getLogger(__name__)

# Light flat themes for most work, brighter ones for creative work. "Portfolio" is not a
# default any more: its shadows and spacing make a business card feel heavy.
SPHERE_THEMES = {
    S.MEDICINE: Profile.Theme.MINIMAL,
    S.BEAUTY: Profile.Theme.MINIMAL,
    S.LAW: Profile.Theme.MINIMAL,
    S.EDUCATION: Profile.Theme.MINIMAL,
    S.PSYCHOLOGY: Profile.Theme.MINIMAL,
    S.SPORT: Profile.Theme.DARK,
    S.HOME: Profile.Theme.MINIMAL,
    S.CREATIVE: Profile.Theme.CREATIVE,
    S.IT: Profile.Theme.DEVELOPER,
    S.OTHER: Profile.Theme.MINIMAL,
}

# Spheres where showing work matters as much as the price list
PORTFOLIO_SPHERES = {S.CREATIVE, S.IT, S.HOME, S.BEAUTY}


def layout(sphere: str, goal: str) -> list[tuple[str, dict]]:
    if goal == Profile.Goal.JOB:
        blocks = [T.PROFILE, T.LINKS, T.EXPERIENCE, T.EDUCATION, T.SKILLS, T.PROJECTS]
        if sphere == S.IT:
            blocks.append(T.GITHUB)
        return [(b, {}) for b in [*blocks, T.LANGUAGES, T.CONTACT]]
    blocks = [T.PROFILE, T.SERVICES]
    if sphere in PORTFOLIO_SPHERES:
        blocks.append(T.PROJECTS)
    return [(b, {}) for b in [*blocks, T.REVIEWS, T.LOCATION, T.CONTACT, T.LINKS]]


PROFILE_FIELDS = [
    "sphere",
    "goal",
    "profession",
    "display_name",
    "location",
    "bio",
    "work_formats",
    "address",
    "address_note",
    "visit_area",
    "hours",
    "phone",
    "whatsapp",
    "telegram",
    "booking_url",
    "contact_email",
    "primary_action",
    "theme",
]


class OnboardingSerializer(serializers.Serializer):
    """Profile fields are validated by ProfileSerializer, services by ServiceSerializer."""

    profile = serializers.DictField()
    services = serializers.ListField(child=serializers.DictField(), max_length=50, default=list)


def validate_leniently(make_serializer, data: dict):
    """Validate, dropping the fields that fail. The survey is sent right after sign-up and the
    person can't be sent back to fix an answer, so one bad value must not cost all the others.
    Returns the valid serializer (or None if nothing usable is left) and the dropped fields."""
    data, dropped = dict(data), []
    while True:
        serializer = make_serializer(data)
        if serializer.is_valid():
            return serializer, dropped
        bad = [field for field in serializer.errors if field in data]
        if not bad:  # an error that dropping fields can't fix (e.g. a required one is missing)
            return None, dropped
        for field in bad:
            data.pop(field)
        dropped += bad


@transaction.atomic
def apply_onboarding(profile: Profile, data: dict) -> Profile:
    fields = {k: v for k, v in data["profile"].items() if k in PROFILE_FIELDS}
    profile_serializer, dropped = validate_leniently(
        lambda d: ProfileSerializer(profile, data=d, partial=True), fields
    )
    profile = profile_serializer.save()  # partial: an empty set of fields is always valid
    fields = profile_serializer.validated_data
    if dropped:
        logger.warning("Survey of @%s: dropped profile fields %s", profile.user.username, dropped)

    # Price list: added to what is there, same titles skipped
    existing = {t.lower() for t in profile.services.values_list("title", flat=True)}
    order = (profile.services.aggregate(m=Max("order"))["m"] or 0) + 1
    for item in data["services"]:
        service, dropped = validate_leniently(lambda d: ServiceSerializer(data=d), item)
        if dropped:
            logger.warning(
                "Survey of @%s: service %r, dropped %s",
                profile.user.username,
                item.get("title"),
                dropped,
            )
        if service is None:
            continue
        title = service.validated_data["title"]
        if title.lower() in existing or profile.services.count() >= 100:
            continue
        Service.objects.create(profile=profile, order=order, **service.validated_data)
        existing.add(title.lower())
        order += 1

    # Page layout for the sphere and goal, and a theme to match unless one was picked;
    # text blocks keep the user's writing
    if "theme" not in fields:
        profile.theme = SPHERE_THEMES.get(profile.sphere, Profile.Theme.MINIMAL)
    profile.onboarded_at = timezone.now()
    profile.save(update_fields=["theme", "onboarded_at", "updated_at"])
    profile.blocks.exclude(type=T.TEXT).delete()
    kept = list(profile.blocks.all())
    blocks = layout(profile.sphere, profile.goal)
    Block.objects.bulk_create(
        Block(profile=profile, type=t, config=clean_block_config(t, config), order=i)
        for i, (t, config) in enumerate(blocks, start=1)
    )
    for i, block in enumerate(kept, start=len(blocks) + 1):
        block.order = i
    Block.objects.bulk_update(kept, ["order"])
    return profile
