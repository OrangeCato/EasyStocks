import { useEffect, useState } from "react";
import { apiGet } from "./api";

const cacheKey = "easystocks.market.v1";
const maxAge = 24 * 60 * 60 * 1000;

function readSnapshot(snapshot) {
  const age = Date.now() - Date.parse(snapshot?.timestamp);
  if (!(age >= 0 && age < maxAge) || !snapshot.global?.total_market_cap ||
      !Array.isArray(snapshot.listings) || !snapshot.listings.length) {
    return null;
  }
  return snapshot;
}

function readCache() {
  try {
    return readSnapshot(JSON.parse(localStorage.getItem(cacheKey)));
  } catch {
    return null;
  }
}

export function useMarket() {
  const [market, setMarket] = useState(readCache);
  const [status, setStatus] = useState("refreshing");

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function loadSnapshot() {
      try {
        const response = await fetch("/market-snapshot.json", { signal });
        if (!response.ok) return;
        const snapshot = readSnapshot(await response.json());
        if (!snapshot || signal.aborted) return;
        setMarket(current => !current || current.timestamp < snapshot.timestamp
          ? snapshot : current);
      } catch {
        // A missing snapshot must not block live data.
      }
    }

    async function refresh() {
      setStatus("refreshing");
      try {
        const [global, listings] = await Promise.all([
          apiGet("/api/global", signal),
          apiGet("/api/listings?limit=200", signal),
        ]);
        if (signal.aborted) return;
        const snapshot = readSnapshot({
          global,
          listings: listings.data,
          timestamp: global.last_updated,
        });
        if (!snapshot) throw new Error("Missing or outdated market data");
        setMarket(snapshot);
        setStatus("live");
        try {
          localStorage.setItem(cacheKey, JSON.stringify(snapshot));
        } catch {
          // Private browsing and storage limits can prevent caching.
        }
      } catch {
        if (!signal.aborted) setStatus("unavailable");
      }
    }

    loadSnapshot();
    refresh();
    const interval = setInterval(refresh, 300_000);
    return () => {
      controller.abort();
      clearInterval(interval);
    };
  }, []);

  return { market, status };
}
