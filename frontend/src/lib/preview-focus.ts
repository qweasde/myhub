"use client";

import { useSyncExternalStore } from "react";

// Which block the builder asked the live preview to show. `nonce` changes on every request,
// so clicking the same block twice scrolls to it again.
type Focus = { id: number; nonce: number } | null;

let focus: Focus = null;
const listeners = new Set<() => void>();

export function focusPreviewBlock(id: number) {
  focus = { id, nonce: (focus?.nonce ?? 0) + 1 };
  listeners.forEach((listener) => listener());
}

export function clearPreviewFocus() {
  focus = null;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function usePreviewFocus(): Focus {
  return useSyncExternalStore(subscribe, () => focus, () => null);
}
