import { useEffect, useState } from "react";
import { API_BASE } from "../constants/news.js";

const cache = new Map();
const pending = new Map();

function requestResource(endpoint, briefing) {
  const now = Date.now();
  const day = new Date(now).toDateString();
  const cached = cache.get(endpoint);
  const ttl = briefing ? 60 * 60 * 1000 : 5 * 60 * 1000;
  if (cached && now - cached.time < ttl && (!briefing || cached.day === day)) {
    return Promise.resolve(cached.data);
  }
  // Share in-flight requests, including StrictMode mounts, without cancelling other subscribers.
  if (pending.has(endpoint)) return pending.get(endpoint);
  const request = fetch(API_BASE + endpoint)
    .then(async (response) => {
      if (!response.ok) throw new Error(`News request failed (${response.status})`);
      const data = await response.json();
      if (briefing ? !Array.isArray(data?.sections) : !Array.isArray(data)) {
        throw new Error("Invalid news response");
      }
      cache.set(endpoint, { data, time: Date.now(), day });
      return data;
    })
    .finally(() => pending.delete(endpoint));
  pending.set(endpoint, request);
  return request;
}

export default function useNewsResource(endpoint, briefing = false) {
  const [result, setResult] = useState({ endpoint: null, status: "idle", data: null });
  useEffect(() => {
    if (!endpoint) return;
    let current = true;
    setResult({ endpoint, status: "loading", data: null });
    requestResource(endpoint, briefing).then(
      (data) => { if (current) setResult({ endpoint, status: "success", data }); },
      () => { if (current) setResult({ endpoint, status: "error", data: null }); },
    );
    return () => { current = false; };
  }, [endpoint, briefing]);
  // Never render data from the previous endpoint, even before effect cleanup runs.
  if (!endpoint) return { status: "idle", data: null };
  return result.endpoint === endpoint ? result : { status: "loading", data: null };
}
