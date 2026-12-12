import { matchRoutes } from "react-router-dom";

export const SITE_URL = "https://www.newswithai.me";
export const CATEGORY_LABELS = [
  "Politics", "Business", "Technology", "Sports", "Crime", "Entertainment",
  "Health", "Climate", "World", "Conflict", "News",
];

export const PUBLIC_PATHS = [
  "/", "/tamil-nadu", "/world", "/tamil", "/tamil-nadu/briefing", "/world/briefing",
  ...["tamil-nadu", "world"].flatMap((feed) => CATEGORY_LABELS.map((label) => `/${feed}/${label.toLowerCase()}`)),
];

const routes = [
  { path: "/", feedKey: "tamil-nadu" },
  { path: "/tamil", feedKey: "tamil-nadu", tamil: true },
  ...["tamil-nadu", "world"].flatMap((slug) => {
    const feedKey = slug === "world" ? "international" : slug;
    return [
      { path: `/${slug}`, feedKey },
      { path: `/${slug}/briefing`, feedKey, briefing: true },
      { path: `/${slug}/:category`, feedKey },
    ];
  }),
].map((route) => ({ ...route, caseSensitive: true }));

export function feedPath(feedKey) {
  return feedKey === "international" ? "/world" : `/${feedKey}`;
}

export function categoryPath(feedKey, label, tamil = false) {
  const base = tamil ? "/tamil" : feedPath(feedKey);
  if (label === "All") return base;
  const slug = label.toLowerCase();
  return tamil ? `${base}?category=${encodeURIComponent(slug)}` : `${base}/${slug}`;
}

export function resolvePage(pathname, search = "") {
  const match = matchRoutes(routes, pathname)?.[0];
  if (!match) return { valid: false, path: pathname };
  const { feedKey, tamil = false, briefing = false } = match.route;
  const slug = match.params.category ?? (tamil ? new URLSearchParams(search).get("category") : null);
  const category = slug == null ? "All" : CATEGORY_LABELS.find((label) => label.toLowerCase() === slug);
  if (!category) return { valid: false, path: pathname };
  return {
    valid: true, feedKey, tamil, category, briefing,
    path: pathname.replace(/\/+$/, "") || "/",
    endpoint: tamil ? "/news/tamil" : `/news/${feedKey}`,
  };
}

export function pageMetadata(page) {
  if (!page.valid) return {
    title: "Page Not Found | Briefed",
    description: "This news page could not be found. Browse the latest Tamil Nadu and world headlines on Briefed.",
    canonical: SITE_URL + page.path,
  };
  const region = page.tamil ? "Tamil-Language" : page.feedKey === "international" ? "World" : "Tamil Nadu";
  let title = `${region} News | Briefed`;
  let description = `Read the latest ${region.toLowerCase()} news on Briefed. Browse recent headlines from multiple sources by topic and explore daily briefings.`;
  if (page.path === "/") {
    title = "Briefed | AI-Powered Daily News Summaries";
    description = "Stay informed with Briefed: daily news and AI-powered briefings covering Tamil Nadu, India and the world, including technology and business.";
  } else if (page.briefing) {
    title = `${region} Daily News Briefing | Briefed`;
    description = `Catch up on ${region.toLowerCase()} news with Briefed's daily briefing: grouped stories and concise summaries, with a keyword fallback when AI is unavailable.`;
  } else if (page.category !== "All") {
    title = `${region} ${page.category} News | Briefed`;
    description = `Explore the latest ${page.category.toLowerCase()} news from ${page.tamil ? "Tamil-language sources" : region} on Briefed. Read recent headlines and follow links to original reporting.`;
  }
  return {
    title, description,
    // The homepage preserves the original default feed; consolidate its duplicate content.
    canonical: SITE_URL + (page.path === "/" ? "/tamil-nadu" : page.path),
  };
}
