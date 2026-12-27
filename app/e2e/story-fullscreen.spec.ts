import { test, expect, type Page, type Route } from "@playwright/test";

// القصة من يوتيوب على الموبايل: زرار «شاشة كاملة» بتاعنا بيكبّر الفيديو على الشاشة كلها
// (ملء شاشة حقيقي لو المتصفح يقدر، وغطاء على الشاشة كلها لو لأ زي الآيفون)، والفيديو نفسه ما يتحمّلش من الأول.
type Call = { action: string; [k: string]: unknown };
const KID = { user_id: "S1", name: "يوسف", role: "student", class_id: "C1", avatar: "3d:star", gender: "m" };
const EP = { ep_id: "E1", series_id: "H", title: "مين وقّف الفيل؟", description: "", cover: "", publish_at: 1, live: true, kind: "youtube", ref: "aqz-KE-bpKQ", rkey: "" };
const DATA = { series: [{ series_id: "H", title: "حكايات قبل الهلال", hint: "", cover: "", episodes: [EP], next: null }], now: Date.now() };

async function mock(page: Page) {
  await page.route(/script\.google\.com\/macros|localhost:3124\/exec/, (route: Route) => {
    const b = JSON.parse(route.request().postData() || "{}") as Call;
    const data = b.action === "stories" ? DATA
      : b.action === "inbox" ? { unread: 0, messages: [], anns: [], annUnread: 0, ver: "v" }
      : b.action === "me" ? { points: 0, attended: [], rank: 1, total: 1 }
      : b.action === "tourGet" ? { progress: { done: [], skipped: [], current: "", hidden: true, welcomed: true } } : b.action.startsWith("story") ? true : [];
    return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, data }) });
  });
  await page.route(/youtube-nocookie\.com|ytimg\.com/, (r) => r.fulfill({ contentType: "text/html", body: "<body style='margin:0;background:#123'>yt</body>" }));
  await page.addInitScript((u) => { localStorage.setItem("serah_token", "t"); localStorage.setItem("serah_user", JSON.stringify(u)); }, KID);
}

test("القصة: زرار «شاشة كاملة» بيغطي الشاشة كلها، والفيديو بيلف بالعرض لو الموبايل واقف، وبيرجع زي ما كان", async ({ page, isMobile }) => {
  await mock(page);
  await page.goto("/Serah/kid/stories/?e=E1");
  await expect(page.getByTestId("fs-enter")).toHaveCount(0); // قبل التشغيل مفيش زرار
  await page.getByRole("button", { name: `تشغيل ${EP.title}` }).click();
  const frame = page.locator("iframe");
  await expect(frame).toHaveAttribute("src", /youtube-nocookie\.com\/embed\/aqz-KE-bpKQ/);
  // نعلّم الإطار عشان نتأكد إنه نفس العنصر بعد التكبير (الفيديو ما يبدأش من الأول)
  await frame.evaluate((f) => { (f as HTMLIFrameElement & { _mark?: number })._mark = 7; });

  await page.getByTestId("fs-enter").click();
  const box = page.getByTestId("fs-box");
  await expect(box).toHaveAttribute("data-full", "1");
  const vp = page.viewportSize()!;
  const r = (await frame.boundingBox())!;
  // الإطار مالي الشاشة: لو الموبايل واقف بياخد الطول كله (ملفوف ٩٠°)، ولو بالعرض بياخد العرض كله
  if (vp.height > vp.width) {
    expect(Math.round(r.width)).toBeGreaterThanOrEqual(vp.width - 1);
    expect(Math.round(r.height)).toBeGreaterThanOrEqual(vp.height - 1);
  } else {
    expect(Math.round(r.width)).toBeGreaterThanOrEqual(vp.width - 1);
  }
  // مفيش حاجة من الصفحة فوق الفيديو (شريط التنقل تحت مثلًا)
  const top = await page.evaluate(() => { const el = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return el?.closest("[data-testid=fs-box]") ? "box" : el?.tagName; });
  expect(top).toBe("box");
  if (isMobile) expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect(await frame.evaluate((f) => (f as HTMLIFrameElement & { _mark?: number })._mark)).toBe(7);

  await page.getByTestId("fs-exit").click();
  await expect(box).not.toHaveAttribute("data-full", "1");
  await expect(page.getByTestId("fs-enter")).toBeVisible();
  expect(await frame.evaluate((f) => (f as HTMLIFrameElement & { _mark?: number })._mark)).toBe(7);
  expect(await page.evaluate(() => document.fullscreenElement)).toBeNull();
});
