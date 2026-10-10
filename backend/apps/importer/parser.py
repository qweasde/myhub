"""Resume PDF -> structured draft, using Claude with a JSON-schema constrained response."""

import base64
import json
import logging

import anthropic
from django.conf import settings

logger = logging.getLogger(__name__)

LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2", "native"]


def _obj(properties: dict) -> dict:
    return {
        "type": "object",
        "properties": properties,
        "required": list(properties),
        "additionalProperties": False,
    }


STR = {"type": "string"}

SCHEMA = _obj(
    {
        "profile": _obj(
            {
                "display_name": STR,
                "profession": STR,
                "bio": STR,
                "location": STR,
                "website": STR,
                "contact_email": STR,
            }
        ),
        "experience": {
            "type": "array",
            "items": _obj(
                {
                    "position": STR,
                    "company": STR,
                    "location": STR,
                    "start": STR,
                    "end": STR,
                    "description": STR,
                }
            ),
        },
        "education": {
            "type": "array",
            "items": _obj(
                {
                    "institution": STR,
                    "degree": STR,
                    "field": STR,
                    "start_year": {"type": "integer"},
                    "end_year": {"type": "integer"},
                }
            ),
        },
        "languages": {
            "type": "array",
            "items": _obj({"name": STR, "level": {"type": "string", "enum": LEVELS}}),
        },
        "skills": {"type": "array", "items": STR},
        "projects": {
            "type": "array",
            "items": _obj(
                {
                    "title": STR,
                    "description": STR,
                    "technologies": {"type": "array", "items": STR},
                    "url": STR,
                }
            ),
        },
        "links": {"type": "array", "items": _obj({"title": STR, "url": STR})},
    }
)

SYSTEM = """You turn a resume into data for a personal profile page.

Extract only what the resume states. Never invent employers, dates, links or skills. \
Use an empty string (or 0 for years) when something is not in the resume.

Write every text value in the language the resume is written in.

Field rules:
- profile.display_name: the person's full name.
- profile.profession: a short headline, for example "Backend developer, Python".
- profile.bio: 2-3 sentences in first person, based only on the resume's summary and \
experience. At most 600 characters.
- profile.website: a personal site only; GitHub, LinkedIn and similar go to links.
- experience.start / experience.end: "YYYY-MM" (use month 01 when only the year is known). \
end is "" for a current job.
- experience.description: what the person did there, at most 800 characters, keep line breaks \
for bullet points.
- languages.level: CEFR level; "native" for a native language. Map words like "fluent" to C1, \
"intermediate" to B1, "basic" to A2.
- skills: individual technologies or skills, at most 25, most important first.
- projects: personal or notable projects named in the resume, with a link if one is given.
- links: full URLs (https://...) of public profiles: GitHub, LinkedIn, Telegram, Behance, \
portfolio, etc. Telegram handles become https://t.me/<handle>."""


class ParseError(Exception):
    """Message is safe to show to the user."""


def parse_resume(pdf: bytes) -> dict:
    client = anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY, timeout=300)
    try:
        response = client.beta.messages.create(
            model=settings.RESUME_IMPORT_MODEL,
            max_tokens=16000,
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
            output_config={
                "effort": "medium",
                "format": {"type": "json_schema", "schema": SCHEMA},
            },
            system=SYSTEM,
            messages=[
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "document",
                            "source": {
                                "type": "base64",
                                "media_type": "application/pdf",
                                "data": base64.standard_b64encode(pdf).decode(),
                            },
                        },
                        {"type": "text", "text": "Extract the profile data from this resume."},
                    ],
                }
            ],
        )
    except anthropic.BadRequestError as exc:
        logger.warning("Resume parse rejected: %s", exc)
        raise ParseError("Не удалось прочитать PDF. Проверьте, что файл не повреждён.") from exc
    except anthropic.AuthenticationError as exc:
        logger.error("Anthropic API key is invalid")
        raise ParseError("Импорт резюме временно недоступен.") from exc
    except anthropic.RateLimitError as exc:
        raise ParseError("Сервис перегружен. Попробуйте через минуту.") from exc
    except (anthropic.APIStatusError, anthropic.APIConnectionError) as exc:
        logger.warning("Resume parse failed: %s", exc)
        raise ParseError("Сервис распознавания недоступен. Попробуйте позже.") from exc

    if response.stop_reason == "refusal":
        raise ParseError("Не получилось обработать этот файл.")
    if response.stop_reason == "max_tokens":
        raise ParseError("Резюме слишком длинное. Попробуйте файл покороче.")
    text = next((b.text for b in response.content if b.type == "text"), None)
    if not text:
        raise ParseError("Не получилось обработать этот файл.")
    return json.loads(text)
