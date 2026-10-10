"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { LinkIcon } from "@/components/link-icon";
import { Button } from "@/components/ui/button";
import { auth, redirectToProvider } from "@/lib/auth";

/** Providers configured on the server (allauth /config). Empty when OAuth isn't set up. */
export function useAuthProviders() {
  return useQuery({
    queryKey: ["auth", "providers"],
    queryFn: async () => (await auth.config()).data?.socialaccount?.providers ?? [],
    staleTime: Infinity,
  });
}

/** "Continue with GitHub" plus an "or" divider. Renders nothing until GitHub OAuth is configured. */
export function GitHubButton({ label = "Продолжить через GitHub" }: { label?: string }) {
  const { data: providers } = useAuthProviders();
  const [pending, setPending] = useState(false);
  if (!providers?.some((p) => p.id === "github")) return null;

  return (
    <div className="flex flex-col gap-4">
      <Button
        type="button"
        variant="outline"
        className="w-full"
        disabled={pending}
        onClick={() => {
          setPending(true);
          void redirectToProvider("github");
        }}
      >
        <LinkIcon icon="github" />
        {pending ? "Переходим на GitHub…" : label}
      </Button>
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        или по email
        <span className="h-px flex-1 bg-border" />
      </div>
    </div>
  );
}
