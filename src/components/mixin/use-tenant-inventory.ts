"use client";
import { requestId } from "../../lib/shared/request-id";
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  InventoryAction,
  InventorySnapshot,
} from "../../lib/booking/inventory-actions";
import type { MixinAccount } from "../../lib/booking/mixin-model";
import { initialInventory } from "../../lib/booking/demo-inventory";
export function useTenantInventory() {
  const [state, setState] = useState({
    ...({
      data: { ...initialInventory, venues: [] },
      revision: -1,
    } as InventorySnapshot),
    account: null as MixinAccount | null,
    ready: false,
    canEdit: false,
    pending: false,
    error: "",
  });
  const latest = useRef(state);
  latest.current = state;
  const refresh = useCallback(async () => {
    try {
      const r = await fetch("/api/mixin/inventory", { cache: "no-store" }),
        v = await r.json();
      if (!r.ok) throw Error(v.error);
      setState((old) =>
        v.revision >= old.revision
          ? { ...old, ...v, ready: true, error: "" }
          : old,
      );
    } catch (e) {
      setState((old) => ({
        ...old,
        ready: false,
        error: (e as Error).message,
      }));
    }
  }, []);
  useEffect(() => {
    void refresh();
    const update = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const timer = setInterval(update, 5000);
    window.addEventListener("focus", update);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, [refresh]);
  async function save(
    action: InventoryAction,
    revision = latest.current.revision,
  ) {
    if (latest.current.pending) throw Error("ذخیره قبلی هنوز تمام نشده است.");
    setState((old) => ({ ...old, pending: true }));
    try {
      const body = JSON.stringify({ action, revision, requestId: requestId() });
      let r: Response;
      try {
        r = await fetch("/api/mixin/inventory", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body,
          signal: AbortSignal.timeout(12000),
        });
      } catch {
        r = await fetch("/api/mixin/inventory", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body,
          signal: AbortSignal.timeout(12000),
        });
      }
      const value = await r.json();
      if (!r.ok) throw Error(value.error);
      setState((old) =>
        value.revision >= old.revision
          ? { ...old, ...value, ready: true, error: "" }
          : old,
      );
    } catch (e) {
      await refresh();
      throw e;
    } finally {
      setState((old) => ({ ...old, pending: false }));
    }
  }
  return { ...state, refresh, save, unlock: async (_: string) => {} };
}
