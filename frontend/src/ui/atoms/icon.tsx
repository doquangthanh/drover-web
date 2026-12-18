import {
  AppWindow, ArrowDown, ArrowLeft, ArrowUp, Bot, Check, ChevronRight, CircleAlert, Columns2, CornerDownRight,
  Ellipsis, ExternalLink, Folder, GitBranch, Globe, House, Inbox, Info, Keyboard, Layers,
  ListChecks, Maximize2, MessageSquare, Monitor, PanelLeft, Pencil, Plus, RotateCw, Rows2,
  Search, Send, Server, Settings, SquareTerminal, X,
} from "lucide-react";

const ICONS = {
  search: Search, sidebar: PanelLeft, monitor: Monitor, server: Server, layers: Layers,
  inbox: Inbox, gear: Settings, folder: Folder, plus: Plus, split: Columns2, splitdown: Rows2,
  zoom: Maximize2, close: X, branch: GitBranch, restart: RotateCw, back: ArrowLeft, up: ArrowUp, down: ArrowDown,
  more: Ellipsis, chevron: ChevronRight, tab: AppWindow, send: Send, home: House, check: Check,
  alert: CircleAlert, info: Info, agent: Bot, terminal: SquareTerminal, globe: Globe,
  chat: MessageSquare, keyboard: Keyboard, edit: Pencil, external: ExternalLink, sub: CornerDownRight,
  runs: ListChecks,
};

export type IconName = keyof typeof ICONS;

export function Icon({ name, cls = "i" }: { name: IconName; cls?: string }) {
  const Glyph = ICONS[name];
  return <Glyph className={cls} size={16} strokeWidth={1.8} aria-hidden="true" />;
}
