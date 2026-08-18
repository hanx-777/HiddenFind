import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";

async function readStaticFile(path: string): Promise<string> {
  return readFile(resolve(process.cwd(), path), "utf8");
}

describe("HiddenFind's warm editorial visual system", () => {
  test("defines the offline popup palette, typography, accessible controls, and motion fallback", async () => {
    const css = await readStaticFile("static/popup.css");

    expect(css).toContain("--hf-paper: #f7f3ea");
    expect(css).toContain("--hf-accent: #b55334");
    expect(css).toContain('"Iowan Old Style"');
    expect(css).toContain('"Avenir Next"');
    expect(css).toContain("min-height: 44px");
    expect(css).toContain("@media (prefers-color-scheme: dark)");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).not.toMatch(/https?:\/\//i);
  });

  test("uses a coherent warm highlight treatment in light and dark page themes", async () => {
    const css = await readStaticFile("static/content.css");

    expect(css).toContain("rgba(229, 182, 104, 0.48)");
    expect(css).toContain("rgba(181, 83, 52, 0.66)");
    expect(css).toContain("@media (prefers-color-scheme: dark)");
  });

  test("uses a downward chevron rather than a checkmark in the original icon master", async () => {
    const icon = await readStaticFile("design/hiddenfind-icon.svg");

    expect(icon).toContain('d="M39 45 L54 60 L69 45"');
  });
});
