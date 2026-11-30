import { describe, expect, it } from "vitest";
import { escapeHtml, renderMarkdown } from "../lib/markdown";
import { wrapLines } from "../lib/shareCard";

describe("renderMarkdown", () => {
  it("escapes raw HTML before anything else", () => {
    const html = renderMarkdown('<img src=x onerror="alert(1)"> <script>alert(2)</script>');
    expect(html).not.toContain("<img");
    expect(html).not.toContain("<script");
    expect(html).toContain("&lt;script&gt;");
  });
  it("renders bold, italic, breaks and lists", () => {
    expect(renderMarkdown("**hi** and *there*")).toBe("<p><strong>hi</strong> and <em>there</em></p>");
    expect(renderMarkdown("a\nb")).toBe("<p>a<br>b</p>");
    expect(renderMarkdown("- one\n- two\n\n1. x\n2. y")).toBe("<ul><li>one</li><li>two</li></ul><ol><li>x</li><li>y</li></ol>");
  });
  it("allows https links only and cannot break out of the attribute", () => {
    expect(renderMarkdown("[ok](https://example.com/a?b=1&c=2)")).toContain('<a href="https://example.com/a?b=1&amp;c=2" target="_blank" rel="noopener noreferrer">ok</a>');
    expect(renderMarkdown("[bad](javascript:alert(1))")).not.toContain("<a");
    expect(renderMarkdown("[bad](http://example.com)")).not.toContain("<a");
    const evil = renderMarkdown('[x](https://e.com/"onmouseover="alert(1))');
    expect(evil).not.toContain('"onmouseover');
    expect(evil.match(/<a /g)?.length ?? 0).toBeLessThanOrEqual(1);
    expect(evil).toContain("&quot;onmouseover");
  });
  it("escapeHtml covers quotes", () => {
    expect(escapeHtml(`<a href="x">'&`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;&amp;");
  });
});

describe("wrapLines", () => {
  const measure = (s: string) => s.length * 10;
  it("wraps greedily and truncates with an ellipsis", () => {
    expect(wrapLines(measure, "aa bb cc dd", 50)).toEqual(["aa bb", "cc dd"]);
    expect(wrapLines(measure, "aa bb cc dd ee ff", 50, 2)).toEqual(["aa bb", "cc dd…"]);
  });
});
