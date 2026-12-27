"use client";
import { useEffect } from "react";

// الصفحة اتفتحت من إشعار على عنصر معيّن (#rec-… أو #h-…): نستنى لحد ما البيانات توصل، وننزل له وننوّره لحظة
export function useHashScroll(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!/^[a-z0-9_-]{1,80}$/i.test(id)) return;
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.dataset.flash = "on";
    const t = window.setTimeout(() => { delete el.dataset.flash; }, 2600);
    // بنشيل العلامة من الرابط عشان الرجوع للصفحة بعد كده ما ينزلش تاني
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    return () => window.clearTimeout(t);
  }, [ready]);
}
