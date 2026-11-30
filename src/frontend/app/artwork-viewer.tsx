"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { dateLabel, originalStatuses, type Artwork, type Profile } from "./api";
import ArtworkAnnotations from "./artwork-annotations";
import ArtworkMembership from "./artwork-membership";
import OriginalStatus from "./original-status";
import VoiceNote from "./voice-note";
import CreativeProcess from "./creative-process";
import OutlineIcon from "./outline-icon";

export default function ArtworkViewer({ artwork, profile, artworks, busy, onBusyChange, onClose, closeButton, onEdit, onDelete, onFavorite, onStatus, onLabels, onVoice, onOpen, previous, next, position, total, fromCollection }: {
  artwork: Artwork; profile?: Profile; artworks: Artwork[]; busy: boolean; onBusyChange: (busy: boolean) => void; onClose: () => void;
  closeButton: RefObject<HTMLButtonElement | null>; onEdit: () => void; onDelete: () => void; onFavorite: () => void;
  onStatus: (status: Artwork["originalStatus"]) => void; onLabels: (labels: string[]) => void; onVoice: (exists: boolean) => void;
  onOpen: (artwork: Artwork) => void; previous?: Artwork; next?: Artwork; position: number; total: number; fromCollection: boolean;
}) {
  const [more, setMore] = useState(false);
  const [collectionEditMode, setCollectionEditMode] = useState(false);
  const [showRelatedPicker, setShowRelatedPicker] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const options = useRef<HTMLDivElement>(null);
  const optionsButton = useRef<HTMLButtonElement>(null);
  const deleteHeading = useRef<HTMLHeadingElement>(null);
  const editable = profile?.canManage === true;
  const editingCollectionArtwork = editable && (!fromCollection || collectionEditMode);
  useEffect(() => { setShowRelatedPicker(false); setMore(false); setCollectionEditMode(false); }, [artwork.id, fromCollection]);
  useEffect(() => {
    if (!more) return;
    function outside(event: PointerEvent) { if (!options.current?.contains(event.target as Node)) setMore(false); }
    function escape(event: KeyboardEvent) { if (event.key === "Escape") { setMore(false); optionsButton.current?.focus(); } }
    document.addEventListener("pointerdown", outside); document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, [more]);
  useEffect(() => { if (confirmDelete) deleteHeading.current?.focus(); }, [confirmDelete]);
  return <>
    <div className="viewer-navigation">
      <button ref={closeButton} className="text-button viewer-back" aria-label="Cerrar detalle" type="button" disabled={busy} onClick={onClose}><OutlineIcon name="back" />{fromCollection ? "Volver a la colección" : "Volver a la galería"}</button>
      {total > 1 && <div className="viewer-pagination" aria-label="Recorrer obras">
        <button className="viewer-icon" aria-label="Obra anterior" title="Obra anterior" disabled={busy || !previous} onClick={() => previous && onOpen(previous)}><OutlineIcon name="previous" /></button>
        <span aria-live="polite">{position} de {total}</span>
        <button className="viewer-icon" aria-label="Obra siguiente" title="Obra siguiente" disabled={busy || !next} onClick={() => next && onOpen(next)}><OutlineIcon name="next" /></button>
      </div>}
    </div>
    <ArtworkAnnotations artwork={artwork} editable={editingCollectionArtwork} onLabelsChange={onLabels} onBusyChange={onBusyChange} actions={<>
      {(!fromCollection || collectionEditMode) && <>
        <button className="viewer-icon" type="button" title="Favorito" aria-label={`Favorito: ${artwork.title}`} aria-pressed={artwork.isFavorite} disabled={busy} onClick={onFavorite}><OutlineIcon name="favorite" /></button>
        <ArtworkMembership artworkId={artwork.id} disabled={busy} onBusyChange={onBusyChange} compact />
        <a className="viewer-icon" href={artwork.photoUrl + "?download=true"} download aria-label="Descargar fotografía" title="Descargar fotografía"><OutlineIcon name="download" /></a>
      </>}
      {fromCollection && editable && !collectionEditMode && <button className="button primary viewer-edit" disabled={busy} onClick={() => setCollectionEditMode(true)}><OutlineIcon name="edit" />Editar obra</button>}
      {editable && (!fromCollection || collectionEditMode) && <button className="button primary viewer-edit" disabled={busy} onClick={onEdit}><OutlineIcon name="edit" />Editar fotografía y datos</button>}
      {fromCollection && collectionEditMode && <button className="button secondary" disabled={busy} onClick={() => setCollectionEditMode(false)}>Terminar edición</button>}
      {editingCollectionArtwork && <div className="viewer-more" ref={options}>
        <button className="viewer-icon" ref={optionsButton} type="button" aria-label="Más opciones" title="Más opciones" disabled={busy} aria-expanded={more} onClick={() => setMore(!more)}><OutlineIcon name="more" /></button>
        {more && <div className="viewer-options" role="group" aria-label="Más opciones de la obra"><button className="text-button" type="button" onClick={() => { setMore(false); setShowRelatedPicker(true); }}>Relacionar con otra obra</button><button className="text-button danger-text" type="button" onClick={() => { setMore(false); setConfirmDelete(true); }}><OutlineIcon name="trash" />Eliminar obra</button></div>}
      </div>}
    </>} />
    <div className="viewer-caption">
      <h1>{artwork.title}</h1>
      <p className="viewer-author">{profile?.name} · {dateLabel(artwork.creationDate)}</p>
      {artwork.description && <p className="viewer-story">{artwork.description}</p>}
    </div>
    <div className="viewer-supplements">
      <VoiceNote artwork={artwork} disabled={busy} editable={editingCollectionArtwork} onBusyChange={onBusyChange} onChange={onVoice} />
      {fromCollection ? <div className="viewer-record-summary">
        <p>Original {originalStatuses[artwork.originalStatus].toLocaleLowerCase("es")}</p>
        {artwork.creationPlace && <p>Lugar de creación · {artwork.creationPlace}</p>}
        {artwork.originalLocation && <p>Ubicación del original · {artwork.originalLocation}</p>}
      </div> : <details className="viewer-record"><summary>Original {originalStatuses[artwork.originalStatus].toLocaleLowerCase("es")}</summary>
        {editable && <OriginalStatus value={artwork.originalStatus} disabled={busy} onChange={onStatus} />}
        {artwork.creationPlace && <p>Lugar de creación · {artwork.creationPlace}</p>}
        {artwork.originalLocation && <p>Ubicación del original · {artwork.originalLocation}</p>}
      </details>}
      <CreativeProcess key={artwork.id} showPicker={editingCollectionArtwork && showRelatedPicker} onClosePicker={() => { setShowRelatedPicker(false); optionsButton.current?.focus(); }} artwork={artwork} disabled={busy} artworks={artworks} editable={editingCollectionArtwork} onBusyChange={onBusyChange} onOpen={onOpen} />
    </div>
    {confirmDelete && <div className="viewer-delete collection-confirm" role="group" aria-label="Confirmar eliminación de la obra">
      <h2 tabIndex={-1} ref={deleteHeading}>Eliminar obra</h2>
      <p>¿Eliminar «{artwork.title}» y su fotografía? También desaparecerá de las colecciones y favoritos de la familia. Esta acción es permanente.</p>
      <div className="actions"><button className="button primary" disabled={busy} onClick={onDelete}>Confirmar eliminación</button><button className="button secondary" disabled={busy} onClick={() => { setConfirmDelete(false); optionsButton.current?.focus(); }}>Cancelar</button></div>
    </div>}
  </>;
}
