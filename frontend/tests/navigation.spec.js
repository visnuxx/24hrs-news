import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { CATEGORY_LABELS, resolvePage, pageMetadata } from "../src/utils/routes.js";

function articles(feed) {
  return CATEGORY_LABELS.map((label, index) => ({
    title: `${feed} ${label} headline`,
    label,
    source: index % 2 ? "Source B" : "Source A",
    pubDate: new Date().toISOString(),
    link: `https://example.com/${feed}/${label.toLowerCase()}`,
    image: "/test-thumbnail.png",
  }));
}

function briefing(feed) {
  return {
    totalArticles: 11, fallback: true,
    sections: [{ number: 1, heading: `${feed} briefing`, summary: "Grouped news summary.", bullets: articles(feed).slice(0, 3).map((item) => ({ ...item, text: item.title })) }],
  };
}

test.beforeEach(async ({ page }) => {
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith("/news/briefing/")) {
      return route.fulfill({ json: briefing(url.pathname.split("/").pop()) });
    }
    if (url.pathname.startsWith("/news/")) {
      return route.fulfill({ json: articles(url.pathname.split("/").pop()) });
    }
    if (url.pathname === "/test-thumbnail.png") {
      return route.fulfill({ contentType: "image/png", body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=", "base64") });
    }
    if (url.pathname.startsWith("/_vercel/") || !["127.0.0.1", "localhost"].includes(url.hostname)) {
      return route.abort();
    }
    return route.continue();
  });
});

const paths = [
  "/", "/tamil-nadu", "/world", "/tamil",
  "/tamil-nadu/briefing", "/world/briefing",
  ...["tamil-nadu", "world"].flatMap((feed) => CATEGORY_LABELS.map((label) => `/${feed}/${label.toLowerCase()}`)),
];

for (const path of paths) {
  test(`direct access, metadata and refresh: ${path}`, async ({ page, request }) => {
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const route = resolvePage(path);
    const seo = pageMetadata(route);
    const response = await request.get(path);
    expect(response.status()).toBe(200);
    const html = await response.text();
    expect(html).toContain(`<title>${seo.title}</title>`);
    expect(html).toContain(`content="${seo.canonical}"`);
    await page.goto(path);
    await expect(page).toHaveTitle(seo.title);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", seo.description);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", seo.canonical);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", seo.title);
    await expect(page.locator('meta[property="og:description"]')).toHaveAttribute("content", seo.description);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", seo.canonical);
    await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute("content", seo.title);
    await expect(page.locator('meta[name="twitter:description"]')).toHaveAttribute("content", seo.description);
    const schema = await page.locator('script[type="application/ld+json"]').textContent();
    expect(JSON.parse(schema)).toMatchObject({ "@type": "WebSite", name: "Briefed", alternateName: "News With AI" });
    if (route.briefing) {
      await expect(page.getByRole("heading", { name: "Today's Briefing" })).toBeVisible();
      await expect(page.getByText(/Grouped news summary/).first()).toBeVisible();
    } else {
      const count = route.category === "All" ? CATEGORY_LABELS.length : 1;
      await expect(page.locator(route.tamil ? ".list-item" : ".news-card")).toHaveCount(count);
    }
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "index, follow");
    await page.reload();
    await expect(page).toHaveTitle(seo.title);
    await expect(page.locator('meta[name="description"]')).toHaveCount(1);
    expect(errors).toEqual([]);
  });
}

test("crawlable links, history, Tamil categories and briefing cache", async ({ page }) => {
  let briefingCalls = 0;
  page.on("request", (request) => { if (request.url().includes("/news/briefing/")) briefingCalls++; });
  await page.goto("/");
  await page.locator('a[href="/world"]').first().click();
  await page.locator('a[href="/world/politics"]').click();
  await expect(page).toHaveURL(/\/world\/politics$/);
  await expect(page.locator('.chip-scroll a[aria-current="page"]')).toContainText("Politics");
  await page.goBack();
  await expect(page).toHaveURL(/\/world$/);
  await page.goForward();
  await expect(page.locator(".news-card")).toHaveCount(1);
  await page.locator('a[href="/world/briefing"]').first().click();
  await expect(page.getByText(/Grouped news summary/).first()).toBeVisible();
  await page.goBack();
  await expect(page).toHaveTitle("World Politics News | Briefed");
  await page.goForward();
  await expect(page.getByText(/Grouped news summary/).first()).toBeVisible();
  expect(briefingCalls).toBe(1);
  await page.locator('a[href="/tamil-nadu"]').first().click();
  await page.getByRole("button", { name: /Filters/ }).click();
  await page.locator('a[href="/tamil"]').click();
  await expect(page).toHaveURL(/\/tamil$/);
  await expect(page.locator(".list-item")).toHaveCount(11);
  await page.locator('a[href="/tamil?category=politics"]').click();
  await expect(page.locator(".list-item")).toHaveCount(1);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, follow");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://www.newswithai.me/tamil");
  await page.goBack();
  await expect(page.locator(".list-item")).toHaveCount(11);
  await page.goBack();
  await expect(page).toHaveURL(/\/tamil-nadu$/);
});

test("search, sources, dark mode and layout remain functional", async ({ page }, testInfo) => {
  await page.goto("/world");
  await expect(page.locator(".news-card")).toHaveCount(11);
  await page.getByRole("button", { name: "Dark", exact: true }).click();
  await page.getByRole("button", { name: /Filters/ }).click();
  await page.getByRole("button", { name: /Source A/ }).click();
  await expect(page.locator(".news-card")).toHaveCount(6);
  await page.getByRole("textbox").fill("Politics");
  await expect(page.locator(".news-card")).toHaveCount(1);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, follow");
  await page.getByRole("button", { name: "List view" }).click();
  await expect(page.locator(".list-item")).toHaveCount(1);
  await page.getByRole("textbox").fill("");
  await page.getByRole("button", { name: "All sources", exact: true }).click();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "index, follow");
  await page.getByRole("button", { name: "Grid view" }).click();
  await page.screenshot({ path: testInfo.outputPath("world-dark.png"), animations: "disabled" });
  await page.reload();
  await expect(page.locator("body")).toHaveClass("dark");
  await page.getByRole("button", { name: "Light", exact: true }).click();
  await expect(page.locator(".news-card")).toHaveCount(11);
  await page.screenshot({ path: testInfo.outputPath("world-light.png"), animations: "disabled" });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

for (const path of ["/missing", "/world/not-a-topic", "/tamil-nadu/nope", "/tamil/briefing", "/world/politics/extra", "/tamil?category=bad"]) {
  test(`invalid page is noindex: ${path}`, async ({ page, request }) => {
    const apiCalls = [];
    page.on("request", (request) => { if (request.url().includes("/news/")) apiCalls.push(request.url()); });
    if (!path.includes("?")) {
      const response = await request.get(path);
      expect(response.status()).toBe(404);
      expect(response.headers()["x-robots-tag"]).toBe("noindex, follow");
      expect(await response.text()).toContain('content="noindex, follow"');
    }
    await page.goto(path);
    await expect(page.getByText("Page not found", { exact: true })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, follow");
    expect(apiCalls).toEqual([]);
  });
}

test("empty category, API errors and empty briefings are noindex", async ({ page }) => {
  await page.route("**/news/international", (route) => route.fulfill({ json: articles("international").filter((item) => item.label !== "Health") }));
  await page.goto("/world/health");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, follow");
  await expect(page.locator('a[href="/world/health"]')).toHaveCount(0);
  await page.route("**/news/tamil", (route) => route.fulfill({ status: 503, body: "Unavailable" }));
  await page.goto("/tamil");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, follow");
  await page.route("**/news/briefing/international", (route) => route.fulfill({ json: { sections: [], totalArticles: 0 } }));
  await page.goto("/world/briefing");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, follow");
});

test("briefing failure is noindex and revisiting can recover", async ({ page }) => {
  let calls = 0;
  await page.route("**/news/briefing/international", (route) => {
    calls++;
    return calls === 1 ? route.fulfill({ status: 503, body: "Unavailable" }) : route.fulfill({ json: briefing("international") });
  });
  await page.goto("/world/briefing");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, follow");
  await page.locator('a[href="/world"]').first().click();
  await page.locator('a[href="/world/briefing"]').first().click();
  await expect(page.getByText("international Politics headline", { exact: true }).first()).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "index, follow");
  expect(calls).toBe(2);
});

test("Tamil and failed late responses cannot replace World", async ({ page }) => {
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  await page.route("**/news/tamil", async (route) => { await gate; await route.fulfill({ status: 503, body: "Late failure" }); });
  const requested = page.waitForRequest("**/news/tamil");
  await page.goto("/tamil");
  await requested;
  await page.locator('a[href="/world"]').first().click();
  await expect(page.locator(".news-card")).toHaveCount(11);
  const response = page.waitForResponse("**/news/tamil");
  release();
  await response;
  await expect(page.locator(".news-card")).toHaveCount(11);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "index, follow");
});

test("late news response cannot replace the selected feed", async ({ page }) => {
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  await page.route("**/news/tamil-nadu", async (route) => { await gate; await route.fulfill({ json: articles("OLD") }); });
  const requested = page.waitForRequest("**/news/tamil-nadu");
  await page.goto("/tamil-nadu");
  await requested;
  await page.locator('a[href="/world"]').first().click();
  await expect(page.locator(".news-card").first()).toContainText("international");
  const response = page.waitForResponse("**/news/tamil-nadu");
  release();
  await response;
  await expect(page.locator(".news-card")).toHaveCount(11);
  await expect(page.getByText("OLD Politics headline", { exact: true })).toHaveCount(0);
  await expect(page).toHaveTitle("World News | Briefed");
});

test("late briefing response cannot replace a different briefing", async ({ page }) => {
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  await page.route("**/news/briefing/tamilNadu", async (route) => { await gate; await route.fulfill({ json: briefing("OLD") }); });
  const requested = page.waitForRequest("**/news/briefing/tamilNadu");
  await page.goto("/tamil-nadu/briefing");
  await requested;
  await page.locator('a[href="/world"]').first().click();
  await page.locator('a[href="/world/briefing"]').first().click();
  await expect(page.getByText("international Politics headline", { exact: true }).first()).toBeVisible();
  const response = page.waitForResponse("**/news/briefing/tamilNadu");
  release();
  await response;
  await expect(page.getByText("OLD Politics headline", { exact: true })).toHaveCount(0);
  await expect(page).toHaveTitle("World Daily News Briefing | Briefed");
});

test("trailing slash, query canonical and static crawler files", async ({ page, request }) => {
  await page.goto("/world/politics/?q=temporary");
  await expect(page).toHaveURL(/\/world\/politics\?q=temporary$/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://www.newswithai.me/world/politics");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, follow");
  const robots = await request.get("/robots.txt");
  expect(await robots.text()).toContain("Sitemap: https://www.newswithai.me/sitemap.xml");
  const sitemap = await request.get("/sitemap.xml");
  const xml = await sitemap.text();
  const urls = await page.evaluate((content) => {
    const document = new DOMParser().parseFromString(content, "application/xml");
    if (document.querySelector("parsererror")) throw new Error("Invalid sitemap XML");
    return Array.from(document.querySelectorAll("loc"), (node) => node.textContent);
  }, xml);
  expect(urls).toHaveLength(5);
  for (const url of urls) {
    const path = new URL(url).pathname;
    expect(resolvePage(path).valid).toBe(true);
    expect(resolvePage(path).category).toBe("All");
    expect(url).not.toContain("?");
  }
  const config = JSON.parse(await readFile(new URL("../vercel.json", import.meta.url), "utf8"));
  expect(config.routes[0]).toEqual({ handle: "filesystem" });
  for (const path of paths.filter((path) => path !== "/")) {
    const rule = config.routes.find((rule) => rule.src && new RegExp(`^${rule.src}$`).test(path));
    const match = new RegExp(`^${rule.src}$`).exec(path);
    expect(rule.dest.replace("$1", match[1])).toBe(`${path}/index.html`);
    expect(rule.status).toBeUndefined();
  }
  const notFound = config.routes.at(-1);
  expect(notFound.status).toBe(404);
  expect(notFound.headers["X-Robots-Tag"]).toContain("noindex");
});
