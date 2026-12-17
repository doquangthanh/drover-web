import { create } from "zustand";

// IDs of Browser tabs are session-local. Keep each space's visual order for this window only.
export const useTabOrder = create<Record<string, string[]>>(() => ({}));

export function orderedTabs<T extends { id: string }>(tabs: T[], order?: string[]): T[] {
  if (!order) return tabs;
  const rank = new Map(order.map((id, i) => [id, i]));
  return [...tabs].sort((a, b) => (rank.get(a.id) ?? order.length) - (rank.get(b.id) ?? order.length));
}

export function moveTab(space: string, ids: string[], id: string, to: number) {
  const from = ids.indexOf(id);
  if (from < 0 || from === to || to < 0 || to >= ids.length) return;
  const next = [...ids];
  next.splice(from, 1);
  next.splice(to, 0, id);
  useTabOrder.setState({ [space]: next });
}
