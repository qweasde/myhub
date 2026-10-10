"""Starter layouts: a theme plus a set of blocks. Applying one rearranges the page only;
links, projects, resume and other data are never touched."""

from django.db import transaction

from .models import Block, Profile
from .serializers import clean_block_config

T = Block.Type

# key -> (theme, [(block type, config), ...]); the landing page examples use the same sets
TEMPLATES: dict[str, tuple[str, list[tuple[str, dict]]]] = {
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


@transaction.atomic
def apply_template(profile: Profile, key: str) -> None:
    theme, blocks = TEMPLATES[key]
    profile.theme = theme
    profile.save(update_fields=["theme", "updated_at"])
    # Text blocks hold the user's own writing, so they survive and go to the end
    profile.blocks.exclude(type=T.TEXT).delete()
    kept = list(profile.blocks.all())
    Block.objects.bulk_create(
        Block(profile=profile, type=t, config=clean_block_config(t, config), order=order)
        for order, (t, config) in enumerate(blocks, start=1)
    )
    for order, block in enumerate(kept, start=len(blocks) + 1):
        block.order = order
    Block.objects.bulk_update(kept, ["order"])
