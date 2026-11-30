import sharp from "sharp";
import type { ProfileViewData } from "@/components/profile-view";
import { api, ApiError } from "@/lib/api";

// "Сохранить контакт" on the public page: a vCard 3.0 file, which iOS and Android open
// straight in the contacts app. Served at /@username/contact.vcf via the rewrite in next.config.ts.

async function getProfile(username: string): Promise<ProfileViewData | null> {
  try {
    return await api<ProfileViewData>(`/profiles/${encodeURIComponent(username)}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

// Text values escape backslashes, commas, semicolons and line breaks (RFC 2426)
const text = (value: string) => value.replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\r?\n/g, "\\n");

// Lines longer than 75 octets are folded: CRLF + a space (RFC 2425). Folding by characters
// is simpler and the photo, the only long line, is ASCII.
const fold = (line: string) => line.match(/.{1,74}/g)!.join("\r\n ");

// The avatar is a WebP, which contacts apps don't read: a small JPEG instead. A failure
// (storage down, odd file) just leaves the contact without a photo.
async function photo(url: string | null | undefined): Promise<string | null> {
  if (!url) return null;
  try {
    const absolute = url.startsWith("/") ? `${process.env.BACKEND_URL ?? "http://localhost:8000"}${url}` : url;
    const res = await fetch(absolute, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return null;
    const jpeg = await sharp(Buffer.from(await res.arrayBuffer())).resize(256, 256).jpeg({ quality: 80 }).toBuffer();
    return jpeg.toString("base64");
  } catch {
    return null;
  }
}

async function buildVCard(profile: ProfileViewData, pageUrl: string): Promise<string> {
  const name = profile.display_name || `@${profile.username}`;
  // "Анна Смирнова" -> family "Смирнова", given "Анна"; a single word is the given name
  const [given, ...family] = (profile.display_name || profile.username).trim().split(/\s+/);
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `FN:${text(name)}`,
    `N:${text(family.join(" "))};${text(given)};;;`,
  ];
  if (profile.profession) lines.push(`TITLE:${text(profile.profession)}`);
  if (profile.phone) lines.push(`TEL;TYPE=CELL,VOICE:${profile.phone}`);
  if (profile.whatsapp && profile.whatsapp !== profile.phone) lines.push(`TEL;TYPE=CELL:${profile.whatsapp}`);
  if (profile.contact_email) lines.push(`EMAIL;TYPE=INTERNET:${text(profile.contact_email)}`);
  if (profile.telegram) lines.push(`X-SOCIALPROFILE;TYPE=telegram:https://t.me/${profile.telegram}`);
  if (profile.address) lines.push(`ADR;TYPE=WORK:;;${text(profile.address)};;;;`);
  if (profile.booking_url) lines.push(`URL;TYPE=booking:${profile.booking_url}`);
  lines.push(`URL:${pageUrl}`);
  // Where the contact came from, for the person who saved it months later
  lines.push(`NOTE:${text(`Страница на MyHub: ${pageUrl}`)}`);
  const jpeg = await photo(profile.avatar);
  if (jpeg) lines.push(fold(`PHOTO;ENCODING=b;TYPE=JPEG:${jpeg}`));
  lines.push("END:VCARD");
  return lines.join("\r\n") + "\r\n";
}

export async function GET(_request: Request, { params }: RouteContext<"/u/[username]/contact.vcf">) {
  const profile = await getProfile((await params).username);
  if (!profile) return new Response("Профиль не найден", { status: 404 });

  const url = `${process.env.SITE_URL ?? "http://localhost:3000"}/@${profile.username}`;
  const name = profile.display_name || profile.username;
  return new Response(await buildVCard(profile, url), {
    headers: {
      "Content-Type": "text/vcard; charset=utf-8",
      // RFC 5987 so a Cyrillic file name survives
      "Content-Disposition": `attachment; filename="${profile.username}.vcf"; filename*=UTF-8''${encodeURIComponent(`${name}.vcf`)}`,
      "Cache-Control": "private, no-store",
    },
  });
}
