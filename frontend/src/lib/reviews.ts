import type { ReviewStats } from "@/lib/api";

/** Same numbers the backend sends with the public page (average rounded to one decimal). */
export function reviewStats(reviews: { rating: number }[]): ReviewStats {
  if (!reviews.length) return { count: 0, average: null };
  const average = reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;
  return { count: reviews.length, average: Math.round(average * 10) / 10 };
}

const ratingFormat = new Intl.NumberFormat("ru-RU", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** 4.3 -> "4,3" */
export function formatRating(average: number): string {
  return ratingFormat.format(average);
}

/** 1 отзыв, 3 отзыва, 5 отзывов */
export function reviewsCount(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  const word =
    mod10 === 1 && mod100 !== 11 ? "отзыв" : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? "отзыва" : "отзывов";
  return `${count} ${word}`;
}

const dateFormat = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric" });

/** "2026-10-13T…" -> "13 октября 2026 г." */
export function reviewDate(iso: string): string {
  return dateFormat.format(new Date(iso));
}
