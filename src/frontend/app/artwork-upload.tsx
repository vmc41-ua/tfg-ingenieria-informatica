"use client";
import { useEffect, useState, type FormEvent } from "react";
import { ValidatedForm } from "./form-validation";
import { api, ApiError, localDate, type Artwork, type Profile } from "./api";
import ArtworkFields, { type ArtworkFieldsValue } from "./artwork-fields";

type Draft = ArtworkFieldsValue & { id: string; file: File; error: string };

function Preview({ file }: { file: File }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return url ? <img src={url} alt={file.name} /> : null;
}

export default function ArtworkUpload({ profiles, onSaved, onDone, onBusyChange, onSessionExpired }: {
  profiles: Profile[]; onSaved: (artwork: Artwork) => void; onDone: () => void;
  onBusyChange: (busy: boolean) => void; onSessionExpired: () => void;
}) {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function addFiles(files: File[]) {
    const rejected: string[] = [];
    const selected: Draft[] = [];
    for (const file of files) {
      if (!["image/jpeg", "image/png"].includes(file.type) || !file.size || file.size > 10 * 1024 * 1024) {
        rejected.push(file.name); continue;
      }
      selected.push({
        id: crypto.randomUUID(), file, title: "", description: "",
        childProfileId: profiles[0]?.id ?? "", creationDate: localDate(), originalStatus: 1, originalLocation: "", creationPlace: "", error: "",
      });
    }
    setDrafts(items => [...items, ...selected.filter(file =>
      !items.some(item => item.file.name === file.file.name && item.file.size === file.file.size && item.file.lastModified === file.file.lastModified))]);
    setError(rejected.length ? `Selecciona JPEG o PNG de hasta 10 MiB. No se añadieron ${rejected.join(", ")}.` : "");
    setNotice("");
  }

  function update(id: string, changes: Partial<ArtworkFieldsValue>) {
    setDrafts(items => items.map(item => item.id === id ? { ...item, ...changes, error: "" } : item));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !drafts.length) return;
    setBusy(true); onBusyChange(true); setError(""); setNotice("");
    let saved = 0;
    try {
      for (const draft of drafts) {
        const data = new FormData();
        data.set("photo", draft.file);
        data.set("title", draft.title.trim());
        data.set("description", draft.description);
        data.set("childProfileId", draft.childProfileId);
        data.set("creationDate", draft.creationDate);
        data.set("originalStatus", String(draft.originalStatus));
        data.set("originalLocation", draft.originalLocation);
        data.set("creationPlace", draft.creationPlace);
        try {
          const artwork = await api<Artwork>("/artworks", "POST", data);
          onSaved(artwork);
          setDrafts(items => items.filter(item => item.id !== draft.id));
          saved++;
        } catch (reason) {
          if (reason instanceof ApiError && reason.status === 401) { onSessionExpired(); break; }
          const message = reason instanceof ApiError ? reason.message : "No se pudo guardar esta obra. Vuelve a intentarlo.";
          setDrafts(items => items.map(item => item.id === draft.id ? { ...item, error: message } : item));
        }
      }
      if (saved) setNotice(`${saved} ${saved === 1 ? "obra guardada" : "obras guardadas"}.`);
    } finally { setBusy(false); onBusyChange(false); }
  }

  return <section aria-labelledby="upload-title">
    <header className="section-heading gallery-heading"><h1 id="upload-title">Añadir obras</h1></header>
    <label className="upload-drop">
      Selecciona fotografías JPEG o PNG de hasta 10 MiB
      <input type="file" accept="image/jpeg,image/png" multiple disabled={busy || !profiles.length}
        onChange={event => { addFiles(Array.from(event.target.files ?? [])); event.target.value = ""; }} />
    </label>
    {error && <p className="message error" role="alert">{error}</p>}
    {notice && <p className="message success" role="status">{notice}</p>}
    <ValidatedForm onSubmit={save} className="form-grid">
      {drafts.map(draft => <fieldset key={draft.id} className="upload-draft" disabled={busy}>
        <legend>{draft.file.name}</legend>
        <div className="draft-preview"><h2>Vista previa</h2><Preview file={draft.file} /></div>
        <div className="draft-details">
          <ArtworkFields value={draft} profiles={profiles} onChange={changes => update(draft.id, changes)} />
          {draft.error && <p className="message error" role="alert">{draft.error}</p>}
          <button type="button" className="text-button" onClick={() => setDrafts(items => items.filter(item => item.id !== draft.id))}>Quitar fotografía</button>
        </div>
      </fieldset>)}
      <div className="actions">
        {drafts.length > 0 && <button className="button primary" disabled={busy}>{busy ? "Guardando…" : "Guardar obras"}</button>}
        <button type="button" className="button secondary" disabled={busy} onClick={onDone}>Volver a la galería</button>
      </div>
    </ValidatedForm>
  </section>;
}
