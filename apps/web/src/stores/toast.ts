import { create } from "zustand";

export type ToastKind = "success" | "error" | "warning" | "info";

export interface Toast {
  id: string;
  kind: ToastKind;
  title: string;
  message?: string;
  createdAt: number;
}

interface ToastState {
  toasts: Toast[];
  push: (toast: Omit<Toast, "id" | "createdAt"> & { id?: string }) => string;
  dismiss: (id: string) => void;
}

let counter = 0;

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  push: (toast) => {
    const id = toast.id ?? `toast-${Date.now()}-${counter++}`;
    const entry: Toast = { ...toast, id, createdAt: Date.now() };
    set({ toasts: [...get().toasts.slice(-4), entry] });
    if (typeof window !== "undefined") {
      window.setTimeout(
        () => {
          set({ toasts: get().toasts.filter((item) => item.id !== id) });
        },
        toast.kind === "error" ? 8000 : 5000,
      );
    }
    return id;
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((toast) => toast.id !== id) }),
}));
