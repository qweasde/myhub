"""The hh.ru parser on lines laid out like an hh.ru PDF export: a left column (x=40) for
dates and labels, the content column at x=170, bold company names and positions."""

from apps.importer.hh import Line, Segment, looks_like_hh, parse_lines

L, R = 40, 170


def line(*parts):
    """line((x, text), (x, text, bold), ...) or a single full-width text."""
    if len(parts) == 1 and isinstance(parts[0], str):
        return Line([Segment(L, parts[0])])
    return Line([Segment(p[0], p[1], len(p) > 2 and p[2]) for p in parts])


def right(text, bold=False):
    return line((R, text, bold))


RESUME = [
    line("Джамилов Ислам Русланович"),
    line("Мужчина, 29 лет, родился 5 марта 1997"),
    line("+7 (999) 123-45-67 — предпочитаемый способ связи"),
    line("islam@example.com"),
    line("Telegram: @islam_dev"),
    line("Другой сайт: https://github.com/islam-dev"),
    line("Проживает: Казань"),
    line("Гражданство: Россия, есть разрешение на работу: Россия"),
    line("Желаемая должность и зарплата"),
    line((L, "Python-разработчик", True), (450, "200 000", True)),
    line((511, "₽ на руки")),
    line("Специализации:"),
    line("— Программист, разработчик"),
    line("Занятость: полная занятость"),
    line("Опыт работы — 5 лет 2 месяца"),
    line((L, "Апрель 2021 —"), (R, "ООО «Ромашка»", True)),
    line((L, "настоящее время"), (R, "Казань, romashka.ru")),
    line((L, "3 года 7 месяцев"), (R, "Senior Python developer", True)),
    right("Разработал платёжный сервис на Django и Celery."),
    right("• Ускорил отчёты в 8 раз за счёт индексов"),
    right("и денормализации."),
    line((L, "Январь 2019 —"), (R, "Агентство «Пиксель»", True)),
    line((L, "Март 2021"), (R, "Python developer", True)),
    line((L, "2 года 3 месяца"), (R, "Бэкенды для интернет-магазинов.")),
    line("Образование"),
    line("Высшее образование (Бакалавр)"),
    line((L, "2019"), (R, "Казанский федеральный университет, Казань", True)),
    right("Институт ВМиИТ, Программная инженерия"),
    line("Повышение квалификации, курсы"),
    line((L, "2022"), (R, "Python-разработчик плюс", True)),
    right("Яндекс Практикум, Бэкенд-разработка"),
    line("Навыки"),
    line((L, "Знание языков"), (R, "Русский — Родной")),
    right("Английский — B2 — Средне-продвинутый"),
    right("Немецкий — Начальный"),
    line((L, "Навыки"), (R, "Python"), (230, "Django"), (290, "PostgreSQL"), (370, "REST API")),
    line((R, "Docker"), (240, "python")),
    line("Дополнительная информация"),
    line((L, "Обо мне"), (R, "Люблю понятные API и тесты,")),
    right("которые ловят баги до продакшена."),
    right("- Django и DRF"),
    right("- PostgreSQL"),
    line("Ислам Джамилов • Резюме обновлено 1 октября 2026 в 12:00"),
]


def test_detects_hh_resume():
    assert looks_like_hh(RESUME)
    assert not looks_like_hh([line("Просто документ"), line("Без разделов hh.ru")])


def test_profile_and_links():
    draft = parse_lines(RESUME)
    assert draft["profile"]["display_name"] == "Ислам Джамилов"
    assert draft["profile"]["profession"] == "Python-разработчик"
    assert draft["profile"]["location"] == "Казань"
    assert draft["profile"]["contact_email"] == "islam@example.com"
    # Short bio from the intro; the full text with the list goes to the "Обо мне" block
    intro = "Люблю понятные API и тесты, которые ловят баги до продакшена."
    assert draft["profile"]["bio"] == intro
    assert draft["about"] == f"{intro}\n- Django и DRF\n- PostgreSQL"
    assert draft["links"] == [
        {"title": "Telegram", "url": "https://t.me/islam_dev"},
        {"title": "GitHub", "url": "https://github.com/islam-dev"},
    ]


def test_experience():
    first, second = parse_lines(RESUME)["experience"]
    assert first == {
        "position": "Senior Python developer",
        "company": "ООО «Ромашка»",
        "location": "Казань",
        "start": "2021-04",
        "end": "",
        "description": "Разработал платёжный сервис на Django и Celery.\n"
        "• Ускорил отчёты в 8 раз за счёт индексов и денормализации.",
    }
    assert second["position"] == "Python developer"
    assert (second["start"], second["end"]) == ("2019-01", "2021-03")
    assert second["description"] == "Бэкенды для интернет-магазинов."


def test_education_and_courses():
    school, course = parse_lines(RESUME)["education"]
    assert school == {
        "institution": "Казанский федеральный университет, Казань",
        "degree": "Бакалавр",
        "field": "Институт ВМиИТ, Программная инженерия",
        "start_year": 0,
        "end_year": 2019,
    }
    assert course["institution"] == "Яндекс Практикум"
    assert course["field"] == "Python-разработчик плюс"
    assert course["degree"] == "Курс"


def test_skills_and_languages():
    draft = parse_lines(RESUME)
    # Each tag is a separate segment; "python" duplicates "Python"
    assert draft["skills"] == ["Python", "Django", "PostgreSQL", "REST API", "Docker"]
    assert draft["languages"] == [
        {"name": "Русский", "level": "native"},
        {"name": "Английский", "level": "B2"},
        {"name": "Немецкий", "level": "A1"},
    ]


def test_without_font_info_position_follows_location_line():
    lines = [
        line("Имя Фамилия"),
        line("Опыт работы"),
        line((L, "Май 2020 —"), (R, "Компания")),
        line((L, "Июнь 2022"), (R, "Москва, company.ru")),
        right("Аналитик"),
        right("Делал отчёты."),
        line("Ключевые навыки"),
    ]
    (job,) = parse_lines(lines)["experience"]
    assert (job["company"], job["location"], job["position"]) == ("Компания", "Москва", "Аналитик")
    assert job["description"] == "Делал отчёты."
