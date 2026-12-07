import re
from urllib.parse import urlparse

from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import URLValidator, validate_email
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.github.serializers import LanguageSerializer

from .models import (
    Block,
    Education,
    Experience,
    Link,
    Profile,
    Project,
    Review,
    Service,
    Skill,
    SpokenLanguage,
)


@extend_schema_field({"type": "string", "format": "uri", "nullable": True, "readOnly": True})
class FileUrlField(serializers.Field):
    """Storage URL as is: absolute for S3/MinIO, `/media/...` locally (proxied by Next)."""

    def __init__(self, **kwargs):
        kwargs["read_only"] = True
        super().__init__(**kwargs)

    def get_attribute(self, instance):
        return getattr(instance, self.source)

    def to_representation(self, value):
        return value.url if value else None


TIME = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
HEX_COLOR = re.compile(r"^#[0-9a-fA-F]{6}$")


def normalize_phone(value: str) -> str:
    """'8 (999) 123-45-67' -> '+79991234567'. Russian numbers starting with 8 get +7."""
    if not value:
        return ""
    digits = re.sub(r"\D", "", value)
    if len(digits) == 11 and digits.startswith("8"):
        digits = "7" + digits[1:]
    elif len(digits) == 10:
        digits = "7" + digits
    if not 10 <= len(digits) <= 15:
        raise serializers.ValidationError("Введите номер полностью, например +7 999 123-45-67.")
    return f"+{digits}"


class HourSerializer(serializers.Serializer):
    # "from" is a keyword in Python, so the field is declared below
    to = serializers.RegexField(TIME)

    def get_fields(self):
        fields = super().get_fields()
        fields["from"] = serializers.RegexField(TIME)
        return fields

    def validate(self, attrs):
        if attrs["from"] >= attrs["to"]:
            raise serializers.ValidationError("Время окончания раньше начала.")
        return attrs


class ThemeCustomSerializer(serializers.Serializer):
    """Tweaks on top of the theme. An empty value means "as in the theme" and is not stored."""

    accent = serializers.RegexField(HEX_COLOR, required=False, allow_blank=True)
    background = serializers.RegexField(HEX_COLOR, required=False, allow_blank=True)
    font = serializers.ChoiceField(
        choices=["sans", "serif", "mono", "display"], required=False, allow_blank=True
    )
    buttons = serializers.ChoiceField(
        choices=["square", "rounded", "pill"], required=False, allow_blank=True
    )

    def to_internal_value(self, data):
        values = super().to_internal_value(data)
        return {
            key: value.lower() if key in ("accent", "background") else value
            for key, value in values.items()
            if value
        }


class ProfileSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source="user.username", read_only=True)
    avatar = FileUrlField()
    theme_custom = ThemeCustomSerializer(required=False)
    work_formats = serializers.ListField(
        child=serializers.ChoiceField(choices=Profile.WorkFormat.choices),
        required=False,
        max_length=3,
    )
    hours = serializers.ListField(
        child=HourSerializer(allow_null=True), required=False, allow_empty=True
    )

    class Meta:
        model = Profile
        fields = [
            "username",
            "display_name",
            "profession",
            "bio",
            "location",
            "website",
            "contact_email",
            "avatar",
            "theme",
            "theme_custom",
            "is_published",
            "sphere",
            "goal",
            "section_overrides",
            "status",
            "phone",
            "whatsapp",
            "telegram",
            "booking_url",
            "primary_action",
            "work_formats",
            "address",
            "address_note",
            "visit_area",
            "hours",
        ]

    def validate_section_overrides(self, value):
        if not isinstance(value, dict) or len(value) > 30:
            raise serializers.ValidationError("Ожидается словарь «раздел: да/нет».")
        if not all(
            isinstance(k, str) and len(k) <= 30 and isinstance(v, bool) for k, v in value.items()
        ):
            raise serializers.ValidationError("Ожидается словарь «раздел: да/нет».")
        return value

    def validate_phone(self, value):
        return normalize_phone(value)

    def validate_whatsapp(self, value):
        return normalize_phone(value)

    def validate_telegram(self, value):
        value = re.sub(r"^(https?://)?(t\.me/|telegram\.me/)|^@", "", value.strip(), flags=re.I)
        if value and not re.fullmatch(r"[A-Za-z0-9_]{4,32}", value):
            raise serializers.ValidationError("Укажите username, например @ivanova_cosmo.")
        return value

    def validate_work_formats(self, value):
        return list(dict.fromkeys(value))  # drop duplicates, keep order

    def validate_hours(self, value):
        if value and len(value) != 7:
            raise serializers.ValidationError("Нужно 7 дней, с понедельника по воскресенье.")
        return value

    def validate(self, attrs):
        # The main button must point to a channel that is filled in
        action = attrs.get("primary_action", getattr(self.instance, "primary_action", ""))
        if action:
            source = {
                Profile.Action.WHATSAPP: "whatsapp",
                Profile.Action.TELEGRAM: "telegram",
                Profile.Action.PHONE: "phone",
                Profile.Action.BOOKING: "booking_url",
                Profile.Action.EMAIL: "contact_email",
            }[action]
            if not attrs.get(source, getattr(self.instance, source, "")):
                raise serializers.ValidationError(
                    {"primary_action": "Сначала заполните этот способ связи."}
                )
        return attrs


# Order matters: first match wins
ICON_DOMAINS = [
    ("github.com", Link.Icon.GITHUB),
    ("linkedin.com", Link.Icon.LINKEDIN),
    ("t.me", Link.Icon.TELEGRAM),
    ("telegram.me", Link.Icon.TELEGRAM),
    ("instagram.com", Link.Icon.INSTAGRAM),
    ("youtube.com", Link.Icon.YOUTUBE),
    ("youtu.be", Link.Icon.YOUTUBE),
    ("behance.net", Link.Icon.BEHANCE),
    ("dribbble.com", Link.Icon.DRIBBBLE),
    ("x.com", Link.Icon.X),
    ("twitter.com", Link.Icon.X),
]


def detect_icon(url: str) -> str:
    if url.startswith("mailto:"):
        return Link.Icon.EMAIL
    host = (urlparse(url).hostname or "").removeprefix("www.")
    for domain, icon in ICON_DOMAINS:
        if host == domain or host.endswith(f".{domain}"):
            return icon
    return Link.Icon.WEBSITE


def validate_link_url(value: str) -> str:
    try:
        if value.startswith("mailto:"):
            validate_email(value.removeprefix("mailto:"))
        else:
            URLValidator(schemes=["http", "https"])(value)
    except DjangoValidationError as exc:
        raise serializers.ValidationError("Введите корректную ссылку или email.") from exc
    return value


class LinkSerializer(serializers.ModelSerializer):
    icon = serializers.ChoiceField(choices=Link.Icon.choices, required=False)
    # Model URLField only allows http(s)/ftp; links may also be mailto:
    url = serializers.CharField(max_length=500, validators=[validate_link_url])

    class Meta:
        model = Link
        fields = ["id", "title", "url", "icon", "is_visible", "order"]
        read_only_fields = ["order"]

    def validate(self, attrs):
        # Pick the icon from the URL unless the user chose one explicitly
        if "url" in attrs and "icon" not in self.initial_data:
            attrs["icon"] = detect_icon(attrs["url"])
        return attrs


class ProjectSerializer(serializers.ModelSerializer):
    image = FileUrlField()
    technologies = serializers.ListField(
        child=serializers.CharField(max_length=30, allow_blank=True), max_length=15, required=False
    )

    class Meta:
        model = Project
        fields = [
            "id",
            "title",
            "description",
            "image",
            "github_url",
            "demo_url",
            "technologies",
            "is_featured",
            "order",
        ]
        read_only_fields = ["order"]

    def validate_technologies(self, value):
        # Trim and drop case-insensitive duplicates, keep the user's order
        seen, result = set(), []
        for tech in (t.strip() for t in value):
            if tech and tech.lower() not in seen:
                seen.add(tech.lower())
                result.append(tech)
        return result


class SkillSerializer(serializers.ModelSerializer):
    class Meta:
        model = Skill
        fields = ["id", "name", "order"]
        read_only_fields = ["order"]

    def validate_name(self, value):
        value = value.strip()
        profile = self.context["profile"]
        duplicates = profile.skills.filter(name__iexact=value)
        if self.instance:
            duplicates = duplicates.exclude(pk=self.instance.pk)
        if duplicates.exists():
            raise serializers.ValidationError("Такой навык уже добавлен.")
        return value


class ServiceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Service
        fields = [
            "id",
            "title",
            "price",
            "price_type",
            "duration",
            "description",
            "category",
            "order",
        ]
        read_only_fields = ["order"]
        extra_kwargs = {
            "price": {"max_value": 100_000_000},
            "duration": {"min_value": 5, "max_value": 24 * 60},
        }

    def validate(self, attrs):
        price_type = attrs.get("price_type", getattr(self.instance, "price_type", "fixed"))
        price = attrs.get("price", getattr(self.instance, "price", None))
        if price_type != Service.PriceType.NEGOTIABLE and price is None:
            raise serializers.ValidationError({"price": "Укажите цену или «по договорённости»."})
        if price_type == Service.PriceType.NEGOTIABLE:
            attrs["price"] = None
        return attrs


class ExperienceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Experience
        fields = [
            "id",
            "position",
            "company",
            "location",
            "start_date",
            "end_date",
            "description",
            "order",
        ]
        read_only_fields = ["order"]

    def validate(self, attrs):
        start = attrs.get("start_date", getattr(self.instance, "start_date", None))
        end = attrs.get("end_date", getattr(self.instance, "end_date", None))
        if start and end and end < start:
            raise serializers.ValidationError({"end_date": "Дата окончания раньше даты начала."})
        return attrs


class EducationSerializer(serializers.ModelSerializer):
    start_year = serializers.IntegerField(
        min_value=1950, max_value=2100, required=False, allow_null=True
    )
    end_year = serializers.IntegerField(
        min_value=1950, max_value=2100, required=False, allow_null=True
    )

    class Meta:
        model = Education
        fields = [
            "id",
            "institution",
            "degree",
            "field",
            "start_year",
            "end_year",
            "description",
            "order",
        ]
        read_only_fields = ["order"]

    def validate(self, attrs):
        start = attrs.get("start_year", getattr(self.instance, "start_year", None))
        end = attrs.get("end_year", getattr(self.instance, "end_year", None))
        if start and end and end < start:
            raise serializers.ValidationError({"end_year": "Год окончания раньше года начала."})
        return attrs


class SpokenLanguageSerializer(serializers.ModelSerializer):
    class Meta:
        model = SpokenLanguage
        fields = ["id", "name", "level", "order"]
        read_only_fields = ["order"]


class SitemapEntrySerializer(serializers.Serializer):
    username = serializers.CharField(source="user__username")
    updated_at = serializers.DateTimeField()


class ApplyTemplateSerializer(serializers.Serializer):
    template = serializers.ChoiceField(
        choices=["specialist", "developer", "designer", "creator", "student", "minimal"]
    )


class ImageUploadSerializer(serializers.Serializer):
    image = serializers.ImageField()


class ReorderSerializer(serializers.Serializer):
    ids = serializers.ListField(child=serializers.IntegerField(), allow_empty=True)


# --- Blocks ----------------------------------------------------------------


class TitledConfig(serializers.Serializer):
    title = serializers.CharField(max_length=60, allow_blank=True, default="")


class ProfileBlockConfig(serializers.Serializer):
    pass


class LinksBlockConfig(serializers.Serializer):
    layout = serializers.ChoiceField(choices=["list", "icons"], default="list")


class TextBlockConfig(TitledConfig):
    body = serializers.CharField(max_length=5000, allow_blank=True, default="")


class ProjectsBlockConfig(TitledConfig):
    featured_only = serializers.BooleanField(default=False)


class SkillsBlockConfig(TitledConfig):
    pass


class ResumeBlockConfig(TitledConfig):
    pass


class ContactBlockConfig(TitledConfig):
    text = serializers.CharField(max_length=500, allow_blank=True, default="")


BLOCK_CONFIGS = {
    Block.Type.PROFILE: ProfileBlockConfig,
    Block.Type.LINKS: LinksBlockConfig,
    Block.Type.TEXT: TextBlockConfig,
    Block.Type.PROJECTS: ProjectsBlockConfig,
    Block.Type.SKILLS: SkillsBlockConfig,
    Block.Type.CONTACT: ContactBlockConfig,
    Block.Type.EXPERIENCE: ResumeBlockConfig,
    Block.Type.EDUCATION: ResumeBlockConfig,
    Block.Type.LANGUAGES: ResumeBlockConfig,
    Block.Type.GITHUB: TitledConfig,
    Block.Type.SERVICES: TitledConfig,
    Block.Type.LOCATION: TitledConfig,
    Block.Type.REVIEWS: TitledConfig,
}


def clean_block_config(block_type: str, config) -> dict:
    """Validate against the type's schema; unknown keys are dropped, missing ones get defaults."""
    serializer = BLOCK_CONFIGS[block_type](data=config if isinstance(config, dict) else {})
    if not serializer.is_valid():
        raise serializers.ValidationError({"config": serializer.errors})
    return dict(serializer.validated_data)


class BlockSerializer(serializers.ModelSerializer):
    config = serializers.JSONField(required=False)

    class Meta:
        model = Block
        fields = ["id", "type", "is_visible", "config", "order"]
        read_only_fields = ["order"]

    def validate_type(self, value):
        if self.instance and value != self.instance.type:
            raise serializers.ValidationError("Тип блока нельзя изменить.")
        if not self.instance and value not in Block.REPEATABLE:
            if self.context["profile"].blocks.filter(type=value).exists():
                raise serializers.ValidationError("Такой блок уже есть на странице.")
        return value

    def validate(self, attrs):
        block_type = attrs.get("type") or self.instance.type
        if "config" in attrs or not self.instance:
            attrs["config"] = clean_block_config(block_type, attrs.get("config", {}))
        return attrs


# --- Reviews ---------------------------------------------------------------


class ReviewSerializer(serializers.ModelSerializer):
    """The owner's view: only approval can be changed, the text is the client's."""

    class Meta:
        model = Review
        fields = ["id", "author_name", "rating", "text", "is_approved", "created_at"]
        read_only_fields = ["author_name", "rating", "text", "created_at"]


class ReviewSubmitSerializer(serializers.ModelSerializer):
    # Honeypot: hidden from people by the form, bots fill it in
    website = serializers.CharField(required=False, allow_blank=True, write_only=True)

    class Meta:
        model = Review
        fields = ["author_name", "rating", "text", "website"]

    def validate_author_name(self, value):
        return value.strip()

    def validate_text(self, value):
        value = value.strip()
        if len(value) < 10:
            raise serializers.ValidationError("Напишите хотя бы пару слов.")
        return value


class PublicReviewSerializer(serializers.ModelSerializer):
    class Meta:
        model = Review
        fields = ["id", "author_name", "rating", "text", "created_at"]


class ReviewStatsSerializer(serializers.Serializer):
    count = serializers.IntegerField()
    average = serializers.FloatField(allow_null=True)


class PublicBlockSerializer(serializers.ModelSerializer):
    class Meta:
        model = Block
        fields = ["id", "type", "config"]


class PublicLinkSerializer(serializers.ModelSerializer):
    class Meta:
        model = Link
        fields = ["id", "title", "url", "icon"]


class PublicGitHubSerializer(serializers.Serializer):
    login = serializers.CharField()
    html_url = serializers.URLField()
    public_repos = serializers.IntegerField()
    followers = serializers.IntegerField()
    total_stars = serializers.IntegerField()
    languages = LanguageSerializer(many=True)


class PublicProfileSerializer(ProfileSerializer):
    blocks = serializers.SerializerMethodField()
    links = serializers.SerializerMethodField()
    projects = ProjectSerializer(many=True, read_only=True)
    skills = serializers.SlugRelatedField(slug_field="name", many=True, read_only=True)
    experience = ExperienceSerializer(many=True, read_only=True)
    education = EducationSerializer(many=True, read_only=True)
    languages = SpokenLanguageSerializer(many=True, read_only=True)
    services = ServiceSerializer(many=True, read_only=True)
    github = serializers.SerializerMethodField()
    reviews = serializers.SerializerMethodField()
    review_stats = serializers.SerializerMethodField()

    class Meta(ProfileSerializer.Meta):
        fields = [
            f
            for f in ProfileSerializer.Meta.fields
            if f not in ("is_published", "goal", "section_overrides")
        ] + [
            "blocks",
            "links",
            "projects",
            "skills",
            "experience",
            "education",
            "languages",
            "services",
            "github",
            "reviews",
            "review_stats",
        ]

    @extend_schema_field(PublicGitHubSerializer(allow_null=True))
    def get_github(self, profile):
        account = getattr(profile, "github", None)
        if not account or not account.synced_at:
            return None
        return PublicGitHubSerializer(account).data

    @extend_schema_field(PublicBlockSerializer(many=True))
    def get_blocks(self, profile):
        visible = [block for block in profile.blocks.all() if block.is_visible]
        return PublicBlockSerializer(visible, many=True).data

    # Approved reviews come prefetched as `approved_reviews` (see PublicProfileView)
    def _approved(self, profile):
        if hasattr(profile, "approved_reviews"):
            return profile.approved_reviews
        return list(profile.reviews.filter(is_approved=True))

    @extend_schema_field(PublicReviewSerializer(many=True))
    def get_reviews(self, profile):
        return PublicReviewSerializer(self._approved(profile)[:50], many=True).data

    @extend_schema_field(ReviewStatsSerializer)
    def get_review_stats(self, profile):
        reviews = self._approved(profile)
        average = round(sum(r.rating for r in reviews) / len(reviews), 1) if reviews else None
        return {"count": len(reviews), "average": average}

    @extend_schema_field(PublicLinkSerializer(many=True))
    def get_links(self, profile):
        visible = [link for link in profile.links.all() if link.is_visible]
        return PublicLinkSerializer(visible, many=True).data
