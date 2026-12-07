import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Search, Users } from "lucide-react";
import { Button } from "../../../shared/work-ui/button";
import { Input } from "../../../shared/work-ui/input";
import { changeView } from "../../../shared/feedback/change-view";
import TaskAssignmentForm from "./TaskAssignmentForm";

const initials = (name) => name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("");
const roleLabel = (person) => (person.roles || []).map((role) => role.label || role.code || role).join(" / ");

export default function TaskAssignmentFlow({ directory, initial = {}, busy, onSave, onCancel }) {
  const users = Array.isArray(directory) ? directory : directory?.users || [];
  const employees = users.filter((person) => !person.oversight && person.execute !== false &&
    !(person.roles || []).some((role) => (role.code || role) === "chairman"));
  const initialEmployee = employees.find((person) => String(person.id) === String(initial.ownerId));
  const [ownerId, setOwnerId] = useState(initialEmployee ? String(initialEmployee.id) : "");
  const [choosing, setChoosing] = useState(!initialEmployee);
  const [query, setQuery] = useState("");
  const container = useRef(null);
  const previousStep = useRef(choosing);
  const selected = employees.find((person) => String(person.id) === String(ownerId));
  const filtered = employees.filter((person) => `${person.name} ${person.username || ""} ${roleLabel(person)}`
    .toLowerCase().includes(query.trim().toLowerCase()));

  useEffect(() => {
    if (previousStep.current !== choosing) {
      container.current?.querySelector(choosing ? '[type="search"]' : '[name="title"]')?.focus({ preventScroll: true });
      previousStep.current = choosing;
    }
  }, [choosing]);

  function chooseEmployee(person) {
    changeView(() => {
      setOwnerId(String(person.id));
      setChoosing(false);
      setQuery("");
    }, { scope: "assignment" });
  }
  function changeEmployee() {
    changeView(() => setChoosing(true), { scope: "assignment" });
  }

  return <div className="assignment-flow" ref={container}>
    <ol className="assignment-steps" aria-label="Assignment progress">
      <li aria-current={choosing ? "step" : undefined}>
        <span className="assignment-step-mark" aria-hidden="true">{!choosing ? <Check size={15} /> : "1"}</span>
        <span>Choose employee</span>
      </li>
      <li aria-current={!choosing ? "step" : undefined}>
        <span className="assignment-step-mark" aria-hidden="true">2</span><span>Define work</span>
      </li>
    </ol>

    {choosing && <section className="assignment-picker" aria-labelledby="assignment-employee-title">
      <header className="assignment-picker-heading">
        <div><h2 id="assignment-employee-title">Who is this work for?</h2><p>Choose an employee, then add the brief and review details.</p></div>
        <label className="assignment-search"><span>Find an employee</span><span className="assignment-search-input"><Search size={17} aria-hidden="true" /><Input type="search" value={query} placeholder="Search name or role" onChange={(event) => setQuery(event.target.value)} /></span></label>
      </header>
      <div className="assignment-people-grid">
        {filtered.map((person) => <button type="button" className="assignment-person-card" key={person.id}
          aria-label={`Assign work to ${person.name}`} disabled={busy} onClick={() => chooseEmployee(person)}>
          <span className="assignment-avatar" aria-hidden="true">{initials(person.name)}</span>
          <span className="assignment-person-info"><strong>{person.name}</strong><span>{roleLabel(person)}</span></span>
          <ArrowRight className="assignment-person-arrow" size={18} aria-hidden="true" />
        </button>)}
      </div>
      {!filtered.length && <div className="assignment-empty" role="status"><Users size={28} aria-hidden="true" />
        <h3>{employees.length ? "No employees match your search." : "No employees are available to assign work."}</h3>
        <p>{employees.length ? "Try another name or role." : "Refresh the directory or ask an administrator to check employee access."}</p>
        {query && <Button type="button" variant="outline" onClick={() => setQuery("")}>Clear search</Button>}
      </div>}
      <div className="assignment-picker-footer"><span>{filtered.length} {filtered.length === 1 ? "employee" : "employees"}</span><Button type="button" variant="outline" onClick={onCancel} disabled={busy}>Cancel</Button></div>
    </section>}

    {selected && <div hidden={choosing} className="assignment-editor">
      <div className="assignment-selected-person">
        <span className="assignment-avatar" aria-hidden="true">{initials(selected.name)}</span>
        <div className="assignment-person-info"><strong>{selected.name}</strong><span>{roleLabel(selected)}</span></div>
        <Button type="button" variant="outline" onClick={changeEmployee} disabled={busy}><ArrowLeft size={16} />Change employee</Button>
      </div>
      <TaskAssignmentForm {...{ directory, busy, onSave, initial, onCancel }} selectedOwnerId={ownerId} onOwnerChange={setOwnerId} />
    </div>}
  </div>;
}
