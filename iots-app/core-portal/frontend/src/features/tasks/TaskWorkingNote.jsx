import { useState } from "react";
import NoticeDialog from "../../shared/components/NoticeDialog";
import { Save, Paperclip } from "lucide-react";
import FileUpload from "../../components/ui/file-upload.tsx";
import { storeProof } from "../daily-report/exportTools";
import { Textarea } from "../../shared/work-ui/textarea.jsx";
import { Input } from "../../shared/work-ui/input.jsx";
import {
  Choice,
  SaveButton,
} from "../creative-associate/workspace/WorkspaceUI.jsx";
import { saveWorkUpdate, effortMinutes } from "./effort.js";
import EvidenceFile from "./EvidenceFile";
import { format } from "./presentation.js";
export default function TaskWorkingNote({ task, mutate, command, uploadProof }) {
  const [note, setNote] = useState(""),
    [progress, setProgress] = useState(task.progress || 0),
    [amount, setAmount] = useState(""),
    [unit, setUnit] = useState("minutes"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [startNotice,setStartNotice] = useState(false);
  const [proofs, setProofs] = useState([]), [links, setLinks] = useState(""), [uploading, setUploading] = useState(false);
  const active = ["Assigned", "In progress", "Changes requested"].includes(
    task.status,
  );
  async function save(event) {
    event.preventDefault();
    if (task.status === "Assigned") { setStartNotice(true); return; }
    if (note.trim().length < 3) { setError("Describe what you have worked on (at least 3 characters)."); return; }
    const workLinks = links.split(/\r?\n/).map(link => link.trim()).filter(Boolean);
    try {
      if (workLinks.length > 10) throw Error("Add up to 10 work links.");
      for (const link of workLinks) {
        const url = new URL(link);
        if (link.length > 2000 || url.protocol !== "https:" || url.username || url.password) throw Error();
      }
    } catch { setError("Enter up to 10 valid HTTPS work links, one per line, without credentials."); return; }
    setBusy(true);
    setError("");
    try {
      if (command) {
        await command("work-update", {
          note,
          progress: Number(progress),
          minutes: effortMinutes(amount, unit),
          fileIds: proofs.map(file => file.id),
          links: workLinks,
        });
        setNote("");
        setAmount("");
        setProofs([]);
        setLinks("");
        return;
      }
      await mutate(
        (state) =>
          saveWorkUpdate(
            state,
            task.id,
            { note, progress, amount, unit, attachments: proofs, links: workLinks },
            new Date(),
          ),
        "Work update saved.",
      );
      setNote("");
      setAmount("");
      setProofs([]);
      setLinks("");
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="work-log-section">
      {startNotice && <NoticeDialog title="Start the task first" onClose={()=>setStartNotice(false)}><p>Start this task from Details before updating progress or submitting work for review.</p></NoticeDialog>}
      <h3>Log your work</h3>
      <p className="muted-copy">
        Record your work, progress and additional time. Files and links are optional here; final submission requires evidence.
      </p>
      <form onSubmit={save} className="work-log-form">
        <label className="work-description-label" htmlFor="working-note">Describe what you have worked on <span>Required</span></label>
        <Textarea
          id="working-note"
          placeholder="For example: configured the connection, tested the response and recorded the remaining issue."
          required
          minLength={3}
          maxLength={4000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          disabled={busy}
          rows={3}
        />
        <div className="work-log-controls">
          <div>
            <label htmlFor="work-progress">
              Work progress <output>{progress}%</output>
            </label>
            <input
              id="work-progress"
              type="range"
              min="0"
              max="100"
              step="10"
              value={progress}
              onChange={(e) => { if(task.status === "Assigned") {setStartNotice(true);return;} setProgress(Number(e.target.value)); }}
              disabled={busy || !active}
              style={{ "--progress": `${progress}%` }}
            />
            <div className="progress-steps" aria-hidden="true">
              {Array.from({ length: 11 }, (_, i) => (
                <span key={i}>{i % 5 === 0 ? `${i * 10}%` : "·"}</span>
              ))}
            </div>
            <small>100% means ready for review, not approved.</small>
          </div>
          <div>
            <label htmlFor="work-effort">Time spent today</label>
            <div className="effort-input">
              <Input
                id="work-effort"
                type="number"
                min="0"
                step={unit === "hours" ? "0.25" : "1"}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                disabled={busy}
              />
              <Choice
                label="Time unit"
                value={unit}
                onChange={setUnit}
                options={["minutes", "hours"]}
                disabled={busy}
              />
            </div>
            <small>Additional time worked. Attendance stays separate.</small>
          </div>
        </div>
        <details className="work-update-evidence">
          <summary><Paperclip size={16} aria-hidden="true" /> Files and links <span>Optional</span></summary>
          <FileUpload
            label="Attach work-update files"
            files={proofs}
            maxBytes={30 * 1024 * 1024}
            disabled={busy || uploading || !active || task.status === "Assigned"}
            onError={setError}
            onRemove={index => setProofs(previous => previous.filter((_, i) => i !== index))}
            onFiles={async files => {
              if (proofs.length + files.length > 10) { setError("Attach up to 10 files per work update."); return; }
              setUploading(true);
              setError("");
              try {
                for (const file of files) {
                  const saved = await (uploadProof || storeProof)(file);
                  setProofs(previous => [...previous, saved]);
                }
              } finally { setUploading(false); }
            }}
          />
          <label htmlFor="working-links">Work links</label>
          <Textarea id="working-links" value={links} onChange={event => setLinks(event.target.value)}
            placeholder="https://example.com/shared-work" rows={2} maxLength={20000} disabled={busy || uploading} />
          <small>Add up to 10 HTTPS links, one per line. Give your reviewer access to shared links.</small>
        </details>
        {error && (
          <p role="alert" className="error-copy">
            {error}
          </p>
        )}
        <SaveButton busy={busy || uploading}>
          <Save size={16} />
          Save work update
        </SaveButton>
      </form>
      <h3>Recent notes</h3>
      {task.notes?.length ? (
        <ol className="recent-work-notes">
          {[...task.notes]
            .reverse()
            .slice(0, 5)
            .map((n, i) => (
              <li key={i}>
                <p>{n.text}</p>
                <time dateTime={n.at}>{format(n.at)}</time>
                {n.links?.filter(link => { try { const url = new URL(link); return url.protocol === "https:" && !url.username && !url.password; } catch { return false; } }).map(link => <a key={link} href={link} target="_blank" rel="noopener noreferrer">{link}</a>)}
                {n.attachments?.map((a) => (
                  <EvidenceFile key={a.id} file={a} />
                ))}
              </li>
            ))}
        </ol>
      ) : (
        <p className="muted-copy">
          Your saved updates will appear here with their date and time.
        </p>
      )}
    </section>
  );
}
