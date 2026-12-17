import { useStore } from "../core/store";
import { machineAlias } from "../core/store-derive";
import { toast } from "../core/toast-store";
import { chatActions } from "../chat/chat-actions";
import { newBrowserTab } from "../workspace/extra-tabs";
import { hooks } from "./feature-hooks";

export const quickActions = {
  chooseAgent: () => hooks.openNewAgent({ place: "tab" }),
  quickChat() {
    const { ui, spaceById } = useStore.getState();
    const space = spaceById.get(ui.spaceId ?? "");
    if (machineAlias(space)) return toast("Chat requires a local space");
    if (!space?.cwd) return hooks.openNewAgent({ chat: true });
    // The RPC helper reports errors.
    void chatActions.newChat({ cwd: space.cwd, spaceId: space.id }).catch(() => {});
  },
  quickBrowser() {
    if (!useStore.getState().ui.spaceId) return toast("Open a space to use Browser");
    newBrowserTab();
  },
};
