import type { Metadata } from "next";
import { Suspense } from "react";
import { OnboardingWizard } from "@/components/onboarding/wizard";

export const metadata: Metadata = { title: "Создать страницу" };

export default function StartPage() {
  return (
    <Suspense>
      <OnboardingWizard />
    </Suspense>
  );
}
