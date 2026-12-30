import { test, expect, type Page } from "@playwright/test";

// SEO + GEO: عناوين ووصف وcanonical وOG للصفحات العامة، وnoindex للحسابات، وrobots/sitemap/llms.txt، وJSON-LD صالح
// (لا يحتاج الباك إند: كلها صفحات عامة أو وسوم في <head>)
const B = "/Serah";
const head = async (page: Page) => ({
  title: await page.title(),
  desc: await page.locator('meta[name="description"]').getAttribute("content"),
  canonical: await page.locator('link[rel="canonical"]').getAttribute("href").catch(() => null),
  robots: await page.locator('meta[name="robots"]').getAttribute("content").catch(() => null),
  ogUrl: await page.locator('meta[property="og:url"]').getAttribute("content"),
  ogImage: await page.locator('meta[property="og:image"]').first().getAttribute("content"),
  lang: await page.locator("html").getAttribute("lang"),
  dir: await page.locator("html").getAttribute("dir"),
});
const ld = async (page: Page) => (await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t));

const PUBLIC = [
  { path: "/", title: /المُنْتَهَى/ },
  { path: "/about/", title: /من نحن/ },
  { path: "/about/ahmad/", title: /أحمد أشرف/ },
  { path: "/privacy/", title: /الخصوصية/ },
];

test.describe("SEO", () => {
  test.skip(({ browserName }) => browserName !== "chromium", "وسوم <head> لا تختلف بين المتصفحات");

  for (const p of PUBLIC) {
    test(`صفحة عامة ${p.path}: عنوان ووصف وcanonical وOG وعربي RTL`, async ({ page }) => {
      await page.goto(B + p.path);
      const h = await head(page);
      expect(h.title).toMatch(p.title);
      expect(h.desc && h.desc.length).toBeGreaterThan(40);
      expect(h.canonical).toBe("https://imuntaha.com" + p.path);
      expect(h.robots ?? "index").not.toContain("noindex");
      expect(h.ogUrl).toBe("https://imuntaha.com" + p.path);
      expect(h.ogImage).toBe("https://imuntaha.com/brand/og.jpg");
      expect(h.lang).toBe("ar");
      expect(h.dir).toBe("rtl");
    });
  }

  for (const path of ["/teacher/login/", "/parent/login/"]) {
    test(`صفحة دخول ${path}: noindex لكن بعنوان واضح`, async ({ page }) => {
      await page.goto(B + path);
      const h = await head(page);
      expect(h.title).toContain("دخول");
      expect(h.robots).toContain("noindex");
    });
  }

  for (const path of ["/kid/", "/kid/quran/", "/teacher/", "/parent/", "/admin/", "/upload/"]) {
    test(`صفحة حساب ${path}: noindex, nofollow`, async ({ page }) => {
      await page.goto(B + path);
      const robots = await page.locator('meta[name="robots"]').getAttribute("content");
      expect(robots).toContain("noindex");
      expect(robots).toContain("nofollow");
    });
  }

  test("JSON-LD: المنظمة والموقع في الرئيسية، وFAQPage في من نحن، وProfilePage للمؤسس", async ({ page }) => {
    await page.goto(B + "/");
    const home = (await ld(page)).flatMap((d) => d["@graph"] ?? [d]);
    expect(home.map((n) => n["@type"])).toEqual(expect.arrayContaining(["EducationalOrganization", "WebSite"]));
    expect(home.find((n) => n["@type"] === "EducationalOrganization").url).toBe("https://imuntaha.com/");
    // نص التعريف ظاهر للقارئ (وليس داخل JSON فقط)
    await expect(page.getByRole("heading", { name: "تعريف بالمنصة" })).toBeVisible();

    await page.goto(B + "/about/");
    const faq = (await ld(page)).find((d) => d["@type"] === "FAQPage");
    expect(faq.mainEntity.length).toBeGreaterThanOrEqual(5);
    // كل سؤال في JSON-LD ظاهر في الصفحة نفسها (شرط جوجل)
    for (const q of faq.mainEntity) await expect(page.getByText(q.name, { exact: true })).toBeVisible();

    await page.goto(B + "/about/ahmad/");
    expect((await ld(page)).some((d) => d["@type"] === "ProfilePage" && d.mainEntity.name === "أحمد أشرف")).toBe(true);
  });

  test("robots.txt وsitemap.xml وllms.txt", async ({ request }) => {
    const robots = await (await request.get(B + "/robots.txt")).text();
    for (const d of ["/kid/", "/teacher/", "/parent/", "/admin/", "/upload/"]) expect(robots).toContain(`Disallow: ${d}`);
    expect(robots).toContain("Allow: /teacher/login/");
    expect(robots).toContain("Sitemap: https://imuntaha.com/sitemap.xml");

    const sitemap = await (await request.get(B + "/sitemap.xml")).text();
    for (const p of PUBLIC) expect(sitemap).toContain(`<loc>https://imuntaha.com${p.path}</loc>`);
    expect(sitemap).not.toContain("abdullah");
    expect(sitemap).not.toMatch(/\/(kid|teacher|parent|admin)\//);

    const llms = await request.get(B + "/llms.txt");
    expect(llms.ok()).toBe(true);
    const txt = await llms.text();
    expect(txt).toMatch(/^# المُنْتَهَى/);
    expect(txt).toContain("https://imuntaha.com/about/");
    expect(txt).not.toMatch(/عبد ?الله|abdullah/i);
  });

  test("بدون NEXT_PUBLIC_GA_ID و NEXT_PUBLIC_CLARITY_ID لا يُحمَّل أي منهما (ولا أخطاء)", async ({ page }) => {
    const hits: string[] = [];
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => { if (/googletagmanager|google-analytics|clarity\.ms/.test(r.url())) hits.push(r.url()); });
    await page.goto(B + "/");
    await page.waitForLoadState("networkidle");
    expect(hits).toEqual([]);
    expect(await page.evaluate(() => "clarity" in window || "gtag" in window)).toBe(false);
    expect(errors).toEqual([]);
  });

  test("Clarity: شاشات الدخول مخفية (data-clarity-mask)", async ({ page }) => {
    await page.goto(B + "/");
    await expect(page.locator('[data-clarity-mask="true"]').filter({ has: page.getByLabel("اكتب كود الفصل") })).toHaveCount(1);
    for (const path of ["/teacher/login/", "/parent/login/"]) {
      await page.goto(B + path);
      expect(await page.locator('[data-clarity-mask="true"] input').count()).toBeGreaterThan(0);
      expect(await page.locator("input").count()).toBe(await page.locator('[data-clarity-mask="true"] input').count());
    }
  });
});
