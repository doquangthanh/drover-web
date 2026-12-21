// Assistant text as GitHub-flavoured Markdown (tables, autolinks, ~~strike~~, task lists, nested lists).
// react-markdown builds React elements (no innerHTML) and ignores raw HTML in the text.
import { memo } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { CopyButton } from "./chat-copy-button";

const SAFE_LINK = /^(https?:\/\/|mailto:)/i;

/** Only web and mail links stay links; anything else (javascript:, relative paths) becomes plain text. */
export const safeUrl = (url: string) => (SAFE_LINK.test(url) ? url : "");

interface HastNode { type: string; value?: string; properties?: { className?: unknown }; children?: HastNode[] }

const textOf = (n: HastNode): string => n.value ?? (n.children ?? []).map(textOf).join("");

function CodeBlock({ lang, text }: { lang: string; text: string }) {
  return (
    <div className="md-pre">
      <div className="md-pre-head"><span>{lang || "text"}</span><CopyButton text={text} /></div>
      <pre>{text}</pre>
    </div>
  );
}

const components: Components = {
  // A fenced block arrives as <pre><code class="language-x">: show it with its language and a Copy button.
  pre: ({ node }) => {
    const code = (node?.children?.[0] ?? { type: "text", value: "" }) as HastNode;
    const cls = Array.isArray(code.properties?.className) ? code.properties.className.map(String) : [];
    const lang = cls.find((c) => c.startsWith("language-"))?.slice(9) ?? "";
    return <CodeBlock lang={lang} text={textOf(code).replace(/\n$/, "")} />;
  },
  code: ({ children }) => <code className="md-code">{children}</code>,
  a: ({ href, children }) => (href ? <a href={href} target="_blank" rel="noopener noreferrer">{children}</a> : <span>{children}</span>),
  table: ({ children }) => <div className="md-table"><table>{children}</table></div>,
};

export const Markdown = memo(function Markdown({ text }: { text: string }) {
  return (
    <div className="md">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components} urlTransform={safeUrl}>{text}</ReactMarkdown>
    </div>
  );
});
