import { describe, expect, it, vi } from "vitest";

import { escapeHtml, pageHtml } from "../src/core/html.js";

vi.setConfig({ testTimeout: 5000 });

const html = pageHtml({
  cspSource: "https://webview.test",
  nonce: "abc123",
  scriptUri: "https://webview.test/webview.js",
  styleUri: "https://webview.test/webview.css",
  title: "<my & 'folder'>",
});

describe("pageHtml", () => {
  it("lets only the nonced script run", () => {
    expect(html).toContain("script-src 'nonce-abc123'");
    expect(html).toContain(
      '<script type="module" nonce="abc123" src="https://webview.test/webview.js">',
    );
  });

  it("links the stylesheet and the mount point", () => {
    expect(html).toContain('href="https://webview.test/webview.css"');
    expect(html).toContain('<div id="root"></div>');
  });

  it("writes the title escaped", () => {
    expect(html).toContain("<title>&lt;my &amp; &#39;folder&#39;&gt;</title>");
  });
});

describe("escapeHtml", () => {
  it("escapes every markup character", () => {
    expect(escapeHtml(`a"b&c'd<e>f`)).toBe("a&quot;b&amp;c&#39;d&lt;e&gt;f");
  });
});
