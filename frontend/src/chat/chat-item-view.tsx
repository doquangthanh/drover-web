// One transcript entry, VS Code Claude style: your message in a rounded box; answers, thinking and tools on a dotted timeline.
import { memo, useState } from "react";
import { CopyButton } from "./chat-copy-button";
import { formatDuration } from "./chat-logic";
import { Markdown } from "./chat-markdown";
import { PermissionCard } from "./chat-permission-card";
import { ToolCard } from "./chat-tool-card";
import type { ChatItem } from "./chat-types";

/** Models often send Vietnamese (and other) letters with separate accent marks; some fonts draw them apart. Compose first. */
const nfc = (t: string) => t.normalize("NFC");

function Thinking({ text, live }: { text: string; live?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="tl tl-thinking">
      <button className="tl-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <i>{live ? "Thinking…" : "Thought"}</i><span className="tl-caret">{open ? "▾" : "▸"}</span>
      </button>
      {open ? <div className="tl-thinking-text">{nfc(text)}</div> : null}
    </div>
  );
}

export const ChatItemView = memo(function ChatItemView({ chatId, item }: { chatId: string; item: ChatItem }) {
  switch (item.kind) {
    case "user":
      return (
        <div className="msg-user">
          {item.images.length ? (
            <div className="cmsg-images">{item.images.map((im, i) => <img key={i} alt="attached" src={`data:${im.media_type};base64,${im.data}`} />)}</div>
          ) : null}
          {item.text ? <div className="msg-user-text">{nfc(item.text)}</div> : null}
          {item.text ? <CopyButton className="cmsg-copy" text={item.text} /> : null}
        </div>
      );
    case "text":
      return (
        <div className={"tl tl-say" + (item.live ? " live" : "")}>
          <Markdown text={nfc(item.text)} />
          {item.live ? null : <CopyButton className="cmsg-copy" text={item.text} />}
        </div>
      );
    case "thinking": return item.text ? <Thinking text={item.text} live={item.live} /> : null;
    case "tool": return <ToolCard item={item} />;
    case "permission": return <PermissionCard chatId={chatId} item={item} />;
    case "result":
      return item.ok
        ? <div className="turn-end">Done in {formatDuration(item.ms)}{item.cost != null ? ` · $${item.cost.toFixed(4)}` : ""}</div>
        : <div className="notice error">{item.error || "The turn ended with an error."}</div>;
    case "notice": return <div className={"notice " + item.level}>{item.text}</div>;
  }
});
