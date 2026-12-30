"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CommerceAdminSnapshot } from "@/lib/commerce/contracts";
import type { CommerceOrder } from "@/lib/commerce/model";
import { api, errorMessage } from "../admin-ui";
import { useReturn } from "../day/use-now";
import type { OrderAction } from "./order-detail";

const ADDRESS = "/api/admin/commerce";
export const shopError = (reason: unknown) =>
  reason instanceof TypeError ? "Die Verbindung ist unterbrochen. Bitte erneut versuchen." : errorMessage(reason);

/**
 * Orders, stock and the state of the shop from the server. Read again after saving the draft and when somebody comes
 * back to the tab. One thing at a time per order or product.
 */
export function useShop(isolated: boolean, saved: string) {
  const [snapshot, setSnapshot] = useState<CommerceAdminSnapshot | null>(null),
    [loading, setLoading] = useState(!isolated),
    [loadError, setLoadError] = useState(""),
    [pending, setPending] = useState<Record<string, string>>({});
  const locks = useRef(new Set<string>()),
    mounted = useRef(true),
    lastSaved = useRef(saved);
  const refresh = useCallback(
    async (signal?: AbortSignal) => {
      if (isolated) return;
      setLoading(true);
      setLoadError("");
      try {
        const result = await api<CommerceAdminSnapshot>(ADDRESS, { signal });
        if (!signal?.aborted && mounted.current) setSnapshot(result);
      } catch (reason) {
        if (!signal?.aborted && mounted.current) setLoadError(shopError(reason));
      } finally {
        if (!signal?.aborted && mounted.current) setLoading(false);
      }
    },
    [isolated],
  );
  useEffect(() => {
    mounted.current = true;
    if (isolated) return;
    const controller = new AbortController();
    void refresh(controller.signal);
    return () => {
      mounted.current = false;
      controller.abort();
    };
  }, [isolated, refresh]);
  useEffect(() => {
    if (lastSaved.current === saved) return;
    lastSaved.current = saved;
    void refresh();
  }, [saved, refresh]);
  useReturn(() => void refresh());

  const once = useCallback(async <Result>(id: string, operation: string, work: () => Promise<Result>) => {
    if (locks.current.has(id)) return undefined;
    locks.current.add(id);
    setPending(previous => ({ ...previous, [id]: operation }));
    try {
      return await work();
    } finally {
      locks.current.delete(id);
      if (mounted.current)
        setPending(previous => {
          const next = { ...previous };
          delete next[id];
          return next;
        });
    }
  }, []);
  /** Sends one step of an order and gives back how the order stands afterwards. */
  const act = useCallback(
    (id: string, action: OrderAction, tracking?: string) =>
      once(id, action, async () => {
        const result = await api<{ orders: CommerceOrder[] }>(ADDRESS, {
          method: "POST",
          body: JSON.stringify({ id, action, ...(action === "fulfill" ? { tracking: tracking ?? "" } : {}) }),
        });
        setSnapshot(previous => (previous ? { ...previous, orders: result.orders } : previous));
        await refresh();
        return result.orders.find(order => order.id === id);
      }),
    [once, refresh],
  );
  const upload = useCallback(
    (productId: string, file: File) =>
      once(productId, "upload", async () => {
        if (!file.size || file.size > 4 * 1024 * 1024)
          throw new Error("Bitte wählen Sie eine ZIP-, PDF- oder Bilddatei bis 4 MB.");
        const form = new FormData();
        form.append("productId", productId);
        form.append("file", file);
        const result = await api<{ filename: string }>(ADDRESS, { method: "PUT", body: form });
        await refresh();
        return result;
      }),
    [once, refresh],
  );
  return { snapshot, loading, loadError, pending, refresh, act, upload };
}

/** Older orders lie in an archive that is searched on the server, page by page. */
export function useArchive(search: string, status: string) {
  const question = `${status}\n${search}`;
  const current = useRef(question);
  current.current = question;
  const [found, setFound] = useState<{ question: string; orders: CommerceOrder[]; more: boolean } | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  // Another search was started meanwhile: that answer belongs to the old one.
  const archive = found?.question === question ? found : null;
  async function load() {
    if (busy) return;
    const last = archive?.orders.at(-1);
    const params = new URLSearchParams({ archive: "1", search: search.trim() });
    if (status !== "all") params.set("status", status);
    if (last) {
      params.set("createdAt", last.createdAt);
      params.set("id", last.id);
    }
    setBusy(true);
    setError("");
    try {
      const result = await api<{ orders: CommerceOrder[]; more: boolean }>(`${ADDRESS}?${params}`);
      if (current.current === question)
        setFound({ question, orders: [...(archive?.orders ?? []), ...result.orders], more: result.more });
    } catch (reason) {
      setError(shopError(reason));
    } finally {
      setBusy(false);
    }
  }
  return { orders: archive?.orders ?? [], asked: Boolean(archive), more: archive?.more ?? true, busy, error, load };
}
