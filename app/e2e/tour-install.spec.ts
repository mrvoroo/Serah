import { test, expect, type Page } from "@playwright/test";
// الاختبار ده عايز الرحلة شغالة (في الاختبارات الآلية بتبقى مقفولة إلا بالعلامة دي)
test.beforeEach(async ({ page }) => { await page.addInitScript(() => localStorage.setItem("serah_tour_e2e", "1")); });

// كشف طريقة تثبيت المنصة حسب الجهاز والمتصفح (رحلة التعلّم)
const UA = {
  iphoneSafari: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1",
  iphoneChrome: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/122.0.6261.89 Mobile/15E148 Safari/604.1",
  macSafari: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15",
  android: "Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/24.0 Chrome/117.0.0.0 Mobile Safari/537.36",
  chromeWin: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
  firefox: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:125.0) Gecko/20100101 Firefox/125.0",
};

async function kind(page: Page, opts: { touch?: number; platform?: string; standalone?: boolean; prompt?: boolean } = {}) {
  await page.addInitScript((o) => {
    if (o.touch !== undefined) Object.defineProperty(navigator, "maxTouchPoints", { get: () => o.touch });
    if (o.platform) Object.defineProperty(navigator, "platform", { get: () => o.platform });
    if (o.standalone) { const mm = window.matchMedia.bind(window); window.matchMedia = (q: string) => (q.includes("standalone") ? ({ matches: true, media: q, addEventListener() {}, removeEventListener() {} } as unknown as MediaQueryList) : mm(q)); }
  }, opts);
  await page.goto("/Serah/privacy/");
  await page.waitForFunction(() => !!(window as unknown as { __install?: unknown }).__install);
  if (opts.prompt) await page.evaluate(() => { const e = new Event("beforeinstallprompt"); Object.assign(e, { prompt: () => Promise.resolve(), userChoice: Promise.resolve({ outcome: "accepted" }) }); window.dispatchEvent(e); });
  return page.evaluate(() => (window as unknown as { __install: { kind: () => string } }).__install.kind());
}

test.describe("كشف التثبيت", () => {
  test.describe("آيفون سفاري", () => { test.use({ userAgent: UA.iphoneSafari }); test("ios-safari", async ({ page }) => expect(await kind(page, { touch: 5, platform: "iPhone" })).toBe("ios-safari")); });
  test.describe("آيفون كروم", () => { test.use({ userAgent: UA.iphoneChrome }); test("ios-other", async ({ page }) => expect(await kind(page, { touch: 5, platform: "iPhone" })).toBe("ios-other")); });
  test.describe("آيباد يقول إنه ماك", () => { test.use({ userAgent: UA.macSafari }); test("ios-safari", async ({ page }) => expect(await kind(page, { touch: 5, platform: "MacIntel" })).toBe("ios-safari")); });
  test.describe("ماك سفاري", () => { test.use({ userAgent: UA.macSafari }); test("mac-safari", async ({ page }) => expect(await kind(page, { touch: 0, platform: "MacIntel" })).toBe("mac-safari")); });
  test.describe("أندرويد بدون prompt", () => { test.use({ userAgent: UA.android }); test("android-manual", async ({ page }) => expect(await kind(page, { touch: 5, platform: "Linux armv8l" })).toBe("android-manual")); });
  test.describe("أندرويد مع prompt", () => { test.use({ userAgent: UA.android }); test("android-prompt", async ({ page }) => expect(await kind(page, { touch: 5, platform: "Linux armv8l", prompt: true })).toBe("android-prompt")); });
  test.describe("فايرفوكس كمبيوتر", () => { test.use({ userAgent: UA.firefox }); test("unknown", async ({ page }) => expect(await kind(page, { touch: 0, platform: "Win32" })).toBe("unknown")); });
  test.describe("كروم كمبيوتر", () => { test.use({ userAgent: UA.chromeWin }); test("مع prompt", async ({ page }) => expect(await kind(page, { touch: 0, platform: "Win32", prompt: true })).toBe("desktop-prompt")); });
  test("متثبتة", async ({ page }) => expect(await kind(page, { standalone: true })).toBe("installed"));
});
