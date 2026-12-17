// The tab being dragged between groups (HTML drag and drop). While it is set, every group shows a drop layer above
// its content, so terminals and pages underneath never see the drag.
import { create } from "zustand";

export interface TabDrag { item: string; from: string }
export const useTabDrag = create<{ drag: TabDrag | null }>(() => ({ drag: null }));
export const setTabDrag = (drag: TabDrag | null) => useTabDrag.setState({ drag });
