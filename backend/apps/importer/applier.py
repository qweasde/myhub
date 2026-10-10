"""Write a reviewed resume draft into the profile. Adds to what is there, never deletes."""

import re

from django.db import transaction
from django.db.models import Max

from apps.profiles import views as profile_views
from apps.profiles.models import Block, Profile
from apps.profiles.serializers import (
    EducationSerializer,
    ExperienceSerializer,
    LinkSerializer,
    ProfileSerializer,
    ProjectSerializer,
    SkillSerializer,
    SpokenLanguageSerializer,
    clean_block_config,
)

SECTIONS = [
    "profile",
    "about",
    "experience",
    "education",
    "languages",
    "skills",
    "projects",
    "links",
]
ABOUT_TITLE = "Обо мне"
PROFILE_FIELDS = ["display_name", "profession", "bio", "location", "website", "contact_email"]
MONTH = re.compile(r"^(\d{4})-(\d{2})$")


def _month_to_date(value: str) -> str | None:
    match = MONTH.match(value or "")
    return f"{match[1]}-{match[2]}-01" if match else None


class _Collection:
    """Adds items through the regular API serializer, respecting the per-profile limit."""

    def __init__(self, profile, related_name, serializer_class, viewset):
        self.profile = profile
        self.items = getattr(profile, related_name)
        self.serializer_class = serializer_class
        self.room = viewset.limit - self.items.count()
        self.order = (self.items.aggregate(m=Max("order"))["m"] or 0) + 1
        self.added = 0

    def add(self, data: dict) -> bool:
        if self.room <= 0:
            return False
        serializer = self.serializer_class(data=data, context={"profile": self.profile})
        if not serializer.is_valid():
            return False
        serializer.save(profile=self.profile, order=self.order)
        self.order += 1
        self.room -= 1
        self.added += 1
        return True


def _apply_profile(profile: Profile, data: dict, overwrite: bool) -> int:
    changed = 0
    for field in PROFILE_FIELDS:
        value = (data.get(field) or "").strip()
        if not value or (getattr(profile, field) and not overwrite):
            continue
        # One field at a time, so one bad value (say, an invalid URL) doesn't block the rest
        serializer = ProfileSerializer(profile, data={field: value}, partial=True)
        if serializer.is_valid():
            serializer.save()
            changed += 1
    return changed


@transaction.atomic
def apply_draft(profile: Profile, draft: dict, sections: set[str], overwrite_profile=False):
    result = dict.fromkeys(SECTIONS, 0)
    v = profile_views

    if "profile" in sections:
        result["profile"] = _apply_profile(profile, draft.get("profile") or {}, overwrite_profile)

    if "about" in sections and (body := (draft.get("about") or "").strip()):
        # The full "Обо мне" text becomes a text block on the page (the bio only has its start)
        blocks = profile.blocks
        exists = any(
            b.config.get("body", "").strip() == body for b in blocks.filter(type=Block.Type.TEXT)
        )
        if not exists and blocks.count() < profile_views.MyBlocksViewSet.limit:
            order = (blocks.aggregate(m=Max("order"))["m"] or 0) + 1
            config = clean_block_config(Block.Type.TEXT, {"title": ABOUT_TITLE, "body": body})
            Block.objects.create(profile=profile, type=Block.Type.TEXT, config=config, order=order)
            result["about"] = 1

    if "experience" in sections:
        jobs = _Collection(profile, "experience", ExperienceSerializer, v.MyExperienceViewSet)
        seen = {(e.position.lower(), e.company.lower()) for e in profile.experience.all()}
        for item in draft.get("experience") or []:
            key = (item.get("position", "").lower(), item.get("company", "").lower())
            if key in seen:
                continue
            payload = {
                **{k: item.get(k, "") for k in ("position", "company", "location", "description")},
                "start_date": _month_to_date(item.get("start")),
                "end_date": _month_to_date(item.get("end")),
            }
            if jobs.add(payload):
                seen.add(key)
        result["experience"] = jobs.added

    if "education" in sections:
        schools = _Collection(profile, "education", EducationSerializer, v.MyEducationViewSet)
        seen = {e.institution.lower() for e in profile.education.all()}
        for item in draft.get("education") or []:
            name = item.get("institution", "")
            if name.lower() in seen:
                continue
            payload = {
                **{k: item.get(k, "") for k in ("institution", "degree", "field")},
                "start_year": item.get("start_year") or None,
                "end_year": item.get("end_year") or None,
            }
            if schools.add(payload):
                seen.add(name.lower())
        result["education"] = schools.added

    if "languages" in sections:
        langs = _Collection(profile, "languages", SpokenLanguageSerializer, v.MyLanguagesViewSet)
        seen = {lang.name.lower() for lang in profile.languages.all()}
        for item in draft.get("languages") or []:
            if item.get("name", "").lower() not in seen and langs.add(item):
                seen.add(item["name"].lower())
        result["languages"] = langs.added

    if "skills" in sections:
        # SkillSerializer rejects duplicates itself (case-insensitive)
        skills = _Collection(profile, "skills", SkillSerializer, v.MySkillsViewSet)
        for name in draft.get("skills") or []:
            skills.add({"name": name[:40]})
        result["skills"] = skills.added

    if "projects" in sections:
        projects = _Collection(profile, "projects", ProjectSerializer, v.MyProjectsViewSet)
        seen = {p.title.lower() for p in profile.projects.all()}
        for item in draft.get("projects") or []:
            title = item.get("title", "")[:100]
            if title.lower() in seen:
                continue
            url = item.get("url", "")
            is_github = "github.com/" in url.lower()
            payload = {
                "title": title,
                "description": item.get("description", ""),
                "technologies": [t[:30] for t in item.get("technologies", [])][:15],
                "github_url": url if is_github else "",
                "demo_url": "" if is_github else url,
            }
            if projects.add(payload):
                seen.add(title.lower())
        result["projects"] = projects.added

    if "links" in sections:
        links = _Collection(profile, "links", LinkSerializer, v.MyLinksViewSet)
        seen = {link.url.lower().rstrip("/") for link in profile.links.all()}
        for item in draft.get("links") or []:
            url = item.get("url", "").strip()
            if url.lower().rstrip("/") in seen:
                continue
            if links.add({"title": (item.get("title") or url)[:80], "url": url}):
                seen.add(url.lower().rstrip("/"))
        result["links"] = links.added

    return result
