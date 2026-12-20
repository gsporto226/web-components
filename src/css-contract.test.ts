// css-contract: the package's CSS is structural only (AGENTS.md "The contract"); the consumer owns the look.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

// Properties the consumer owns. A declaration of any of them in src/ fails.
const owned = /^(color|background(-color|-image)?|font(-family|-size|-weight|-style)?|line-height|letter-spacing|text-transform|text-decoration|border(-(top|right|bottom|left))?(-color|-style)?|border-radius|outline(-color)?|box-shadow|opacity|transition|animation|mask-image|-webkit-mask-image|backdrop-filter|-webkit-backdrop-filter)$/;
// ponytail: legacy files from the Terrafy extraction; they leave when nav/layout.css replaces them. Never add to this list.
const legacy = new Set(["nav/nav.css", "nav/tokens.css"]);

const css = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? css(p) : f.endsWith(".css") ? [p] : [];
});

test("package CSS sets no property the consumer owns", () => {
  const root = join(__dirname);
  const bad = css(root).filter((f) => !legacy.has(f.slice(root.length + 1).replace(/\\/g, "/"))).flatMap((f) =>
    [...readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([\w-]+)\s*:\s*([^;{}]+);/g)]
      .filter(([, prop, value]) => owned.test(prop) && !/^(currentColor|none|transparent|inherit|0)$/.test(value.trim()))
      .map(([decl]) => `${f}: ${decl}`));
  expect(bad).toEqual([]);
});
