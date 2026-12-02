"use client";
import { useEffect } from "react";

// Pre-Supabase versions kept all data (incl. ID photos) in localStorage, and the old
// next-pwa service worker cached Supabase responses. Remove both from every device.
const LEGACY_KEYS = ["sommarbukt-rentals", "sb_boats", "sb_boat_damages", "sb_terms"];

export default function LegacyCleanup() {
  useEffect(() => {
    try {
      LEGACY_KEYS.forEach(k => localStorage.removeItem(k));
    } catch {}
    navigator.serviceWorker?.getRegistrations()
      .then(regs => regs.forEach(r => r.unregister()))
      .catch(() => {});
    if ("caches" in window) {
      caches.keys().then(keys => keys.forEach(k => caches.delete(k))).catch(() => {});
    }
  }, []);
  return null;
}
