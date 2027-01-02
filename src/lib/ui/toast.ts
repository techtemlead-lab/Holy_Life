export type ToastVariant = "success" | "error" | "warning" | "info";

export type ToastOptions = {
  id?: string;
  title?: string;
  duration?: number;
};

export type ToastItem = {
  id: string;
  variant: ToastVariant;
  title: string;
  message: string;
  duration: number;
  createdAt: number;
};

type ToastListener = (items: ToastItem[]) => void;

const DEFAULT_TITLES: Record<ToastVariant, string> = {
  success: "Success",
  error: "Action failed",
  warning: "Heads up",
  info: "Notice",
};

const DEFAULT_DURATIONS: Record<ToastVariant, number> = {
  success: 4500,
  error: 6000,
  warning: 5500,
  info: 4500,
};

const MAX_TOASTS = 5;
const DEDUPE_WINDOW_MS = 900;

let toasts: ToastItem[] = [];
const listeners = new Set<ToastListener>();
let sequence = 0;

function emit() {
  const snapshot = toasts;
  for (const listener of listeners) {
    listener(snapshot);
  }
}

export function subscribeToasts(listener: ToastListener): () => void {
  listeners.add(listener);
  listener(toasts);
  return () => {
    listeners.delete(listener);
  };
}

export function dismissToast(id?: string): void {
  if (!id) {
    if (toasts.length === 0) return;
    toasts = [];
    emit();
    return;
  }
  const next = toasts.filter((item) => item.id !== id);
  if (next.length !== toasts.length) {
    toasts = next;
    emit();
  }
}

function pushToast(variant: ToastVariant, message: string, options: ToastOptions = {}): string {
  const cleanMessage = String(message ?? "").trim();
  if (!cleanMessage) return "";

  const now = Date.now();
  const duplicate = toasts.find(
    (item) =>
      item.variant === variant &&
      item.message === cleanMessage &&
      now - item.createdAt < DEDUPE_WINDOW_MS,
  );
  if (duplicate) return duplicate.id;

  const id = options.id ?? `hl-toast-${now}-${++sequence}`;
  const item: ToastItem = {
    id,
    variant,
    title: options.title?.trim() || DEFAULT_TITLES[variant],
    message: cleanMessage,
    duration: options.duration ?? DEFAULT_DURATIONS[variant],
    createdAt: now,
  };

  toasts = [item, ...toasts.filter((existing) => existing.id !== id)].slice(0, MAX_TOASTS);
  emit();
  return id;
}

export const toast = {
  success: (message: string, options?: ToastOptions) => pushToast("success", message, options),
  error: (message: string, options?: ToastOptions) => pushToast("error", message, options),
  warning: (message: string, options?: ToastOptions) => pushToast("warning", message, options),
  info: (message: string, options?: ToastOptions) => pushToast("info", message, options),
  dismiss: dismissToast,
};
