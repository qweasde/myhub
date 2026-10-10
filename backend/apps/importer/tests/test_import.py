from unittest import mock

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile

from apps.accounts.models import User
from apps.importer import tasks, views
from apps.importer.models import ResumeImport

DRAFT = {
    "profile": {
        "display_name": "Ислам",
        "profession": "Backend developer",
        "bio": "Пишу API.",
        "location": "Казань",
        "website": "not a url",
        "contact_email": "i@example.com",
    },
    "experience": [
        {
            "position": "Developer",
            "company": "Acme",
            "location": "",
            "start": "2022-03",
            "end": "",
            "description": "Django",
        },
        {
            "position": "Broken",
            "company": "NoDate",
            "location": "",
            "start": "",
            "end": "",
            "description": "",
        },
    ],
    "education": [
        {
            "institution": "КФУ",
            "degree": "Бакалавр",
            "field": "ИТ",
            "start_year": 2016,
            "end_year": 0,
        }
    ],
    "languages": [{"name": "English", "level": "B2"}],
    "skills": ["Python", "python", "Django"],
    "projects": [
        {
            "title": "MyCar",
            "description": "Сервис",
            "technologies": ["Vue"],
            "url": "https://github.com/x/mycar",
        }
    ],
    "links": [{"title": "GitHub", "url": "https://github.com/x"}],
    "about": "Пишу API.\n- Django",
}
ALL = ["profile", "about", "experience", "education", "languages", "skills", "projects", "links"]


def pdf(content=b"%PDF-1.7 test"):
    return SimpleUploadedFile("cv.pdf", content, content_type="application/pdf")


@pytest.fixture
def configured(settings):
    settings.ANTHROPIC_API_KEY = "test"


def test_non_hh_pdf_without_ai_is_rejected_with_a_hint(api, settings):
    settings.ANTHROPIC_API_KEY = ""
    response = api.post("/api/v1/me/import/resume", {"file": pdf()})
    assert response.status_code == 400
    assert "hh.ru" in response.json()["file"][0]


def test_hh_pdf_is_parsed_immediately_without_ai(api, settings):
    settings.ANTHROPIC_API_KEY = ""
    with mock.patch.object(views, "parse_hh_resume", return_value=DRAFT):
        response = api.post("/api/v1/me/import/resume", {"file": pdf()})
    assert response.status_code == 202
    assert response.json()["status"] == "done"
    assert response.json()["draft"]["profile"]["display_name"] == "Ислам"


def test_upload_rejects_non_pdf(api, configured):
    assert api.post("/api/v1/me/import/resume", {"file": pdf(b"hello")}).status_code == 400


@pytest.mark.django_db(transaction=True)
def test_parse_and_apply(api, configured):
    run_now = mock.patch.object(tasks.process_resume, "delay", side_effect=tasks.process_resume)
    with mock.patch.object(tasks, "parse_resume", return_value=DRAFT) as parse, run_now:
        response = api.post("/api/v1/me/import/resume", {"file": pdf()})
    assert response.status_code == 202
    parse.assert_called_once()
    job_id = response.json()["id"]

    assert api.get(f"/api/v1/me/import/resume/{job_id}").json()["status"] == "done"
    assert ResumeImport.objects.get(pk=job_id).source is None

    url = f"/api/v1/me/import/resume/{job_id}/apply"
    applied = api.post(url, {"sections": ALL}, format="json").json()
    # The invalid website and the job without a start date are skipped
    assert applied == {
        "profile": 5,
        "about": 1,
        "experience": 1,
        "education": 1,
        "languages": 1,
        "skills": 2,
        "projects": 1,
        "links": 1,
    }
    assert api.get("/api/v1/me/profile").json()["display_name"] == "Ислам"
    assert api.get("/api/v1/me/projects").json()[0]["github_url"] == "https://github.com/x/mycar"

    # Applying again adds nothing new
    again = api.post(url, {"sections": ALL}, format="json").json()
    assert sum(again.values()) == 0


def test_other_users_job_is_hidden(api, configured):
    other = User.objects.create_user(username="other", email="o@example.com", password="x")
    job = ResumeImport.objects.create(profile=other.profile, status="done", draft=DRAFT)
    assert api.get(f"/api/v1/me/import/resume/{job.pk}").status_code == 404
