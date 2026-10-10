import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { api } from "@/lib/api";

const SITE_URL = process.env.SITE_URL ?? "http://localhost:3000";

type Entry = { username: string; updated_at: string };

// The landing page plus every published profile. Rendered per request (profiles change all the
// time, and the backend is not reachable while the frontend image is being built).
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const landing = { url: SITE_URL, changeFrequency: "weekly" as const, priority: 1 };
  try {
    const profiles = await api<Entry[]>("/sitemap");
    return [
      landing,
      ...profiles.map((p) => ({ url: `${SITE_URL}/@${p.username}`, lastModified: p.updated_at, priority: 0.8 })),
    ];
  } catch {
    return [landing];
  }
}
