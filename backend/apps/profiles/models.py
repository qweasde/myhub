import uuid
from pathlib import PurePosixPath

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.db.models.functions import Lower


# Random names: no user-controlled filenames in storage, no cache collisions on re-upload
def random_name(folder: str, filename: str) -> str:
    return f"{folder}/{uuid.uuid4().hex}{PurePosixPath(filename).suffix.lower()}"


def upload_avatar(instance, filename):
    return random_name("avatars", filename)


def upload_project_image(instance, filename):
    return random_name("projects", filename)


class Profile(models.Model):
    class Theme(models.TextChoices):
        MINIMAL = "minimal", "Минимализм"
        DARK = "dark", "Тёмная"
        DEVELOPER = "developer", "Разработчик"
        PORTFOLIO = "portfolio", "Портфолио"
        CREATIVE = "creative", "Креатив"

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="profile"
    )
    display_name = models.CharField(max_length=80, blank=True)
    profession = models.CharField(max_length=80, blank=True)
    bio = models.TextField(max_length=1000, blank=True)
    location = models.CharField(max_length=80, blank=True)
    website = models.URLField(blank=True)
    contact_email = models.EmailField(blank=True)
    avatar = models.ImageField(upload_to=upload_avatar, blank=True)
    theme = models.CharField(max_length=20, choices=Theme.choices, default=Theme.MINIMAL)
    # Tweaks on top of the theme, all optional:
    # {"accent": "#b4552d", "background": "#faf6f0", "font": "serif", "buttons": "pill"}
    theme_custom = models.JSONField(default=dict, blank=True)
    is_published = models.BooleanField(default=True)

    # Who the person is: the sphere adapts texts and special sections, the goal picks the
    # set of dashboard sections (services and contacts for clients, resume for a job search)
    class Sphere(models.TextChoices):
        MEDICINE = "medicine", "Медицина"
        BEAUTY = "beauty", "Красота и уход"
        LAW = "law", "Право и финансы"
        EDUCATION = "education", "Образование и репетиторство"
        PSYCHOLOGY = "psychology", "Психология и коучинг"
        SPORT = "sport", "Спорт и здоровье"
        HOME = "home", "Ремонт и бытовые услуги"
        CREATIVE = "creative", "Творчество"
        IT = "it", "IT"
        OTHER = "other", "Другое"

    class Goal(models.TextChoices):
        CLIENTS = "clients", "Привлекать клиентов"
        JOB = "job", "Найти работу"

    sphere = models.CharField(max_length=20, choices=Sphere.choices, default=Sphere.OTHER)
    goal = models.CharField(max_length=20, choices=Goal.choices, default=Goal.CLIENTS)
    # Dashboard sections the user turned on or off by hand: {"github": true, "services": false}
    section_overrides = models.JSONField(default=dict, blank=True)

    # Shown next to the name, e.g. "Принимаю запись"
    status = models.CharField(max_length=60, blank=True)

    # How clients get in touch; `primary_action` is the main button of the page
    class Action(models.TextChoices):
        WHATSAPP = "whatsapp", "WhatsApp"
        TELEGRAM = "telegram", "Telegram"
        PHONE = "phone", "Звонок"
        BOOKING = "booking", "Онлайн-запись"
        EMAIL = "email", "Email"

    phone = models.CharField(max_length=20, blank=True)  # digits with a leading +
    whatsapp = models.CharField(max_length=20, blank=True)
    telegram = models.CharField(max_length=32, blank=True)  # username without @
    booking_url = models.URLField(max_length=500, blank=True)
    primary_action = models.CharField(max_length=20, choices=Action.choices, blank=True)

    # Where the person works
    class WorkFormat(models.TextChoices):
        OFFICE = "office", "В кабинете / салоне"
        VISIT = "visit", "Выезд к клиенту"
        ONLINE = "online", "Онлайн"

    work_formats = models.JSONField(default=list, blank=True)
    address = models.CharField(max_length=200, blank=True)
    address_note = models.CharField(max_length=120, blank=True)  # metro, floor, entrance
    visit_area = models.CharField(max_length=200, blank=True)
    # Seven entries, Monday first: null for a day off or {"from": "10:00", "to": "20:00"}
    hours = models.JSONField(default=list, blank=True)
    # When the sign-up survey built the page. It runs once: later edits go through the dashboard,
    # so a second run can't wipe what the person set up there
    onboarded_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"@{self.user.username}"


class OrderedModel(models.Model):
    order = models.PositiveIntegerField(default=0)

    class Meta:
        abstract = True
        ordering = ["order", "id"]


class Link(OrderedModel):
    class Icon(models.TextChoices):
        GITHUB = "github"
        LINKEDIN = "linkedin"
        TELEGRAM = "telegram"
        INSTAGRAM = "instagram"
        YOUTUBE = "youtube"
        BEHANCE = "behance"
        DRIBBBLE = "dribbble"
        X = "x"
        EMAIL = "email"
        WEBSITE = "website"

    profile = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name="links")
    title = models.CharField(max_length=80)
    url = models.URLField(max_length=500)
    icon = models.CharField(max_length=20, choices=Icon.choices, default=Icon.WEBSITE)
    is_visible = models.BooleanField(default=True)

    class Meta(OrderedModel.Meta):
        pass

    def __str__(self):
        return self.title


class Project(OrderedModel):
    profile = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name="projects")
    title = models.CharField(max_length=100)
    description = models.TextField(max_length=2000, blank=True)
    image = models.ImageField(upload_to=upload_project_image, blank=True)
    github_url = models.URLField(max_length=500, blank=True)
    demo_url = models.URLField(max_length=500, blank=True)
    technologies = models.JSONField(default=list, blank=True)
    is_featured = models.BooleanField(default=False)

    class Meta(OrderedModel.Meta):
        pass

    def __str__(self):
        return self.title


class Skill(OrderedModel):
    profile = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name="skills")
    name = models.CharField(max_length=40)

    class Meta(OrderedModel.Meta):
        constraints = [
            models.UniqueConstraint("profile", Lower("name"), name="unique_skill_per_profile_ci"),
        ]

    def __str__(self):
        return self.name


class Service(OrderedModel):
    """A line of the price list."""

    class PriceType(models.TextChoices):
        FIXED = "fixed", "Фиксированная"
        FROM = "from", "От"
        NEGOTIABLE = "negotiable", "По договорённости"

    profile = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name="services")
    title = models.CharField(max_length=100)
    price = models.PositiveIntegerField(null=True, blank=True)  # roubles
    price_type = models.CharField(max_length=20, choices=PriceType.choices, default=PriceType.FIXED)
    duration = models.PositiveSmallIntegerField(null=True, blank=True)  # minutes
    description = models.CharField(max_length=500, blank=True)
    category = models.CharField(max_length=60, blank=True)  # groups the price list

    class Meta(OrderedModel.Meta):
        pass

    def __str__(self):
        return self.title


class Block(OrderedModel):
    """A section of the public page. What it shows comes from the profile; `config` tweaks it."""

    class Type(models.TextChoices):
        PROFILE = "profile", "Шапка профиля"
        LINKS = "links", "Ссылки"
        TEXT = "text", "Текст"
        PROJECTS = "projects", "Проекты"
        SKILLS = "skills", "Навыки"
        CONTACT = "contact", "Контакты"
        EXPERIENCE = "experience", "Опыт работы"
        EDUCATION = "education", "Образование"
        LANGUAGES = "languages", "Языки"
        GITHUB = "github", "GitHub"
        SERVICES = "services", "Услуги и цены"
        LOCATION = "location", "Адрес и часы"
        REVIEWS = "reviews", "Отзывы"

    # Every type except TEXT may appear at most once per profile
    REPEATABLE = {Type.TEXT}
    # The header can be hidden or moved, but not deleted
    UNDELETABLE = {Type.PROFILE}

    profile = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name="blocks")
    type = models.CharField(max_length=20, choices=Type.choices)
    is_visible = models.BooleanField(default=True)
    config = models.JSONField(default=dict, blank=True)

    class Meta(OrderedModel.Meta):
        pass

    def __str__(self):
        return f"{self.get_type_display()} (@{self.profile.user.username})"


# A business card for a self-employed specialist: who, what and how much, where, how to reach
DEFAULT_BLOCKS = [
    Block.Type.PROFILE,
    Block.Type.SERVICES,
    Block.Type.REVIEWS,
    Block.Type.LOCATION,
    Block.Type.CONTACT,
    Block.Type.LINKS,
]


def create_default_blocks(profile: Profile) -> None:
    Block.objects.bulk_create(
        Block(profile=profile, type=block_type, order=order)
        for order, block_type in enumerate(DEFAULT_BLOCKS, start=1)
    )


class Review(models.Model):
    """A client's review, sent through the page's review link. Shown once the owner approves it;
    the owner can't write or edit one, so the reviews on a page come from clients."""

    profile = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name="reviews")
    author_name = models.CharField(max_length=60)
    rating = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(5)]
    )
    text = models.TextField(max_length=1000)
    is_approved = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return f"{self.author_name} → @{self.profile.user.username} ({self.rating}★)"


# --- Resume -----------------------------------------------------------------


class Experience(OrderedModel):
    profile = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name="experience")
    position = models.CharField(max_length=100)
    company = models.CharField(max_length=100)
    location = models.CharField(max_length=80, blank=True)
    start_date = models.DateField()
    end_date = models.DateField(null=True, blank=True)  # empty = current job
    description = models.TextField(max_length=2000, blank=True)

    class Meta(OrderedModel.Meta):
        pass

    def __str__(self):
        return f"{self.position} @ {self.company}"


class Education(OrderedModel):
    profile = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name="education")
    institution = models.CharField(max_length=150)
    degree = models.CharField(max_length=100, blank=True)  # "Бакалавр", "Курс"
    field = models.CharField(max_length=100, blank=True)  # "Прикладная информатика"
    start_year = models.PositiveSmallIntegerField(null=True, blank=True)
    end_year = models.PositiveSmallIntegerField(null=True, blank=True)
    description = models.TextField(max_length=1000, blank=True)

    class Meta(OrderedModel.Meta):
        pass

    def __str__(self):
        return self.institution


class SpokenLanguage(OrderedModel):
    class Level(models.TextChoices):
        A1 = "A1", "A1 — начальный"
        A2 = "A2", "A2 — элементарный"
        B1 = "B1", "B1 — средний"
        B2 = "B2", "B2 — выше среднего"
        C1 = "C1", "C1 — продвинутый"
        C2 = "C2", "C2 — свободный"
        NATIVE = "native", "Родной"

    profile = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name="languages")
    name = models.CharField(max_length=40)
    level = models.CharField(max_length=10, choices=Level.choices)

    class Meta(OrderedModel.Meta):
        pass

    def __str__(self):
        return f"{self.name} ({self.level})"
