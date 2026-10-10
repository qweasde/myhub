import { Suspense } from "react";
import { OAuthCallback } from "./oauth-callback";

export const metadata = { title: "Вход через GitHub" };

export default function OAuthCallbackPage() {
  return (
    <Suspense>
      <OAuthCallback />
    </Suspense>
  );
}
