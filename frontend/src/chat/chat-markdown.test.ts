import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Markdown, safeUrl } from "./chat-markdown";

const html = (text: string) => renderToStaticMarkup(createElement(Markdown, { text }));

describe("chat markdown", () => {
  it("renders code, bold, italic and links", () => {
    const out = html("use `npm test` and **run** it *now* see [docs](https://x.dev)");
    expect(out).toContain('<code class="md-code">npm test</code>');
    expect(out).toContain("<strong>run</strong>");
    expect(out).toContain("<em>now</em>");
    expect(out).toContain('<a href="https://x.dev" target="_blank" rel="noopener noreferrer">docs</a>');
  });
  it("turns a bare URL into a clickable link", () => {
    expect(html("PR: https://github.com/a/b/pull/33")).toContain('<a href="https://github.com/a/b/pull/33" target="_blank"');
  });
  it("never makes a clickable link from javascript:, data: or relative paths", () => {
    for (const t of ["[x](javascript:alert(1))", "[x](data:text/html,hi)", "[x](src/app.ts)"]) {
      expect(html(t)).not.toContain("<a ");
      expect(html(t)).toContain("<span>x</span>");
    }
    expect(safeUrl("mailto:a@b.c")).toBe("mailto:a@b.c");
  });
  it("does not render raw HTML from the text", () => {
    expect(html('<img src=x onerror="alert(1)"> hi')).not.toContain("<img");
  });
  it("renders GFM tables, strikethrough and task lists", () => {
    const out = html("| a | b |\n|---|:-:|\n| 1 | 2 |\n\n~~old~~\n\n- [x] done");
    expect(out).toContain('<div class="md-table"><table>');
    expect(out).toContain("<th>a</th>");
    expect(out).toContain("<del>old</del>");
    expect(out).toContain('type="checkbox"');
  });
  it("shows fenced code with its language and a Copy button, also before the closing fence streams in", () => {
    const out = html("a\n```ts\nconst x = 1;\n```\nb");
    expect(out).toContain('<div class="md-pre"><div class="md-pre-head"><span>ts</span>');
    expect(out).toContain("<pre>const x = 1;</pre>");
    expect(html("```py\nprint(1)")).toContain("<pre>print(1)</pre>");
  });
  it("nests lists and keeps headings and quotes", () => {
    const out = html("## Title\n\n> quoted\n\n- a\n  - b");
    expect(out).toContain("<h2>Title</h2>");
    expect(out).toContain("<blockquote>");
    expect(out).toMatch(/<li>a\s*<ul>\s*<li>b<\/li>/);
  });
  it("empty text renders an empty wrapper", () => { expect(html("")).toBe('<div class="md"></div>'); });
});
