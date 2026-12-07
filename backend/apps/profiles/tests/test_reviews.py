import pytest

from apps.profiles.models import Review

MY_REVIEWS = "/api/v1/me/reviews"
SUBMIT = "/api/v1/profiles/islam/reviews"
PUBLIC = "/api/v1/profiles/islam"

REVIEW = {"author_name": " Ольга ", "rating": 5, "text": "Всё прошло отлично, спасибо!"}


@pytest.fixture
def page(api):
    api.get("/api/v1/me/profile")  # creates the profile
    return api


def test_client_review_waits_for_approval(page, anon):
    assert anon.post(SUBMIT, REVIEW, format="json").status_code == 201

    # Not on the page yet
    public = anon.get(PUBLIC).json()
    assert public["reviews"] == []
    assert public["review_stats"] == {"count": 0, "average": None}

    # The owner sees it and approves it
    [review] = page.get(MY_REVIEWS).json()
    assert review["author_name"] == "Ольга"
    assert review["is_approved"] is False
    assert page.patch(f"{MY_REVIEWS}/{review['id']}", {"is_approved": True}).status_code == 200

    public = anon.get(PUBLIC).json()
    assert [r["text"] for r in public["reviews"]] == [REVIEW["text"]]
    assert public["review_stats"] == {"count": 1, "average": 5.0}


def test_owner_cannot_rewrite_a_review(page, anon):
    anon.post(SUBMIT, REVIEW, format="json")
    review = Review.objects.get()
    page.patch(f"{MY_REVIEWS}/{review.id}", {"text": "Лучший мастер!", "rating": 1}, format="json")
    review.refresh_from_db()
    assert (review.text, review.rating) == (REVIEW["text"], 5)
    # and cannot add one
    assert page.post(MY_REVIEWS, REVIEW, format="json").status_code == 405


def test_average_rating(page, anon, user):
    for rating in (5, 4, 4):
        Review.objects.create(
            profile=user.profile,
            author_name="Клиент",
            rating=rating,
            text="Хорошо",
            is_approved=True,
        )
    assert anon.get(PUBLIC).json()["review_stats"] == {"count": 3, "average": 4.3}


@pytest.mark.parametrize(
    "data",
    [
        {**REVIEW, "rating": 0},
        {**REVIEW, "rating": 6},
        {**REVIEW, "text": "ок"},
        {**REVIEW, "author_name": ""},
    ],
)
def test_invalid_review_is_rejected(page, anon, data):
    assert anon.post(SUBMIT, data, format="json").status_code == 400
    assert not Review.objects.exists()


def test_bot_filling_the_honeypot_is_ignored(page, anon):
    assert anon.post(SUBMIT, {**REVIEW, "website": "http://spam"}, format="json").status_code == 201
    assert not Review.objects.exists()


def test_no_reviews_for_unpublished_pages(page, anon):
    page.patch("/api/v1/me/profile", {"is_published": False}, format="json")
    assert anon.post(SUBMIT, REVIEW, format="json").status_code == 404


def test_reviews_of_others_are_out_of_reach(page, anon, django_user_model):
    other = django_user_model.objects.create_user(
        username="other", email="o@example.com", password="x"
    )
    review = Review.objects.create(
        profile=other.profile, author_name="X", rating=1, text="Чужой отзыв"
    )
    assert page.get(MY_REVIEWS).json() == []
    assert page.patch(f"{MY_REVIEWS}/{review.id}", {"is_approved": True}).status_code == 404
    assert page.delete(f"{MY_REVIEWS}/{review.id}").status_code == 404


def test_submitting_is_rate_limited(page, anon):
    codes = [anon.post(SUBMIT, REVIEW, format="json").status_code for _ in range(6)]
    assert codes == [201] * 5 + [429]  # 5 an hour from one address
