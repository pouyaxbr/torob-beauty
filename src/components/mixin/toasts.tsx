"use client";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import Icon from "../discovery/icon";
type Tone = "success" | "error";
const Context = createContext<(text: string, tone?: Tone) => void>(() => {});
export const useToast = () => useContext(Context);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{
      text: string;
      tone: Tone;
      id: number;
    } | null>(null),
    [host, setHost] = useState<HTMLElement | null>(null),
    ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!toast) return;
    const syncHost = () => {
      const dialogs = [
        ...document.querySelectorAll<HTMLDialogElement>("dialog:modal"),
      ];
      const target = dialogs[dialogs.length - 1] ?? document.body;
      setHost((current) => (current === target ? current : target));
    };
    syncHost();
    const observer = new MutationObserver(syncHost);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["open"],
    });
    const timer = setTimeout(() => setToast(null), 8000);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, [toast]);
  useEffect(() => {
    if (!toast || !host) return;
    const element = ref.current;
    try {
      element?.showPopover?.();
    } catch {}
    return () => {
      try {
        element?.hidePopover?.();
      } catch {}
    };
  }, [toast, host]);
  return (
    <Context.Provider
      value={(text, tone = "success") => {
        setHost(null);
        setToast({ text, tone, id: Date.now() });
      }}
    >
      {children}
      {toast &&
        host &&
        createPortal(
          <div
            ref={ref}
            popover="manual"
            className={"mx-toast " + toast.tone}
            role={toast.tone === "error" ? "alert" : "status"}
            dir="rtl"
            onClick={(event) => event.stopPropagation()}
            onPointerDown={(event) => event.stopPropagation()}
          >
            <Icon
              name={toast.tone === "error" ? "alert" : "success"}
              size={20}
            />
            <span>{toast.text}</span>
            <button
              type="button"
              aria-label="بستن پیام"
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                setToast(null);
              }}
            >
              <Icon name="close" size={17} />
            </button>
          </div>,
          host,
        )}
    </Context.Provider>
  );
}
