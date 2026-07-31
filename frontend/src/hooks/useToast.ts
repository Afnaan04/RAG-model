import { useEffect, useState } from "react";

const TOAST_LIMIT = 5;
const TOAST_REMOVE_DELAY = 4000;

type ToasterToast = {
  id: string;
  title?: string;
  description?: string;
  variant?: "default" | "destructive" | "success";
  duration?: number;
};

let count = 0;
const listeners: Array<(state: ToasterToast[]) => void> = [];
let memoryState: ToasterToast[] = [];

function dispatch(toasts: ToasterToast[]): void {
  memoryState = toasts;
  listeners.forEach((l) => l(memoryState));
}

export function toast(props: Omit<ToasterToast, "id">): void {
  const id = String(++count);
  const duration = props.duration ?? TOAST_REMOVE_DELAY;

  const newToasts = [{ ...props, id }, ...memoryState].slice(0, TOAST_LIMIT);
  dispatch(newToasts);

  setTimeout(() => {
    dispatch(memoryState.filter((t) => t.id !== id));
  }, duration);
}

export function useToast(): { toasts: ToasterToast[] } {
  const [toasts, setToasts] = useState<ToasterToast[]>(memoryState);

  useEffect(() => {
    listeners.push(setToasts);
    return () => {
      const index = listeners.indexOf(setToasts);
      if (index > -1) listeners.splice(index, 1);
    };
  }, []);

  return { toasts };
}
