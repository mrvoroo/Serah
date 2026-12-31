import { test, expect, type Page } from "@playwright/test";

// «تعديل من نحن»: إظهار عبد الله، واللينكات، والرقم بكود الدولة، واللي بيظهر للزوار (أرقام وهمية)
type P = { links: { type: string; value: string; label: string; on: boolean }[]; phone: { iso: string; code: string; num: string; on: boolean; wa: boolean; call: boolean } };
type Edit = { abdullah: boolean; people: { ahmad: P; abdullah: P } };
const PH = { iso: "SA", code: "966", num: "", on: false, wa: true, call: true };
async function mock(page: Page, saved: Edit | null, role = "") {
  const st = { saved, saves: 0 };
  const pub = (p: P) => ({ links: p.links.filter((l) => l.on).map(({ type, value, label }) => ({ type, value, label })), phone: p.phone.on ? p.phone : null });
  await page.route(/script\.google\.com\/macros/, (route) => {
    const b = JSON.parse(route.request().postData() || "{}");
    if (b.action === "aboutSave") { st.saves++; st.saved = { abdullah: b.abdullah, people: b.people }; }
    const s = st.saved;
    const data = b.action === "aboutAdmin" || b.action === "aboutSave" ? s : b.action === "aboutInfo" ? s && { ahmad: pub(s.people.ahmad), abdullah: s.abdullah ? pub(s.people.abdullah) : null }
      : b.action === "inbox" ? { unread: 0, messages: [], anns: [], annUnread: 0, ver: "v" } : b.action === "tourGet" ? { progress: { done: [], skipped: [], current: "", hidden: true, welcomed: true } } : [];
    return route.fulfill({ contentType: "application/json", body: JSON.stringify({ ok: true, data }) });
  });
  if (role) await page.addInitScript((r) => { localStorage.setItem("serah_token", "t"); localStorage.setItem("serah_user", JSON.stringify({ user_id: "U1", name: "احمد", role: r, class_id: "", avatar: "" })); }, role);
  return st;
}
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

test("الزائر: الإيميل ولينكد إن ظاهرين من الأول، ومفيش رقم ولا عبد الله (حتى لو الخلفية واقعة)", async ({ page }) => {
  await page.route(/script\.google\.com\/macros/, (r) => r.abort());
  const loaded: string[] = []; page.on("request", (r) => loaded.push(r.url()));
  await page.goto("/Serah/about/");
  const list = page.getByRole("list", { name: /طرق التواصل/ });
  await expect(list.getByRole("link", { name: "الإيميل" })).toHaveAttribute("href", /^mailto:/);
  await expect(list.getByRole("link", { name: "لينكد إن" })).toHaveAttribute("href", /^https:\/\/www\.linkedin\.com\/in\//);
  await expect(page.locator('a[href*="wa.me"], a[href^="tel:"]')).toHaveCount(0);
  expect(await page.content()).not.toMatch(/عبد ?الله|abdullah/i);
  expect(loaded.filter((u) => /abdullah/i.test(u))).toEqual([]);
  await page.goto("/Serah/about/abdullah/");
  await expect(page.getByText("الصفحة دي مش متاحة دلوقتي")).toBeVisible();
  expect(await page.content()).not.toMatch(/عبد ?الله/);
});

test("المطوّر: يحط الرقم مخفي، يظهره، يضيف بورتفوليو، ويظهر عبد الله — والصفحة تتغير", async ({ page }) => {
  const st = await mock(page, null, "superadmin");
  await page.goto("/Serah/admin/about/");
  const me = page.getByRole("region", { name: "م. احمد" });
  await expect(me.getByRole("list", { name: "لينكات م. احمد" }).getByRole("listitem")).toHaveCount(2);
  await me.getByLabel("الرقم", { exact: true }).fill("+966 0500 000 001");
  await expect(me.getByLabel("الرقم", { exact: true })).toHaveValue("500000001");
  await page.getByRole("button", { name: "حفظ" }).click();
  await expect.poll(() => st.saves).toBe(1);
  expect(st.saved!.people.ahmad.phone).toMatchObject({ code: "966", num: "500000001", on: false });
  await noOverflow(page);

  await me.getByRole("switch", { name: "إظهار رقم م. احمد" }).click();
  await expect(me.getByRole("group", { name: "معاينة م. احمد" }).getByRole("link", { name: "واتساب" })).toHaveAttribute("href", "https://wa.me/966500000001");
  await me.getByLabel("الدولة").selectOption("EG");
  await expect(me.getByRole("link", { name: "واتساب" })).toHaveAttribute("href", "https://wa.me/20500000001");
  await me.getByLabel("الدولة").selectOption("SA");
  await me.getByRole("button", { name: "ضيف لينك" }).click();
  await me.getByLabel("اللينك", { exact: true }).last().fill("https://example.com/work");
  await page.getByRole("switch", { name: "إظهار عبدالله" }).click();
  await page.getByRole("button", { name: "حفظ" }).click();
  await expect.poll(() => st.saves).toBe(2);

  await page.goto("/Serah/about/");
  await expect(page.getByRole("link", { name: "شوف شغلي" })).toHaveAttribute("href", "https://example.com/work");
  await expect(page.locator('a[href="tel:+966500000001"]')).toBeVisible();
  await noOverflow(page);
  await page.getByRole("region", { name: "عبد الله" }).getByRole("link", { name: "اعرف عنه أكتر" }).click();
  await expect(page.getByRole("heading", { name: "عبد الله" })).toBeVisible();
  const img = page.getByRole("img", { name: "عبد الله" });
  await expect.poll(() => img.evaluate((e: HTMLImageElement) => e.naturalWidth)).toBeGreaterThan(0);
});

test("شاشة التعديل للمطوّر بس: الأدمن ما يشوفهاش", async ({ page }) => {
  await mock(page, null, "admin");
  await page.goto("/Serah/admin/about/");
  await expect(page).not.toHaveURL(/\/admin\/about/);
  await expect(page.getByRole("heading", { name: "تعديل من نحن" })).toHaveCount(0);
});
