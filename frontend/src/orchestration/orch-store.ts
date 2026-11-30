// Which run and task are open in the Runs view; survives leaving the view.
import { create } from "zustand";

interface OrchNav { run: string | null; task: string | null; setRun: (id: string | null) => void; setTask: (id: string | null) => void }

export const useOrchNav = create<OrchNav>((set) => ({
  run: null, task: null,
  setRun: (run) => set({ run, task: null }),
  setTask: (task) => set({ task }),
}));
