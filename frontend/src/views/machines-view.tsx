import { useStore } from "../core/store";
import { openModal } from "../overlays/modal-store";
import { Icon } from "../ui/atoms/icon";
import { LocalCard, MachineCard } from "./machine-card";
import { MachineAddForm } from "./machine-add-form";

export default function MachinesView() {
  const machines = useStore(s => s.raw.machines ?? EMPTY);
  function addMachine() {
    const dialog = openModal({ title: "Add machine", size: "sm", body: <MachineAddForm onDone={() => dialog.close()} /> });
  }
  return <section className="machines-list" aria-label="Machines">
    <button className="btn machines-add" onClick={addMachine}><Icon name="plus" />Add machine</button>
    <LocalCard />
    {machines.map(m => <MachineCard key={m.alias} m={m} />)}
  </section>;
}
const EMPTY: never[] = [];
