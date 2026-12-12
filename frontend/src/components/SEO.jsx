import { useLayoutEffect } from "react";
import { metadataEntries } from "../utils/seo.js";

export default function SEO({ title, description, canonical, noindex = false }) {
  useLayoutEffect(() => {
    document.title = title;
    const meta = (attribute, key, content) => {
      let element = document.head.querySelector(`meta[${attribute}="${key}"]`);
      if (!element) {
        element = document.createElement("meta");
        element.setAttribute(attribute, key);
        document.head.appendChild(element);
      }
      element.content = content;
    };
    metadataEntries({ title, description, canonical, noindex }).forEach((entry) => meta(...entry));
    let link = document.head.querySelector('link[rel="canonical"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "canonical";
      document.head.appendChild(link);
    }
    link.href = canonical;
  }, [title, description, canonical, noindex]);
  return null;
}
