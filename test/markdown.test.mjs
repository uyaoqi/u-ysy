import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../public/markdown.js", import.meta.url), "utf8");
const context = {
  URL,
  window: { location: { origin: "https://garden.example" } },
  document: { querySelectorAll: () => [] }
};
vm.runInNewContext(source, context);

test("renders Markdown safely and supports pasted media, formulas, and code", () => {
  const html = context.window.SiteMarkdown.render([
    "# A title",
    "<img src=x onerror=alert(1)>",
    "![photo](https://images.example/photo.jpg)",
    "@[video](https://media.example/clip.mp4)",
    "$\\frac{a}{b}$",
    "```js",
    "alert(1)",
    "```"
  ].join("\n\n"));

  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.doesNotMatch(html, /<img src=x/);
  assert.match(html, /<img loading="lazy" alt="photo"/);
  assert.match(html, /<video controls/);
  assert.match(html, /<mfrac>/);
  assert.match(html, /<pre><code class="language-js">\s*alert\(1\)\s*<\/code><\/pre>/);
});

test("does not turn unsafe Markdown destinations into active links", () => {
  const html = context.window.SiteMarkdown.render("[unsafe](javascript:alert(1))");
  assert.doesNotMatch(html, /<a href=/);
  assert.match(html, /javascript:alert/);
});
