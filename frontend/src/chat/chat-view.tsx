import { useEffect } from "react";
import { ChevronDown, Folder, SquarePen } from "lucide-react";
import { hooks } from "../actions/feature-hooks";
import { useContextMenu } from "../core/context-menu-store";
import { shortPath } from "../core/format";
import { useStore } from "../core/store";
import { machineAlias } from "../core/store-derive";
import { KindIcon } from "../ui/atoms/kind-icon";
import { StateMark } from "../ui/atoms/state-mark";
import { chatActions, loadHistory } from "./chat-actions";
import { ChatComposer } from "./chat-composer";
import { useChats } from "./chat-store";
import { ChatTranscript } from "./chat-transcript";
import type { Chat } from "./chat-types";

function ChatHeader({ chat }: { chat: Chat }) {
  function options(anchor: HTMLButtonElement) {
    if (useContextMenu.getState().menu?.anchor === anchor) return useContextMenu.setState({ menu: null });
    const rect = anchor.getBoundingClientRect();
    useContextMenu.setState({ menu: { anchor, x: rect.left, y: rect.bottom + 4, items: [
      { label: "Rename chat", icon: "edit", run: () => void chatActions.renameChat(chat.id) },
      { label: "Delete chat", icon: "close", danger: true, run: () => void chatActions.removeChat(chat.id) },
    ] } });
  }
  return (
    <header className="chat-head">
      <span className="chat-project" title={chat.cwd}><Folder size={15} /><span className="trunc">{shortPath(chat.cwd)}</span></span>
      <span className="chat-slash">/</span>
      <button className="chat-title" aria-haspopup="menu" onClick={e => options(e.currentTarget)}>
        <span className="trunc">{chat.name}</span><ChevronDown size={14} />
      </button>
      {chat.state !== "idle" && <StateMark pane={{ state: chat.state }} />}
      <span className="grow" />
      <button className="ibtn" title="New chat" aria-label="New chat"
        onClick={() => void chatActions.newChat({ cwd: chat.cwd, spaceId: chat.space_id }).catch(() => {})}>
        <SquarePen size={17} />
      </button>
    </header>
  );
}

function ChatStart() {
  const space = useStore(s => s.spaceById.get(s.ui.spaceId ?? ""));
  const start = () => {
    if (!space?.cwd || machineAlias(space)) return hooks.openNewAgent({ chat: true });
    void chatActions.newChat({ cwd: space.cwd, spaceId: space.id }).catch(() => {});
  };
  return (
    <div className="chat chat-empty">
      <KindIcon kind="claude-chat" />
      <h1>Start a conversation</h1>
      <button className="btn" onClick={start}><SquarePen size={16} />New chat</button>
    </div>
  );
}

/** First screen of a chat: logo, folder and a few tips, centred. */
function Welcome({ chat }: { chat: Chat }) {
  return (
    <div className="chat-welcome">
      <KindIcon kind="claude-chat" />
      <div className="chat-welcome-title">What can I help with?</div>
      <div className="dim trunc" title={chat.cwd}>{shortPath(chat.cwd)}</div>
      <div className="dim chat-welcome-tips">@ to add a file · / for commands · Shift+Tab changes mode</div>
    </div>
  );
}

export function ChatView({ id }: { id?: string } = {}) {
  const chatId = useStore(s => id ?? s.ui.chatId);
  const chat = useChats(s => s.chats.find(c => c.id === chatId));
  const empty = useChats(s => !!chatId && s.loaded[chatId] && !s.items[chatId]?.length) && chat?.state === "idle";
  useEffect(() => { if (chatId) void loadHistory(chatId); }, [chatId]);
  if (!chat) return <ChatStart />;
  return (
    <div className={empty ? "chat chat-new" : "chat"} data-chat={chat.id}>
      <ChatHeader chat={chat} />
      {empty ? <div className="chat-scroll-wrap"><div className="chat-scroll"><div className="chat-col"><Welcome chat={chat} /></div></div></div>
        : <ChatTranscript chat={chat} />}
      <ChatComposer key={chat.id} chat={chat} empty={empty} />
    </div>
  );
}
