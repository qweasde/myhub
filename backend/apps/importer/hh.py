"""Resumes exported from hh.ru ("Скачать" -> PDF), parsed by layout rules, without AI.

hh.ru renders every resume with the same template, so position and font are enough:
- section headings ("Опыт работы", "Образование", ...) are full-width lines;
- inside a section, dates and labels sit in a narrow left column, the content on the right;
- company names and positions are bold, descriptions are regular;
- key skills are separate "tags" on one line, with wide gaps between them.

The PDF is first turned into lines of segments (runs of words without a wide gap), then
the sections are read from those lines. `parse_lines` has no PDF dependency and is what
the tests exercise.
"""

import io
import re
from dataclasses import dataclass

import pdfplumber

# --- PDF -> lines ---------------------------------------------------------------


@dataclass
class Segment:
    x0: float
    text: str
    bold: bool = False


@dataclass
class Line:
    segments: list[Segment]

    @property
    def text(self) -> str:
        return " ".join(s.text for s in self.segments)

    @property
    def bold(self) -> bool:
        return all(s.bold for s in self.segments)


def _is_bold(fontname: str) -> bool:
    name = fontname.lower()
    return any(mark in name for mark in ("bold", "semibold", "heavy", "black", "medium"))


def extract_lines(pdf: bytes) -> list[Line]:
    lines: list[Line] = []
    with pdfplumber.open(io.BytesIO(pdf)) as doc:
        for page in doc.pages:
            words = page.extract_words(
                x_tolerance=1.5, y_tolerance=2, extra_attrs=["fontname", "size"]
            )
            rows: list[list[dict]] = []
            for word in sorted(words, key=lambda w: (w["top"], w["x0"])):
                if rows and abs(rows[-1][0]["top"] - word["top"]) <= 2.5:
                    rows[-1].append(word)
                else:
                    rows.append([word])
            for row in rows:
                row.sort(key=lambda w: w["x0"])
                segments: list[Segment] = []
                prev_x1 = None
                for word in row:
                    bold = _is_bold(word["fontname"])
                    # A gap wider than ~half the font size separates columns and skill tags;
                    # ordinary spaces between words are about a quarter of it
                    gap = word["x0"] - prev_x1 if prev_x1 is not None else None
                    if segments and gap is not None and gap <= word["size"] * 0.55:
                        last = segments[-1]
                        # pdfplumber splits words at punctuation with no gap: "тесты" + ","
                        space = " " if gap > word["size"] * 0.12 else ""
                        last.text = f"{last.text}{space}{word['text']}"
                        last.bold = last.bold and bold
                    else:
                        segments.append(Segment(word["x0"], word["text"], bold))
                    prev_x1 = word["x1"]
                lines.append(Line(segments))
    return lines


# --- Vocabulary ------------------------------------------------------------------

HEADINGS = {
    "Желаемая должность и зарплата": "position",
    "Desired position and salary": "position",
    "Опыт работы": "experience",
    "Work experience": "experience",
    "Образование": "education",
    "Education": "education",
    "Повышение квалификации, курсы": "courses",
    "Professional development, courses": "courses",
    "Ключевые навыки": "skills",
    "Навыки": "skills",
    "Skills": "skills",
    "Key skills": "skills",
    "Дополнительная информация": "about",
    "Additional information": "about",
    # Read but not imported
    "Тесты, экзамены": "other",
    "Tests, examinations": "other",
    "Электронные сертификаты": "other",
    "Electronic certificates": "other",
    "Опыт вождения": "other",
    "Driving experience": "other",
    "Гражданство, время в пути до работы": "other",
    "Citizenship, travel time to work": "other",
    "Портфолио": "other",
    "Portfolio": "other",
    "Рекомендации": "other",
    "References": "other",
}

MONTHS = {
    name: i
    for i, names in enumerate(
        [
            ("январь", "january", "jan"),
            ("февраль", "february", "feb"),
            ("март", "march", "mar"),
            ("апрель", "april", "apr"),
            ("май", "may"),
            ("июнь", "june", "jun"),
            ("июль", "july", "jul"),
            ("август", "august", "aug"),
            ("сентябрь", "september", "sep"),
            ("октябрь", "october", "oct"),
            ("ноябрь", "november", "nov"),
            ("декабрь", "december", "dec"),
        ],
        start=1,
    )
    for name in names
}
MONTH_YEAR = re.compile(r"([A-Za-zА-Яа-яЁё]+)\s+(\d{4})")
CURRENT = re.compile(r"настоящее время|по настоящее|currently|present", re.I)
YEAR = re.compile(r"^\d{4}$")

LEVEL_WORDS = [
    (re.compile(r"родной|native", re.I), "native"),
    (re.compile(r"\b(A1|A2|B1|B2|C1|C2)\b"), None),  # explicit CEFR level wins
    (re.compile(r"средне-продвинутый|upper[- ]intermediate", re.I), "B2"),
    (re.compile(r"в совершенстве|proficient|fluent", re.I), "C2"),
    (re.compile(r"продвинутый|advanced", re.I), "C1"),
    (re.compile(r"элементарный|elementary", re.I), "A2"),
    (re.compile(r"начальный|beginner|basic", re.I), "A1"),
    (re.compile(r"средний|intermediate", re.I), "B1"),
]

EMAIL = re.compile(r"[\w.+-]+@[\w-]+(\.[\w-]+)+")
URL = re.compile(r"(https?://[^\s,;]+|(?:www\.)?[\w-]+\.[a-z]{2,}(?:/[^\s,;]*)?)", re.I)
TELEGRAM = re.compile(r"telegram[:\s]+@?([A-Za-z0-9_]{4,32})", re.I)
RESIDENCE = re.compile(
    r"^(Проживает|Место жительства|Reside[s]?(?: in)?|Lives in)\s*:\s*(.+)$", re.I
)
FOOTER = re.compile(r"Резюме обновлено|Resume updated", re.I)

PROFILE_LINK_TITLES = [
    ("github.com", "GitHub"),
    ("gitlab.com", "GitLab"),
    ("linkedin.com", "LinkedIn"),
    ("t.me", "Telegram"),
    ("behance.net", "Behance"),
    ("dribbble.com", "Dribbble"),
    ("habr.com", "Хабр"),
    ("vk.com", "ВКонтакте"),
]


# --- Helpers ---------------------------------------------------------------------


def _heading(line: Line) -> str | None:
    text = line.text.strip()
    for heading, key in HEADINGS.items():
        # "Опыт работы — 5 лет 2 месяца" carries the total duration after a dash
        if text == heading or re.match(rf"^{re.escape(heading)}\s*[—–-]", text):
            return key
    return None


def _month(text: str) -> str:
    """'Апрель 2021' -> '2021-04'; '' when there is no recognizable month and year."""
    for word, year in MONTH_YEAR.findall(text):
        month = MONTHS.get(word.lower())
        if month:
            return f"{year}-{month:02d}"
    return ""


def _starts_with_date(text: str) -> bool:
    match = MONTH_YEAR.match(text.strip())
    return bool(match and match[1].lower() in MONTHS)


def _join(lines: list[str]) -> str:
    """Re-join wrapped PDF lines: keep breaks before bullets and after finished sentences."""
    bullet = re.compile(r"^[•·\-–—*●▪]")
    out, item = "", ""  # item: the current output line, to tell a list item from a paragraph
    for line in (line.strip() for line in lines):
        if not line:
            continue
        # After a list item, a capitalized line starts something new, not a wrapped continuation
        ends_item = bool(bullet.match(item)) and line[:1].isupper()
        if not out:
            out = item = line
        elif bullet.match(line) or ends_item or out.endswith((".", ":", ";", "!", "?")):
            out += "\n" + line
            item = line
        else:
            out += " " + line
            item += " " + line
    return out


def _column_split(lines: list[Line], is_left_label) -> float | None:
    """x where the right column starts, from lines whose left segment is a date/label."""
    xs = [
        line.segments[1].x0
        for line in lines
        if len(line.segments) > 1 and is_left_label(line.segments[0].text)
    ]
    return min(xs) - 2 if xs else None


def _split(line: Line, col_x: float | None) -> tuple[list[Segment], list[Segment]]:
    if col_x is None:
        return [], line.segments
    left = [s for s in line.segments if s.x0 < col_x]
    right = [s for s in line.segments if s.x0 >= col_x]
    return left, right


def _link_title(url: str) -> str:
    host = re.sub(r"^https?://(www\.)?", "", url.lower())
    for domain, title in PROFILE_LINK_TITLES:
        if host.startswith(domain):
            return title
    return host.split("/")[0]


def _normalize_url(url: str) -> str:
    url = url.rstrip(".)")
    return url if url.lower().startswith(("http://", "https://")) else f"https://{url}"


# --- Sections --------------------------------------------------------------------


def _parse_header(lines: list[Line], draft: dict) -> None:
    profile = draft["profile"]
    if lines:
        profile["display_name"] = _short_name(lines[0].text.strip())
    for line in lines[1:]:
        text = line.text.strip()
        if match := RESIDENCE.match(text):
            profile["location"] = match[2].split(",")[0].strip()
        if not profile["contact_email"] and (match := EMAIL.search(text)):
            profile["contact_email"] = match[0]
        if match := TELEGRAM.search(text):
            draft["links"].append({"title": "Telegram", "url": f"https://t.me/{match[1]}"})
            continue
        for url in URL.findall(EMAIL.sub("", text)):
            if "." not in url or re.fullmatch(r"[\d.]+", url):
                continue
            url = _normalize_url(url)
            draft["links"].append({"title": _link_title(url), "url": url})


def _parse_position(lines: list[Line], draft: dict) -> None:
    for line in lines:
        # "Frontend-разработчик | 100 000" -> the salary is a separate segment on the right
        text = line.segments[0].text.strip()
        if text and ":" not in text and not re.match(r"^[—\-\d₽$€]", text):
            draft["profile"]["profession"] = text[:80]
            return


def _parse_experience(lines: list[Line], draft: dict) -> None:
    col_x = _column_split(lines, _starts_with_date)
    entries: list[tuple[list[str], list[Line]]] = []
    for line in lines:
        left, right = _split(line, col_x)
        left_text = " ".join(s.text for s in left)
        # A start date ends with a dash ("Апрель 2021 —"); the end date line has none
        is_start = _starts_with_date(left_text) and re.search(r"[—–-]", left_text)
        if is_start and (not entries or entries[-1][1]):
            entries.append(([], []))
        if not entries:
            continue
        if left_text:
            entries[-1][0].append(left_text)
        if right:
            entries[-1][1].append(Line(right))

    for left_texts, right_lines in entries:
        dates = " ".join(left_texts)
        months = [m for m in (_month(part) for part in re.split(r"[—–-]", dates)) if m]
        if not months or not right_lines:
            continue
        start = months[0]
        end = "" if CURRENT.search(dates) or len(months) < 2 else months[1]

        company = right_lines[0].text.strip()
        rest = right_lines[1:]
        # Position: the first bold line after the company; without font info, the line
        # right after the optional "City, site" line
        position_at = next((i for i, line in enumerate(rest) if line.bold), None)
        location = ""
        if position_at is None:
            position_at = 1 if len(rest) > 1 and "," in rest[0].text else 0
        if position_at > 0:
            first = rest[0].text.strip()
            # "Москва, company.ru" -> "Москва"
            location = first.split(",")[0].strip() if not URL.fullmatch(first) else ""
            if len(location) > 40:
                location = ""
        position = rest[position_at].text.strip() if position_at < len(rest) else ""
        description = _join([line.text for line in rest[position_at + 1 :]])
        draft["experience"].append(
            {
                "position": position[:100] or "Сотрудник",
                "company": company[:100],
                "location": location[:80],
                "start": start,
                "end": end,
                "description": description[:2000],
            }
        )


def _parse_education(lines: list[Line], draft: dict, courses: bool) -> None:
    col_x = _column_split(lines, lambda t: bool(YEAR.match(t.strip())))
    level = ""
    entries: list[tuple[int, list[str]]] = []
    for line in lines:
        left, right = _split(line, col_x)
        left_text = " ".join(s.text for s in left).strip()
        if YEAR.match(left_text):
            entries.append((int(left_text), []))
        if entries:
            if right:
                entries[-1][1].append(" ".join(s.text for s in right).strip())
        elif not courses:
            level = line.text.strip()  # "Высшее образование (Бакалавр)"

    degree = "Курс"
    if not courses:
        match = re.search(r"\(([^)]+)\)", level)
        degree = match[1] if match else level
    for year, right in entries:
        if not right:
            continue
        if courses and len(right) > 1:
            # Course: name first, then "Organization, specialty"
            institution, field = right[1].split(",")[0], right[0]
        else:
            institution, field = right[0], ", ".join(right[1:])
        draft["education"].append(
            {
                "institution": institution.strip()[:150],
                "degree": degree[:100],
                "field": field.strip()[:100],
                "start_year": 0,
                "end_year": year,
            }
        )


def _language(text: str) -> dict | None:
    parts = [p.strip() for p in re.split(r"\s[—–-]\s", text) if p.strip()]
    if not parts:
        return None
    rest = " ".join(parts[1:])
    for pattern, level in LEVEL_WORDS:
        if match := pattern.search(rest):
            return {"name": parts[0][:40], "level": level or match[1]}
    return None


def _parse_skills(lines: list[Line], draft: dict) -> None:
    labels = re.compile(r"^(Знание языков|Навыки|Languages|Skills)$", re.I)
    col_x = _column_split(lines, lambda t: bool(labels.match(t.strip())))
    current = "skills"
    for line in lines:
        left, right = _split(line, col_x)
        left_text = " ".join(s.text for s in left).strip()
        if left_text:
            current = (
                "languages" if re.match(r"Знание языков|Languages", left_text, re.I) else "skills"
            )
        if current == "languages":
            text = " ".join(s.text for s in right)
            if language := _language(text):
                draft["languages"].append(language)
        else:
            for segment in right:
                name = segment.text.strip()
                if name and name.lower() not in {s.lower() for s in draft["skills"]}:
                    draft["skills"].append(name[:40])


def _parse_about(lines: list[Line], draft: dict) -> None:
    labels = re.compile(r"^(Обо мне|About me)$", re.I)
    col_x = _column_split(lines, lambda t: bool(labels.match(t.strip())))
    texts, inside = [], col_x is None
    for line in lines:
        left, right = _split(line, col_x)
        left_text = " ".join(s.text for s in left).strip()
        if left_text:
            inside = bool(labels.match(left_text))
        if inside and right:
            texts.append(" ".join(s.text for s in right))
    about = _join(texts)
    draft["about"] = about[:5000]
    draft["profile"]["bio"] = _short_bio(about)


def _short_name(name: str) -> str:
    """'Джамилов Ислам Русланович' -> 'Ислам Джамилов'; anything else stays as is."""
    parts = name.split()
    if len(parts) == 3 and re.search(r"(вич|вна|ична|инична|оглы|кызы)$", parts[2], re.I):
        return f"{parts[1]} {parts[0]}"
    return name


def _short_bio(about: str) -> str:
    """The profile header gets a couple of sentences; lists stay in the "Обо мне" block."""
    intro = []
    for line in about.splitlines():
        if re.match(r"^[•·\-–—*●▪]", line) or line.endswith(":"):
            break
        intro.append(line)
    text = " ".join(intro) or about
    if len(text) <= 300:
        return text
    cut = text[:300]
    end = max(cut.rfind(". "), cut.rfind("! "), cut.rfind("? "))
    return cut[: end + 1] if end > 80 else cut.rsplit(" ", 1)[0] + "…"


# --- Entry points ----------------------------------------------------------------


def looks_like_hh(lines: list[Line]) -> bool:
    texts = [line.text for line in lines]
    has_footer = any(FOOTER.search(t) for t in texts)
    sections = {_heading(line) for line in lines} - {None}
    return has_footer or len(sections & {"position", "experience", "skills"}) >= 2


def parse_lines(lines: list[Line]) -> dict:
    draft = {
        "profile": dict.fromkeys(
            ["display_name", "profession", "bio", "location", "website", "contact_email"], ""
        ),
        "experience": [],
        "education": [],
        "languages": [],
        "skills": [],
        "projects": [],
        "links": [],
        "about": "",
    }
    lines = [line for line in lines if line.text.strip() and not FOOTER.search(line.text)]

    sections: dict[str, list[Line]] = {"header": []}
    current = "header"
    for line in lines:
        if key := _heading(line):
            current = key
            sections.setdefault(current, [])
            continue
        sections.setdefault(current, []).append(line)

    _parse_header(sections["header"], draft)
    _parse_position(sections.get("position", []), draft)
    _parse_experience(sections.get("experience", []), draft)
    _parse_education(sections.get("education", []), draft, courses=False)
    _parse_education(sections.get("courses", []), draft, courses=True)
    _parse_skills(sections.get("skills", []), draft)
    _parse_about(sections.get("about", []), draft)

    # Same link twice (header + "Другой сайт") -> once
    seen, links = set(), []
    for link in draft["links"]:
        key = link["url"].lower().rstrip("/")
        if key not in seen:
            seen.add(key)
            links.append(link)
    draft["links"] = links
    return draft


def parse_hh_resume(pdf: bytes) -> dict | None:
    """Draft in the same shape as the Claude parser, or None if this is not an hh.ru PDF."""
    lines = extract_lines(pdf)
    if not looks_like_hh(lines):
        return None
    return parse_lines(lines)
