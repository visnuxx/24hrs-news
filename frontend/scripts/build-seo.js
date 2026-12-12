import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse, parseFragment, serialize } from "parse5";
import { PUBLIC_PATHS, resolvePage, pageMetadata } from "../src/utils/routes.js";
import { metadataEntries } from "../src/utils/seo.js";

const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const template = await readFile(join(dist, "index.html"), "utf8");

function pageHtml(metadata) {
  const document = parse(template);
  const html = document.childNodes.find((node) => node.tagName === "html");
  const head = html.childNodes.find((node) => node.tagName === "head");
  const attr = (node, name) => node.attrs?.find((entry) => entry.name === name)?.value;
  const element = (tag, attribute, value) => {
    let node = head.childNodes.find((item) => item.tagName === tag && (!attribute || attr(item, attribute) === value));
    if (!node) {
      node = parseFragment(`<${tag}></${tag}>`).childNodes[0];
      node.parentNode = head;
      head.childNodes.push(node);
      if (attribute) node.attrs.push({ name: attribute, value });
    }
    return node;
  };
  const setAttr = (node, name, value) => {
    const existing = node.attrs.find((entry) => entry.name === name);
    if (existing) existing.value = value;
    else node.attrs.push({ name, value });
  };
  const title = element("title");
  title.childNodes = [{ nodeName: "#text", value: metadata.title, parentNode: title }];
  for (const [attribute, name, content] of metadataEntries(metadata)) {
    setAttr(element("meta", attribute, name), "content", content);
  }
  setAttr(element("link", "rel", "canonical"), "href", metadata.canonical);
  return serialize(document);
}

// Generate only HTML metadata shells. News stays live; builds never contact the API or Gemini.
for (const path of PUBLIC_PATHS) {
  const destination = join(dist, path.slice(1), "index.html");
  await mkdir(dirname(destination), { recursive: true });
  await writeFile(destination, pageHtml(pageMetadata(resolvePage(path))));
}
await writeFile(join(dist, "404.html"), pageHtml({
  ...pageMetadata({ valid: false, path: "/404" }), noindex: true,
}));
console.log(`Generated metadata for ${PUBLIC_PATHS.length} routes and a noindex 404 page.`);
