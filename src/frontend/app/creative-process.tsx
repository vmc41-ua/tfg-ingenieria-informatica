"use client";

import { Field, ValidatedForm } from "./form-validation";

import { useEffect, useRef, useState } from "react";
import { api, type Artwork, dateLabel } from "./api";

type Link = { sketchId: string; finishedId: string };

export default function CreativeProcess({ artwork, artworks, editable, disabled = false, showPicker, onClosePicker, onOpen, onBusyChange }: {
  showPicker: boolean;
  onClosePicker: () => void;
  artwork: Artwork;
  artworks: Artwork[];
  editable: boolean;
  disabled?: boolean;
  onOpen: (artwork: Artwork) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const [links, setLinks] = useState<Link[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [direction, setDirection] = useState("sketch");
  const [candidate, setCandidate] = useState("");
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [reload, setReload] = useState(0);
  const picker = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (showPicker) {
      picker.current?.focus();
      picker.current?.scrollIntoView({ block: "nearest" });
    }
  }, [showPicker]);

  useEffect(() => {
    let active = true;
    api<Link[]>(`/artworks/${artwork.id}/creative-process`)
      .then(items => { if (active) { setLinks(items); setError(""); } })
      .catch(() => { if (active) setError("No se pudieron consultar las obras relacionadas."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [artwork.id, reload]);

  const related = links.flatMap(link => {
    const otherId = link.sketchId === artwork.id ? link.finishedId : link.sketchId;
    const other = artworks.find(item => item.id === otherId);
    return other ? [{ link, other }] : [];
  });
  const candidates = artworks.filter(item => item.childProfileId === artwork.childProfileId && item.id !== artwork.id &&
    !links.some(link => link.sketchId === item.id || link.finishedId === item.id));

  async function change(link: Link, remove = false) {
    if (busy || disabled || loading) return;
    setBusy(true); onBusyChange(true); setError(""); setNotice("");
    try {
      await api(`/artworks/${link.finishedId}/sketches/${link.sketchId}`, remove ? "DELETE" : "PUT");
      setLinks(items => remove
        ? items.filter(item => item.sketchId !== link.sketchId || item.finishedId !== link.finishedId)
        : [...items, link]);
      setCandidate(""); setConfirmation(null);
      if (!remove) onClosePicker();
      setNotice(remove ? "Vínculo eliminado. Las dos obras se conservan." : "Obras vinculadas.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo guardar el vínculo.");
    } finally { setBusy(false); onBusyChange(false); }
  }

  if (!showPicker && !related.length && !error && !notice) return null;

  return <section className="creative-process" aria-label="Obras relacionadas">
    {related.length > 0 && <h3>Obras relacionadas</h3>}
    {loading && <p role="status">Consultando obras relacionadas…</p>}
    {error && <div role="alert"><p>{error}</p>{!busy && <button className="text-button" onClick={() => {
      setLoading(true); setReload(value => value + 1);
    }}>Volver a consultar</button>}</div>}
    {related.map(({ link, other }) => <div className="process-work" key={`${link.sketchId}-${link.finishedId}`}>
      <button className="process-open" disabled={busy || disabled || loading} onClick={() => onOpen(other)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={other.thumbnailUrl ?? other.previewUrl ?? other.photoUrl} alt="" loading="lazy" decoding="async" />
        <span><small>{link.finishedId === artwork.id ? "Boceto previo" : "Obra a partir de este boceto"}</small>
          <span>{other.title}</span><small>{dateLabel(other.creationDate)}</small></span>
      </button>
      {editable && (confirmation === other.id ? <div className="collection-confirm" role="group" aria-label="Confirmar eliminación del vínculo">
        <p>¿Desvincular estas obras? Ambas seguirán en la galería.</p>
        <button className="text-button" disabled={busy || disabled || loading} onClick={() => change(link, true)}>Sí, desvincular</button>
        <button className="text-button" disabled={busy || disabled || loading} onClick={() => setConfirmation(null)}>Cancelar</button>
      </div> : <button className="text-button" disabled={busy || disabled || loading} onClick={() => setConfirmation(other.id)}>Desvincular</button>)}
    </div>)}
    {editable && showPicker && <div ref={picker} tabIndex={-1} className="related-picker" role="group" aria-label="Relacionar con otra obra">
      <h3>Relacionar con otra obra</h3>
      {candidates.length ? <ValidatedForm onSubmit={event => {
        event.preventDefault();
        if (candidate) change(direction === "sketch" ? { sketchId: artwork.id, finishedId: candidate } : { sketchId: candidate, finishedId: artwork.id });
      }}>
        <Field>Esta obra<select value={direction} disabled={busy || disabled || loading} onChange={event => setDirection(event.target.value)}>
          <option value="sketch">Es un boceto de</option><option value="finished">Tiene como boceto</option>
        </select></Field>
        <Field>Otra obra del mismo niño<select value={candidate} required disabled={busy || disabled || loading} onChange={event => setCandidate(event.target.value)}>
          <option value="">Selecciona una obra</option>
          {candidates.map(item => <option key={item.id} value={item.id}>{item.title} · {dateLabel(item.creationDate)}</option>)}
        </select></Field>
        <button className="button secondary" disabled={busy || disabled || loading || !candidate}>Vincular obras</button>
      </ValidatedForm> : <p>Añade otra obra de este perfil para poder relacionarlas.</p>}
      <button type="button" className="text-button" disabled={busy || disabled || loading} onClick={onClosePicker}>Cancelar</button>
    </div>}
    {notice && <p role="status">{notice}</p>}
  </section>;
}
