import { useRef } from "react";
import { allActions } from "../actions/build-actions";
import { closeContextMenu, useContextMenu, type MenuItem } from "../core/context-menu-store";
import { useStore } from "../core/store";
import { machineAlias } from "../core/store-derive";
import { Icon } from "../ui/atoms/icon";
import { keysFor } from "../core/keys";
import { AGENTS } from "../overlays/new-agent-logic";

export function AddMenuButton({ mobile = false }: { mobile?: boolean }) {
  const button = useRef<HTMLButtonElement>(null);
  const open = useContextMenu((s) => !!s.menu?.anchor && s.menu.anchor === button.current);

  function toggle() {
    const anchor = button.current;
    if (!anchor) return;
    if (open) return closeContextMenu();
    const { ui, spaceById } = useStore.getState();
    const space = spaceById.get(ui.spaceId ?? "");
    const remote = !!machineAlias(space);
    function show(items: MenuItem[]) {
      if (!anchor) return;
      const rect = anchor.getBoundingClientRect();
      useContextMenu.setState({ menu: { anchor, items, x: rect.left, y: rect.bottom + 5 } });
    }
    function agents() {
      const choices: MenuItem[] = AGENTS.flatMap(([kind, label, command]) => command
        ? [{ label, agentKind: kind, run: () => void allActions.startCommand(command) }] : []);
      show([...choices, { label: "Configure agent…", icon: "gear", hint: mobile ? undefined : keysFor("chooseAgent", "Ctrl+Shift+A"), run: allActions.chooseAgent }]);
    }
    show([
      { label: "Agent", icon: "agent", hint: "›", run: agents },
      { label: "Terminal", icon: "terminal", hint: mobile ? undefined : keysFor("newTab", "Ctrl+N"), run: allActions.newTab },
      { label: "Chat", agentKind: "claude-chat", hint: remote ? "Local only" : mobile ? "Claude" : keysFor("quickChat", "Ctrl+Shift+H"),
        disabled: remote, run: allActions.quickChat },
      { label: "Browser", icon: "globe", disabled: !space, hint: !space ? "Open a space" : mobile ? undefined : keysFor("quickBrowser", "Ctrl+Shift+B"),
        run: allActions.quickBrowser },
    ]);
  }

  return (
    <button ref={button} id={mobile ? "fab" : undefined} className={mobile ? undefined : "pb add-menu"}
      aria-label="Add" title="Add agent, terminal, chat or browser" aria-haspopup="menu" aria-expanded={open}
      onClick={toggle}>
      <Icon name="plus" />{mobile ? "Add" : null}
    </button>
  );
}
