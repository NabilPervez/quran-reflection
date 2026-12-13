import DOMPurify from "dompurify";

// Tafsir arrives as HTML from api.quran.com. Keep the reading structure,
// drop everything else (scripts, styles, event handlers, links, images).
const ALLOWED_TAGS = ["p", "br", "h2", "h3", "h4", "b", "strong", "i", "em", "u", "ul", "ol", "li", "span", "sup", "sub", "blockquote", "div"];

export function sanitizeHtml(html = "") {
  return DOMPurify.sanitize(String(html), { ALLOWED_TAGS, ALLOWED_ATTR: ["lang", "dir"] });
}
