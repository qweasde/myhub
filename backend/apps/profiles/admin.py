from django.contrib import admin

from .models import (
    Block,
    Education,
    Experience,
    Link,
    Profile,
    Project,
    Review,
    Skill,
    SpokenLanguage,
)


class LinkInline(admin.TabularInline):
    model = Link
    extra = 0


class ProjectInline(admin.StackedInline):
    model = Project
    extra = 0


class SkillInline(admin.TabularInline):
    model = Skill
    extra = 0


class BlockInline(admin.TabularInline):
    model = Block
    extra = 0


class ExperienceInline(admin.StackedInline):
    model = Experience
    extra = 0


class EducationInline(admin.StackedInline):
    model = Education
    extra = 0


class LanguageInline(admin.TabularInline):
    model = SpokenLanguage
    extra = 0


@admin.register(Profile)
class ProfileAdmin(admin.ModelAdmin):
    list_display = ["user", "display_name", "profession", "is_published", "updated_at"]
    list_filter = ["is_published"]
    search_fields = ["user__username", "display_name"]
    inlines = [
        BlockInline,
        LinkInline,
        ProjectInline,
        SkillInline,
        ExperienceInline,
        EducationInline,
        LanguageInline,
    ]


@admin.register(Review)
class ReviewAdmin(admin.ModelAdmin):
    list_display = ["author_name", "profile", "rating", "is_approved", "created_at"]
    list_filter = ["is_approved", "rating"]
    search_fields = ["author_name", "text", "profile__user__username"]
    raw_id_fields = ["profile"]
