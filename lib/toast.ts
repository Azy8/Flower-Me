import { useSyncExternalStore } from "react";

/**
 * Tiny app-wide toast store (no library): notifications that slide down at the top of the screen.
 * `toast.success(...)` / `toast.error(...)` can be called from anywhere (components, mutation cache).
 * Messages are plain text rendered by React (escaped), so nothing here can inject markup.
 */
export type Toast = {
  id: number;
  tone: "success" | "error";
  text: string;
  /** optional button inside the toast, e.g. "ໄປແທັບອໍເດີ ›" */
  action?: { label: string; onClick: () => void };
};

const MAX = 3;
const DURATION = { success: 3500, error: 6000 };

let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function dismissToast(id: number) {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

function push(tone: Toast["tone"], text: string, action?: Toast["action"]) {
  // The same message twice in a row (double tap, two failing requests) shows once.
  const last = toasts.at(-1);
  if (last?.text === text && last.tone === tone) return;
  const id = nextId++;
  toasts = [...toasts, { id, tone, text, action }].slice(-MAX);
  emit();
  setTimeout(() => dismissToast(id), action ? DURATION.success + 2500 : DURATION[tone]);
}

export const toast = {
  success: (text: string, action?: Toast["action"]) => push("success", text, action),
  error: (text: string) => push("error", text),
};

const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
const EMPTY: Toast[] = [];
export const useToasts = () => useSyncExternalStore(subscribe, () => toasts, () => EMPTY);
