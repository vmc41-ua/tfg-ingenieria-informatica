"use client";

import { Field, ValidatedForm } from "./form-validation";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { api, ApiError, localDate, type Artwork, type Profile, type PhotoAdjustment } from "./api";
import ArtworkFields from "./artwork-fields";
import PhotoTools, { originalPhoto, validAdjustment } from "./photo-tools";

function fileTitle(file: File) {
  return file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, 150) || "Dibujo";
}

type Draft = { id: string; fingerprint: string; file: File; title: string; description: string; creationDate: string; childProfileId: string; originalStatus: Artwork["originalStatus"]; originalLocation: string; creationPlace: string; adjustment: PhotoAdjustment; saved: boolean; error: string };

export default function ArtworkUpload({ profiles, onSaved, onDone, onBusyChange, onSessionExpired, onPendingChange }: { profiles: Profile[]; onSaved: (artwork: Artwork) => void; onDone: (count?: number) => void; onBusyChange: (busy: boolean) => void; onSessionExpired: () => void; onPendingChange: (count: number) => void }) {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const heading = useRef<HTMLHeadingElement>(null);
  function goToStep(next: 1 | 2 | 3) { setStep(next); requestAnimationFrame(() => { heading.current?.focus(); heading.current?.scrollIntoView({ block: "start", behavior: "smooth" }); }); }
  const [busy, setBusy] = useState(false);
  const [preparing, setPreparing] = useState(0);
  const fileInputId = useId();
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [current, setCurrent] = useState("");
  const pending = drafts.filter(draft => !draft.saved);
  const savedCount = drafts.length - pending.length;
  useEffect(() => { onPendingChange(pending.length); }, [pending.length, onPendingChange]);
  useEffect(() => {
    if (!pending.length && !preparing) return;
    function beforeUnload(event: BeforeUnloadEvent) { event.preventDefault(); event.returnValue = ""; }
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [pending.length, preparing]);
  function update(id: string, patch: Partial<Draft>) { setDrafts(items => items.map(item => item.id === id ? { ...item, error: "", ...patch } : item)); }
  async function addFiles(files: File[]) {
    if (busy || !files.length) return;
    setPreparing(count => count + 1);
    const selected: Draft[] = [], rejected: string[] = [], unreadable: string[] = [];
    try {
      for (const file of files) {
        if (!["image/jpeg", "image/png"].includes(file.type) || !file.size || file.size > 10 * 1024 * 1024) { rejected.push(file.name); continue; }
        try {
          const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
          const fingerprint = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
          selected.push({
            id: crypto.randomUUID(), fingerprint, file, title: "", description: "", creationDate: localDate(), childProfileId: profiles[0]?.id ?? "",
            originalStatus: 1, originalLocation: "", creationPlace: "", adjustment: { ...originalPhoto }, saved: false, error: "",
          });
        } catch { unreadable.push(file.name); }
      }
      setDrafts(items => {
        const fingerprints = new Set(items.map(item => item.fingerprint));
        return [...items, ...selected.filter(item => {
          if (fingerprints.has(item.fingerprint)) return false;
          fingerprints.add(item.fingerprint); return true;
        })];
      });
      setError([
        rejected.length ? `Selecciona JPEG o PNG de hasta 10 MiB. No se añadieron ${rejected.join(", ")}.` : "",
        unreadable.length ? `No se pudieron leer ${unreadable.join(", ")}. Vuelve a seleccionar los archivos.` : "",
      ].filter(Boolean).join(" "));
    } finally { setPreparing(count => count - 1); }
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step !== 3 || busy || preparing || pending.some(draft => !validAdjustment(draft.adjustment))) return;
    setBusy(true); onBusyChange(true); setError("");
    let completed = 0;
    try {
      for (const draft of pending) {
        const title = draft.title.trim() || fileTitle(draft.file);
        setCurrent(title);
        const fields = new FormData();
        fields.set("uploadId", draft.id); fields.set("photo", draft.file); fields.set("title", title); fields.set("description", draft.description);
        fields.set("creationPlace", draft.creationPlace); fields.set("childProfileId", draft.childProfileId); fields.set("creationDate", draft.creationDate);
        fields.set("originalStatus", String(draft.originalStatus)); fields.set("originalLocation", draft.originalStatus === 1 ? draft.originalLocation : "");
        for (const [field, value] of Object.entries(draft.adjustment)) fields.set(["quarterTurns", "brightness", "contrast", "warmth", "filter"].includes(field) ? field : `crop${field[0].toUpperCase()}${field.slice(1)}`, String(value));
        try {
          const artwork = await api<Artwork>("/artworks", "POST", fields);
          onSaved(artwork); completed++;
          update(draft.id, { saved: true, title: artwork.title, description: artwork.description ?? "", creationDate: artwork.creationDate, childProfileId: artwork.childProfileId, originalStatus: artwork.originalStatus, originalLocation: artwork.originalLocation ?? "", creationPlace: artwork.creationPlace ?? "", adjustment: artwork.adjustment ?? draft.adjustment });
        } catch (reason) {
          if (reason instanceof ApiError && reason.status === 401) { onSessionExpired(); return; }
          update(draft.id, { error: reason instanceof ApiError && (reason.status === 400 || reason.status === 409) ? reason.message : "No se pudo guardar. Puedes volver a intentarlo." });
        }
      }
      if (completed === pending.length && completed > 0) onDone(savedCount + completed);
    } finally { setCurrent(""); setBusy(false); onBusyChange(false); }
  }
  return <section className="upload-editor" onDragStart={event => event.preventDefault()}>
    <header className="section-heading upload-page-heading">
      <h1 ref={heading} tabIndex={-1} className="upload-heading">Añadir obras</h1>
    </header>
    <ol className="upload-steps" aria-label="Pasos de la subida">{(["Fotografías", "Preparar", "Detalles"] as const).map((label, index) => <li key={label} aria-current={step === index + 1 ? "step" : undefined}><button type="button" disabled={busy || preparing > 0 || !drafts.length || index + 1 > step} onClick={() => goToStep((index + 1) as 1 | 2 | 3)}><span>{index + 1}</span> {label}</button></li>)}</ol>
    {step === 2 && <p className="hint">Ajusta el encuadre o el color. Conservamos el original.</p>}
    <div hidden={step !== 1} className={`upload-dropzone${dragging ? " dragging" : ""}`} onDragEnter={event => {
      event.preventDefault(); if (!busy && event.dataTransfer.types.includes("Files")) { dragDepth.current++; setDragging(true); }
    }} onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = busy ? "none" : "copy"; }} onDragLeave={event => {
      event.preventDefault(); dragDepth.current = Math.max(0, dragDepth.current - 1); if (!dragDepth.current) setDragging(false);
    }} onDrop={event => {
      event.preventDefault(); dragDepth.current = 0; setDragging(false); void addFiles(Array.from(event.dataTransfer.files));
    }}>

      <input id={fileInputId} className="dropzone-input" aria-label="Fotografías" type="file" accept="image/jpeg,image/png" multiple disabled={busy} onChange={event => { void addFiles(Array.from(event.target.files ?? [])); event.target.value = ""; }} />
      <Field className="dropzone-prompt" htmlFor={fileInputId}><span className="dropzone-icon" aria-hidden="true"><svg width="31" height="31" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="8" cy="9" r="1.5" /><path d="m4 17 5-5 4 4 3-3 5 5" /></svg></span>
      <strong>Trae sus dibujos aquí</strong><span>Arrastra las fotos o <span className="dropzone-action">elige archivos</span></span><small>JPG o PNG · hasta 10 MiB por foto · puedes elegir varias</small></Field>
      {drafts.length > 0 && <>
        <ul className="upload-selection" aria-label="Fotografías seleccionadas">{drafts.map((draft, index) => <li key={draft.id}>
          <a href={`#upload-${draft.id}`} className="selection-photo" draggable={false} onClick={() => goToStep(2)}><DraftThumbnail file={draft.file} /><span>{draft.file.name}</span></a>
          <small>{draft.saved ? "Guardada" : draft.error ? "Revisa esta fotografía" : busy && current === (draft.title.trim() || fileTitle(draft.file)) ? "Guardando…" : "Pendiente de guardar"}</small>
          {!draft.saved && <button type="button" className="selection-remove" aria-label={`Quitar fotografía ${index + 1}`} disabled={busy || preparing > 0} onClick={() => setDrafts(items => items.filter(item => item.id !== draft.id))}>×</button>}
        </li>)}</ul>
        <small>Las fotografías repetidas no se añaden otra vez a esta selección.</small>
      </>}
    </div>
    {error && <p className="message error" role="alert">{error}</p>}
    {(drafts.length > 0 || preparing > 0) && <p role="status">{busy ? `Guardando «${current}»…` : preparing ? "Preparando fotografías…" : savedCount ? `${savedCount} de ${drafts.length} obras guardadas.` : drafts.length === 1 ? "1 fotografía seleccionada." : `${drafts.length} fotografías seleccionadas.`}</p>}
    <ValidatedForm noValidate={step !== 3} onSubmit={event => void save(event)} className="form-grid upload-flow">
      {drafts.map(draft => <fieldset id={`upload-${draft.id}`} key={draft.id} className={`upload-draft upload-step-${step}`} hidden={step === 1} disabled={busy || draft.saved}>
        <legend className={step === 3 && drafts.length === 1 && !draft.saved ? "sr-only" : undefined}>{draft.saved ? "Guardada · " : ""}{draft.file.name}</legend>
        <div className="draft-preview">
          {step === 3 && <h2>Vista previa</h2>}
          <DraftPhoto draft={draft} previewOnly={step === 3} disabled={busy || draft.saved} onChange={adjustment => update(draft.id, { adjustment })} />
        </div>
        <div className="draft-details" hidden={step !== 3}>
          <ArtworkFields value={draft} profiles={profiles} onChange={changes => update(draft.id, changes)} />
          {draft.error && <p className="message error" role="alert">{draft.error}</p>}
        </div>
      </fieldset>)}
      <div className="actions upload-actions">
        {step > 1 && <button className="button secondary" type="button" disabled={busy || preparing > 0} onClick={() => goToStep(step === 3 ? 2 : 1)}>Volver</button>}
        <button className="text-button" type="button" disabled={busy || preparing > 0} onClick={() => onDone(savedCount)}>{savedCount ? "Ver galería" : "Cancelar"}</button>
        {step < 3 && <button className="button primary" type="button" disabled={!pending.length || busy || preparing > 0 || pending.some(draft => !validAdjustment(draft.adjustment))} onClick={() => goToStep(step === 1 ? 2 : 3)}>{step === 1 ? "Preparar fotografías" : "Añadir detalles"}</button>}
        {step === 3 && pending.length > 0 && <button className="button primary" type="submit" disabled={busy || preparing > 0 || pending.some(draft => !validAdjustment(draft.adjustment))}>{busy ? "Guardando…" : pending.length === 1 ? "Guardar obra" : "Guardar obras pendientes"}</button>}
      </div>
    </ValidatedForm>
  </section>;
}
function DraftPhoto({ draft, disabled, previewOnly, onChange }: { draft: Draft; disabled: boolean; previewOnly: boolean; onChange: (view: PhotoAdjustment) => void }) {
  const [source, setSource] = useState("");
  useEffect(() => { const url = URL.createObjectURL(draft.file); setSource(url); return () => URL.revokeObjectURL(url); }, [draft.file]);
  return source ? <PhotoTools previewOnly={previewOnly} source={source} title={draft.title || fileTitle(draft.file)} value={draft.adjustment} onChange={onChange} disabled={disabled} /> : null;
}

function DraftThumbnail({ file }: { file: File }) {
  const [source, setSource] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => { const url = URL.createObjectURL(file); setSource(url); return () => URL.revokeObjectURL(url); }, [file]);
  return source && !failed ? <img src={source} draggable={false} alt={`Vista previa de ${file.name}`} onError={() => setFailed(true)} /> : <span className="thumbnail-fallback">Sin vista previa</span>;
}
