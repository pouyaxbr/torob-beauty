"use client";
import {requestId} from "../../lib/shared/request-id";
import { useSyncExternalStore } from "react";
import { initialInventory } from "../../lib/sport/demo-inventory";
import type {
  InventoryAction,
  InventorySnapshot,
} from "../../lib/sport/inventory-actions";
type State = InventorySnapshot & {
  ready: boolean;
  canEdit: boolean;
  pending: boolean;
  error: string;
};
const initial: State = {
  data: initialInventory,
  revision: -1,
  ready: false,
  canEdit: false,
  pending: false,
  error: "",
};
let snapshot = initial;
let adminKey = "";
let refreshGeneration = 0;
function authHeaders(): Record<string, string> {
  return adminKey ? { authorization: `Bearer ${adminKey}` } : {};
}
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;
function emit(patch: Partial<State>) {
  snapshot = { ...snapshot, ...patch };
  listeners.forEach((fn) => fn());
}
export async function refreshInventory() {
  const generation = ++refreshGeneration;
  try {
    const response = await fetch("/api/inventory", {
      headers: authHeaders(),
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
    const value = await response.json();
    if (!response.ok) throw new Error(value.error);
    if (generation === refreshGeneration && value.revision >= snapshot.revision)
      emit({
        data: value.data,
        revision: value.revision,
        canEdit: value.canEdit,
        ready: true,
        error: "",
      });
  } catch (error) {
    if (generation !== refreshGeneration) return;
    emit({
      ready: false,
      error:
        error instanceof Error ? error.message : "ارتباط با تقویم برقرار نشد.",
    });
  }
}
function onVisible() {
  if (document.visibilityState === "visible") void refreshInventory();
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    void refreshInventory();
    timer = setInterval(onVisible, 5000);
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      clearInterval(timer);
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    }
  };
}
export async function unlockInventory(key: string) {
  const response = await fetch("/api/inventory", {
    headers: { authorization: `Bearer ${key}` },
    cache: "no-store",
  });
  const value = await response.json();
  if (!response.ok || !value.canEdit)
    throw new Error("رمز پنل آزمایشی درست نیست.");
  adminKey = key;
  refreshGeneration++;
  if (value.revision >= snapshot.revision)
    emit({
      data: value.data,
      revision: value.revision,
      canEdit: true,
      ready: true,
      error: "",
    });
}
export async function saveInventory(
  action: InventoryAction,
  revision = snapshot.revision,
) {
  if (!snapshot.ready || !snapshot.canEdit || snapshot.pending)
    throw new Error("تقویم برای ویرایش آماده نیست.");
  const body = JSON.stringify({
    action,
    revision,
    requestId: requestId(),
  });
  emit({ pending: true });
  try {
    let response: Response;
    try {
      response = await fetch("/api/inventory", {
        method: "PATCH",
        headers: { ...authHeaders(), "content-type": "application/json" },
        body,
        signal: AbortSignal.timeout(12000),
      });
    } catch {
      // Retry the same identity: an uncertain response must never repeat a reservation.
      response = await fetch("/api/inventory", {
        method: "PATCH",
        headers: { ...authHeaders(), "content-type": "application/json" },
        body,
        signal: AbortSignal.timeout(12000),
      });
    }
    const value = await response.json();
    if (!response.ok) throw new Error(value.error || "ذخیره انجام نشد.");
    if (value.revision >= snapshot.revision)
      emit({
        data: value.data,
        revision: value.revision,
        ready: true,
        error: "",
      });
  } catch (error) {
    await refreshInventory();
    throw error;
  } finally {
    emit({ pending: false });
  }
}
export function useDemoInventory() {
  const state = useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => initial,
  );
  return {
    ...state,
    save: saveInventory,
    refresh: refreshInventory,
    unlock: unlockInventory,
  };
}
