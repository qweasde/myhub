"""Starter layouts: a theme plus a set of blocks. Applying one rearranges the page only:
links, projects, resume and other data are never touched, and a block that shows data the
template has no place for stays on the page."""

from django.db import transaction

from .models import Block, Profile
from .serializers import clean_block_config

T = Block.Type

# key -> (theme, [(block type, config), ...]); the landing page examples use the same sets
TEMPLATES: dict[str, tuple[str, list[tuple[str, dict]]]] = {
    # A specialist working with clients: the price list first, then proof and how to book
    "specialist": (
        Profile.Theme.PORTFOLIO,
        [
            (T.PROFILE, {}),
            (T.SERVICES, {}),
            (T.PROJECTS, {"title": "Работы"}),
            (T.REVIEWS, {}),
            (T.LOCATION, {}),
            (T.CONTACT, {"title": "Записаться"}),
            (T.LINKS, {"layout": "icons"}),
        ],
    ),
    "developer": (
        Profile.Theme.DEVELOPER,
        [
            (T.PROFILE, {}),
            (T.LINKS, {"layout": "icons"}),
            (T.SKILLS, {"title": "Стек"}),
            (T.PROJECTS, {"title": "Проекты"}),
            (T.GITHUB, {}),
            (T.EXPERIENCE, {}),
            (T.CONTACT, {"title": "Связаться"}),
        ],
    ),
    "designer": (
        Profile.Theme.PORTFOLIO,
        [
            (T.PROFILE, {}),
            (T.PROJECTS, {"title": "Кейсы"}),
            (T.LINKS, {"layout": "list"}),
            (T.EXPERIENCE, {}),
            (T.CONTACT, {"title": "Обсудить проект"}),
        ],
    ),
    "creator": (
        Profile.Theme.CREATIVE,
        [
            (T.PROFILE, {}),
            (T.LINKS, {"layout": "list"}),
            (T.CONTACT, {"title": "Свободные даты"}),
        ],
    ),
    "student": (
        Profile.Theme.DARK,
        [
            (T.PROFILE, {}),
            (T.LINKS, {"layout": "icons"}),
            (T.EXPERIENCE, {"title": "Опыт"}),
            (T.EDUCATION, {}),
            (T.SKILLS, {}),
            (T.LANGUAGES, {}),
            (T.CONTACT, {}),
        ],
    ),
    "minimal": (
        Profile.Theme.MINIMAL,
        [
            (T.PROFILE, {}),
            (T.LINKS, {"layout": "list"}),
            (T.CONTACT, {"title": "Контакты"}),
        ],
    ),
}


def has_data(profile: Profile, block_type: str) -> bool:
    """Whether the block would show something the person filled in."""
    checks = {
        T.SERVICES: lambda: profile.services.exists(),
        T.LOCATION: lambda: bool(
            profile.address
            or profile.visit_area
            or profile.work_formats
            or any(profile.hours or [])
        ),
        # Pending ones count too: they show up once approved
        T.REVIEWS: lambda: profile.reviews.exists(),
        T.PROJECTS: lambda: profile.projects.exists(),
        T.SKILLS: lambda: profile.skills.exists(),
        T.EXPERIENCE: lambda: profile.experience.exists(),
        T.EDUCATION: lambda: profile.education.exists(),
        T.LANGUAGES: lambda: profile.languages.exists(),
        T.LINKS: lambda: profile.links.exists(),
        T.GITHUB: lambda: getattr(getattr(profile, "github", None), "synced_at", None) is not None,
        T.CONTACT: lambda: bool(
            profile.phone
            or profile.whatsapp
            or profile.telegram
            or profile.booking_url
            or profile.contact_email
        ),
    }
    check = checks.get(block_type)
    return bool(check and check())


@transaction.atomic
def apply_template(profile: Profile, key: str) -> None:
    theme, blocks = TEMPLATES[key]
    profile.theme = theme
    profile.save(update_fields=["theme", "updated_at"])
    template_types = {t for t, _ in blocks}
    existing = list(profile.blocks.exclude(type=T.TEXT))
    # A block with the person's data that the template has no place for stays as it was
    # (config, visibility): a price list must not vanish because a template is for developers
    kept_data = [b for b in existing if b.type not in template_types and has_data(profile, b.type)]
    profile.blocks.exclude(type=T.TEXT).exclude(pk__in=[b.pk for b in kept_data]).delete()
    # Text blocks hold the user's own writing, so they survive and go to the end
    texts = list(profile.blocks.filter(type=T.TEXT))

    created = Block.objects.bulk_create(
        Block(profile=profile, type=t, config=clean_block_config(t, config)) for t, config in blocks
    )
    # The kept data blocks go before the closing "contact" block, or to the end
    ordered = list(created)
    contact = next((i for i, b in enumerate(ordered) if b.type == T.CONTACT), len(ordered))
    ordered[contact:contact] = kept_data
    ordered += texts
    for order, block in enumerate(ordered, start=1):
        block.order = order
    Block.objects.bulk_update(ordered, ["order"])
