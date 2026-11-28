"use client";
// طريقة تثبيت المنصة على الجهاز (رحلة التعلّم): المنصة تعرف الجهاز والمتصفح لوحدها، وتسأل فقط لو مش عارفة
export type InstallKind = "installed" | "android-prompt" | "desktop-prompt" | "ios-safari" | "ios-other" | "mac-safari" | "android-manual" | "unknown";

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
let deferred: PromptEvent | null = null;
let listening = false;

// يُستدعى مرة واحدة بدري (providers) لأن المتصفح يطلق الحدث مرة عند التحميل
export function listenInstall() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e as PromptEvent; window.dispatchEvent(new Event("serah-install-ready")); });
  window.addEventListener("appinstalled", () => { deferred = null; window.dispatchEvent(new Event("serah-installed")); });
}

export const isStandalone = () => typeof window !== "undefined" && (window.matchMedia?.("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true);

export function installKind(): InstallKind {
  if (typeof window === "undefined") return "unknown";
  if (isStandalone()) return "installed";
  const ua = navigator.userAgent, android = /Android/i.test(ua);
  if (deferred) return android ? "android-prompt" : "desktop-prompt";
  // آيباد الحديث يقول إنه ماك (MacIntel) لكن بشاشة لمس
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (ios) return /CriOS|EdgiOS|FxiOS|OPiOS/.test(ua) ? "ios-other" : "ios-safari";
  if (/Macintosh/.test(ua) && /Version\/\d+.*Safari/.test(ua) && !/Chrome|Chromium|Edg/.test(ua)) return "mac-safari";
  if (android) return "android-manual";
  return "unknown";
}

export async function promptInstall(): Promise<"accepted" | "dismissed" | "unavailable"> {
  if (!deferred) return "unavailable";
  const e = deferred; deferred = null;
  await e.prompt();
  const { outcome } = await e.userChoice;
  return outcome;
}

if (typeof window !== "undefined" && process.env.NODE_ENV !== "production") {
  Object.assign(window, { __install: { kind: installKind } });
}
