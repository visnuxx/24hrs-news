export function metadataEntries({ title, description, canonical, noindex = false }) {
  return [
    ["name", "description", description],
    ["name", "robots", noindex ? "noindex, follow" : "index, follow"],
    ["property", "og:title", title],
    ["property", "og:description", description],
    ["property", "og:url", canonical],
    ["property", "og:type", "website"],
    ["property", "og:site_name", "Briefed"],
    ["name", "twitter:card", "summary"],
    ["name", "twitter:title", title],
    ["name", "twitter:description", description],
    ["name", "twitter:url", canonical],
  ];
}
