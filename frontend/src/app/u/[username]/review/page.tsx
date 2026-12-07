import type { Metadata } from "next";
import NextLink from "next/link";
import { ReviewForm } from "@/components/review-form";
import { getPublicProfile } from "@/lib/public-profile";
import { customThemeStyle, THEME_FONTS, THEMES } from "@/lib/themes";
import { cn } from "@/lib/utils";

// The link a specialist sends to clients: /@username/review (rewrite in next.config.ts).
// Dressed in the page's own theme, so the client sees whose review it is.
export const instant = false;

export async function generateMetadata({ params }: PageProps<"/u/[username]/review">): Promise<Metadata> {
  const profile = await getPublicProfile((await params).username);
  const name = profile.display_name || `@${profile.username}`;
  return {
    title: { absolute: `Отзыв: ${name} · MyHub` },
    description: `Оставьте отзыв о работе: ${name}`,
    robots: { index: false },
  };
}

export default async function ReviewPage({ params }: PageProps<"/u/[username]/review">) {
  const profile = await getPublicProfile((await params).username);
  const themeName = profile.theme ?? "minimal";
  const theme = THEMES[themeName];
  const custom = profile.theme_custom;
  const name = profile.display_name || `@${profile.username}`;
  return (
    <div
      data-profile-theme={themeName}
      data-buttons={custom?.buttons || undefined}
      style={customThemeStyle(custom)}
      className={cn(
        "flex min-h-dvh flex-1 flex-col bg-background text-foreground",
        theme.page,
        custom?.font ? THEME_FONTS[custom.font].className : theme.font,
      )}
    >
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-8 px-5 py-12">
        <header className="flex flex-col items-center gap-3 text-center">
          {profile.avatar ? (
            // eslint-disable-next-line @next/next/no-img-element -- served straight from MinIO/S3
            <img src={profile.avatar} alt="" className={cn("size-20 object-cover", theme.avatar)} />
          ) : (
            <div className={cn("flex size-20 items-center justify-center bg-muted text-2xl font-semibold uppercase", theme.avatar)}>
              {(profile.display_name || profile.username)[0]}
            </div>
          )}
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-semibold tracking-tight">Отзыв: {name}</h1>
            {profile.profession && <p className="text-muted-foreground">{profile.profession}</p>}
          </div>
        </header>
        <ReviewForm username={profile.username} cardClassName={theme.card} />
        <NextLink href={`/@${profile.username}`} className="text-center text-sm text-muted-foreground hover:text-foreground">
          Перейти на страницу
        </NextLink>
      </main>
    </div>
  );
}
