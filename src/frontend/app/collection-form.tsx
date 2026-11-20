"use client";

import { useState } from "react";
import { Field, ValidatedForm } from "./form-validation";
import { type Artwork, dateLabel } from "./api";

export type CollectionDraft = { name: string; artworkIds: string[] };

export default function CollectionForm({ artworks, busy, error, onSave, onCancel }: {
  artworks: Artwork[]; busy: boolean; error: string;
  onSave: (draft: CollectionDraft) => void; onCancel: () => void;
}) {
  const [chosen, setChosen] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const matches = artworks.filter(work => work.title.toLocaleLowerCase("es").includes(search.trim().toLocaleLowerCase("es")));
  return <ValidatedForm className="collection-create-form creation-content" onSubmit={event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    onSave({ name: String(data.get("name")).trim(), artworkIds: chosen });
  }}>
    {error && <p className="message error" role="alert">{error}</p>}
    <fieldset disabled={busy} className="collection-form-fields">
      <legend>Datos de la colección</legend>
      <Field>Nombre de la nueva colección<input name="name" maxLength={100} required /></Field>
    </fieldset>
    <fieldset disabled={busy} className="collection-form-fields">
      <legend>Elige sus dibujos</legend>
      <Field>Buscar dibujos para la colección<input type="search" value={search} onChange={event => setSearch(event.target.value)} /></Field>
      <p className="hint" role="status">{chosen.length} {chosen.length === 1 ? "obra seleccionada" : "obras seleccionadas"}</p>
      <div className="collection-select-grid">{matches.map(work => <label key={work.id} className="collection-select-card">
        <input type="checkbox" checked={chosen.includes(work.id)} onChange={event => setChosen(ids => event.target.checked ? [...ids, work.id] : ids.filter(id => id !== work.id))} />
        <img src={work.thumbnailUrl ?? work.previewUrl ?? work.photoUrl} alt="" />
        <span>{work.title}<small>{dateLabel(work.creationDate)}</small></span>
      </label>)}</div>
      {!matches.length && <p className="hint">{artworks.length ? "No hay dibujos con ese nombre." : "Puedes crear la colección y añadir dibujos más adelante."}</p>}
    </fieldset>
    <div className="actions"><button className="button primary" disabled={busy}>Crear colección</button><button type="button" className="button secondary" disabled={busy} onClick={onCancel}>Cancelar</button></div>
  </ValidatedForm>;
}
