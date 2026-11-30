"use client";

import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { api, ApiError, type Artwork, type Profile } from "./api";
import ArtworkFields, { type ArtworkFieldsValue } from "./artwork-fields";
import PhotoTools, { originalPhoto, validAdjustment } from "./photo-tools";
import { ValidatedForm } from "./form-validation";

export default function ArtworkEditor({ artwork, profile, onSaved, onCancel, onBusyChange }: { artwork: Artwork; profile: Profile; onSaved: (artwork: Artwork) => void; onCancel: () => void; onBusyChange: (busy: boolean) => void }) {
  const [step, setStep] = useState<1 | 2>(1);
  const [view, setView] = useState(artwork.adjustment ?? originalPhoto);
  const [value, setValue] = useState<ArtworkFieldsValue>({ ...artwork, description: artwork.description ?? "", creationPlace: artwork.creationPlace ?? "", originalLocation: artwork.originalLocation ?? "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, [step]);
  async function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || step !== 2 || !validAdjustment(view)) return;
    setBusy(true); onBusyChange(true); setError("");
    try {
      const updated = await api<Artwork>(`/artworks/${artwork.id}`, "PUT", { ...value, originalLocation: value.originalStatus === 1 ? value.originalLocation : null, adjustment: view });
      onSaved(updated);
    } catch (reason) {
      setError(reason instanceof ApiError && [400, 409].includes(reason.status) ? reason.message : "No se pudieron guardar los cambios. Puedes volver a intentarlo.");
    } finally { setBusy(false); onBusyChange(false); }
  }
  return <section className="artwork-edit-flow" aria-label="Editar obra">
    <button className="text-button" type="button" disabled={busy} onClick={onCancel}>Volver a la obra</button>
    <h1 ref={heading} tabIndex={-1}>Editar obra</h1>
    <ol className="upload-steps" aria-label="Pasos de la edición">{(["Fotografía", "Detalles"] as const).map((label, index) => <li key={label} aria-current={step === index + 1 ? "step" : undefined}><button type="button" disabled={busy} onClick={() => setStep((index + 1) as 1 | 2)}><span>{index + 1}</span> {label}</button></li>)}</ol>
    <ValidatedForm noValidate={step !== 2} onSubmit={event => void save(event)} className="form-grid">
      <div className="edit-photo-step" hidden={step !== 1}>
        <PhotoTools source={artwork.photoUrl} title={value.title} value={view} onChange={setView} disabled={busy} />
      </div>
      <fieldset className="upload-draft upload-step-3" hidden={step !== 2} disabled={busy}>
        <legend className="sr-only">Datos de la obra</legend>
        <div className="draft-preview"><h2>Vista previa</h2><PhotoTools previewOnly source={artwork.photoUrl} title={value.title} value={view} onChange={setView} disabled={busy} /></div>
        <div className="draft-details"><ArtworkFields value={value} profiles={[profile]} fixedProfile onChange={changes => setValue(previous => ({ ...previous, ...changes }))} /></div>
      </fieldset>
      {error && <p className="message error" role="alert">{error}</p>}
      <div className="actions upload-actions">
        <button className="button secondary" type="button" disabled={busy} onClick={() => step === 1 ? onCancel() : setStep(1)}>{step === 1 ? "Cancelar" : "Volver"}</button>
        {step === 1 ? <button key="next-step" className="button primary" type="button" disabled={busy || !validAdjustment(view)} onClick={event => { event.preventDefault(); setStep(2); }}>Añadir detalles</button>
          : <button key="save-changes" type="submit" className="button primary" disabled={busy || !validAdjustment(view)}>{busy ? "Guardando…" : "Guardar cambios"}</button>}
      </div>
    </ValidatedForm>
  </section>;
}
