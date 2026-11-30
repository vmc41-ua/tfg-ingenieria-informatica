"use client";

import { Field, ValidatedForm } from "./form-validation";

import { useEffect, useRef, useState, type SubmitEvent } from "react";
import CollectionForm, { type CollectionDraft } from "./collection-form";
import OutlineIcon from "./outline-icon";
import ProfileAvatar from "./profile-avatar";
import { api, ApiError, dateLabel, type Artwork, type Profile } from "./api";

export type Collection = { id: string; name: string; artworkIds: string[]; dedication?: string | null; coverArtworkId?: string | null };

export default function ArtworkCollections({ artworks, profiles, inGallery, visible, view, onViewChange, onOpenArtwork, onBusyChange }: {
  artworks: Artwork[];
  profiles: Profile[];
  inGallery: boolean;
  visible: boolean;
  view: string | null;
  onViewChange: (view: string | null) => void;
  onOpenArtwork: (artwork: Artwork, collectionId: string, artworkIds: string[]) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const [collections, setCollections] = useState<Collection[]>([]);
  const [editingCollection, setEditingCollection] = useState(false);
  const [draft, setDraft] = useState<CollectionDraft | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [workSearch, setWorkSearch] = useState("");
  const creating = view === "new";
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const collectionNameField = useRef<HTMLInputElement>(null);
  const editButton = useRef<HTMLButtonElement>(null);
  const createHeading = useRef<HTMLHeadingElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const restoreAddFocus = useRef(false);

  useEffect(() => {
    if (!visible) return;
    if (creating) createHeading.current?.focus();
    else if (restoreAddFocus.current) {
      restoreAddFocus.current = false;
      addButton.current?.focus();
    }
    else if (view) detailHeading.current?.focus();
  }, [creating, view, visible]);
  useEffect(() => { if (editingCollection) collectionNameField.current?.focus(); }, [editingCollection]);
  const selected = collections.find(collection => collection.id === view);
  const artworksById = new Map(artworks.map(artwork => [artwork.id, artwork]));
  const profilesById = new Map(profiles.map(profile => [profile.id, profile]));
  const orderedIds = selected ? [selected.coverArtworkId, ...selected.artworkIds.filter(id => id !== selected.coverArtworkId)].filter((id): id is string => !!id) : [];
  const selectedWorks = orderedIds.flatMap(id => {
    const artwork = artworksById.get(id);
    return artwork ? [artwork] : [];
  });
  const draftCover = draft?.coverArtworkId ? artworksById.get(draft.coverArtworkId) : undefined;
  const query = workSearch.trim().toLocaleLowerCase("es");
  const matchingWorks = artworks.filter(artwork => !query ||
    artwork.title.toLocaleLowerCase("es").includes(query) ||
    profilesById.get(artwork.childProfileId)?.name.toLocaleLowerCase("es").includes(query));

  function changeView(next: string | null) {
    setError("");
    setEditingCollection(false);
    setDraft(null);
    setConfirmDelete(false);
    setWorkSearch("");
    onViewChange(next);
  }

  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const result = await api<Collection[]>("/collections");
        if (active) setCollections(result);
      } catch { if (active) setError("No se pudieron cargar las colecciones."); }
      finally { if (active) setLoading(false); }
    }
    void refresh();
    window.addEventListener("recuerdos-collections-changed", refresh);
    return () => { active = false; window.removeEventListener("recuerdos-collections-changed", refresh); };
  }, []);

  async function perform(action: () => Promise<void>, fallback: string) {
    setBusy(true);
    onBusyChange(true);
    setError("");
    try {
      await action();
    } catch (reason) {
      setError(reason instanceof ApiError && reason.status === 400 ? reason.message : fallback);
    } finally {
      setBusy(false);
      onBusyChange(false);
    }
  }

  function create(draft: CollectionDraft) {
    void perform(async () => {
      const item = await api<Collection>("/collections", "POST", draft);
      setCollections(previous => [...previous, item]);
      changeView(item.id);
    }, "No se pudo crear la colección. Tus datos siguen aquí para que puedas reintentarlo.");
  }

  function startEditingCollection(collection: Collection) {
    setDraft({ name: collection.name, artworkIds: [...collection.artworkIds], dedication: collection.dedication ?? "", coverArtworkId: collection.coverArtworkId ?? collection.artworkIds[0] ?? null });
    setWorkSearch("");
    setConfirmDelete(false);
    setEditingCollection(true);
  }

  function saveCollection(event: SubmitEvent<HTMLFormElement>, collection: Collection) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const desiredName = String(data.get("name")).trim();
    const desiredDedication = String(data.get("dedication")).trim();
    void perform(async () => {
      const desiredIds = draft?.artworkIds ?? collection.artworkIds;
      const desiredCover = draft?.coverArtworkId && desiredIds.includes(draft.coverArtworkId)
        ? draft.coverArtworkId : desiredIds[0] ?? null;
      try {
        for (const id of desiredIds.filter(id => !collection.artworkIds.includes(id)))
          await api(`/collections/${collection.id}/artworks/${id}`, "PUT", { included: true });
        for (const id of collection.artworkIds.filter(id => !desiredIds.includes(id)))
          await api(`/collections/${collection.id}/artworks/${id}`, "PUT", { included: false });
        if (desiredName !== collection.name)
          await api("/collections/" + collection.id, "PUT", { name: desiredName });
        if (desiredDedication !== (collection.dedication ?? "") || desiredCover !== (collection.coverArtworkId ?? null))
          await api(`/collections/${collection.id}/presentation`, "PUT", { dedication: desiredDedication, coverArtworkId: desiredCover });
        const updated = await api<Collection[]>("/collections");
        setCollections(updated);
        setEditingCollection(false);
        setDraft(null);
        setError("");
        editButton.current?.focus();
      } catch (reason) {
        const current = await api<Collection[]>("/collections").catch(() => null);
        if (current) setCollections(current);
        throw reason;
      }
    }, "No se pudieron guardar todos los cambios. La colección se ha actualizado con lo que llegó a guardarse. Revisa el formulario e inténtalo de nuevo.");
  }

  function remove(collection: Collection) {
    void perform(async () => {
      await api("/collections/" + collection.id, "DELETE");
      const remaining = collections.filter(item => item.id !== collection.id);
      setCollections(remaining);
      changeView(null);
    }, "No se pudo eliminar la colección.");
  }


  if (creating) return (
    <section className="collections" aria-labelledby="create-collection-title">
      <header className="section-heading collections-heading">
        <h1 id="create-collection-title" ref={createHeading} tabIndex={-1}>Crear colección</h1>
      </header>
      <CollectionForm artworks={artworks} busy={busy} error={error} onSave={create} onCancel={() => changeView(null)} />
    </section>
  );

  if (!view && inGallery) return (
    <div className="gallery-collections" role="group" aria-label="Colecciones de la galería">
      {collections.length > 0 && <span className="filter-caption">COLECCIONES</span>}
      {collections.map(collection => (
        <button type="button" className="filter-chip" key={collection.id} disabled={busy}
          aria-label={`Abrir colección ${collection.name}`} onClick={() => changeView(collection.id)}>
          <OutlineIcon name="collection" /> {collection.name}
        </button>
      ))}
      <button type="button" className="button secondary" ref={addButton} disabled={busy || loading}
        onClick={() => changeView("new")}><OutlineIcon name="plus" /> Añadir colección</button>
      {error && <p className="message error" role="alert">{error}</p>}
    </div>
  );

  return (
    <section className="collections" aria-labelledby={selected ? "collection-detail-title" : "collections-title"}>
      {!selected ? <>
      {view && !loading && <p className="message error" role="alert">Esta colección ya no está disponible. Elige otra o vuelve a la galería.</p>}
      <header className="section-heading collections-heading">
        <div>
          <h1 id="collections-title">Nuestras colecciones</h1>
          <p className="section-intro">Crea una colección con los dibujos que elijas.</p>
        </div>
        <button type="button" className="button primary" ref={addButton} disabled={busy || loading}
          onClick={() => changeView("new")}>
          <OutlineIcon name="plus" /> Añadir colección
        </button>
      </header>
      {error && <p className="message error" role="alert">{error}</p>}
      {view && !loading && <button type="button" className="button secondary" onClick={() => changeView(null)}>
        Volver a colecciones
      </button>}
      {loading && <p className="hint" role="status">Cargando colecciones…</p>}
      {!loading && !collections.length && <p className="hint collection-empty">Aún no hay colecciones.</p>}
      {collections.length > 0 && <div className="collection-cards" role="group" aria-label="Tus colecciones">
        {collections.map(item=>{
          const cover = [item.coverArtworkId, ...item.artworkIds.filter(id => id !== item.coverArtworkId)].filter((id): id is string => !!id).flatMap(id => {
            const artwork = artworksById.get(id);
            return artwork ? [artwork] : [];
          }).slice(0, item.coverArtworkId ? 1 : 4);
          return <button type="button" className="collection-card" key={item.id} aria-label={`Abrir colección ${item.name}`} disabled={busy} onClick={() => changeView(item.id)}>
            <span className={`collection-cover${cover.length===1?" single-cover":""}`} aria-hidden="true">{cover.length?cover.map(work=><img key={work.id} src={work.thumbnailUrl??work.previewUrl??work.photoUrl} alt="" loading="lazy"/>):<OutlineIcon name="collection"/>}</span>
            <span className="collection-card-caption"><strong>{item.name}</strong><small>{item.artworkIds.length} {item.artworkIds.length===1?"obra":"obras"}</small></span>
          </button>;
        })}
      </div>}
      </> : (
        <>
          <button type="button" className="text-button collection-back" disabled={busy} onClick={() => {
            restoreAddFocus.current = true;
            changeView(null);
          }}>Volver a colecciones</button>
          <header className="section-heading collections-heading collection-detail-heading">
            <div>
              <p className="collection-kind">Colección</p>
              <h1 id="collection-detail-title" ref={detailHeading} tabIndex={-1}>{selected.name}</h1>
              <p className="collection-count">{selectedWorks.length} {selectedWorks.length === 1 ? "obra" : "obras"}</p>
              {!!selectedWorks.length && <p className="collection-authors">{[...new Set(selectedWorks.map(work => profilesById.get(work.childProfileId)?.name).filter(Boolean))].join(" · ")}</p>}
            </div>
            <div className="collection-actions">
              <button type="button" className="button primary" ref={editButton} disabled={busy}
                aria-expanded={editingCollection} aria-controls="collection-edit-form" onClick={() => {
                  if (editingCollection) { setEditingCollection(false); setDraft(null); }
                  else startEditingCollection(selected);
                }}>
                <OutlineIcon name="edit" /> {editingCollection ? "Cancelar edición" : "Editar colección"}
              </button>
              {!editingCollection && <>
                <details className="collection-action-menu">
                  <summary className="button secondary"><OutlineIcon name="download" /> Descargar</summary>
                  <div role="group" aria-label="Descargar colección">
                    <button className="text-button" disabled={busy || !selected.artworkIds.length} onClick={() => {
                      void perform(async () => {
                        const { downloadAlbum } = await import("./collection-album");
                        const included = selected.artworkIds.map(id => artworks.find(artwork => artwork.id === id));
                        if (included.some(artwork => !artwork)) throw new Error("Faltan obras de la colección.");
                        await downloadAlbum(selected.name, included as Artwork[], profiles, selected.dedication, selected.coverArtworkId);
                      }, "No se pudo generar el álbum. Actualiza la página para comprobar las obras disponibles e inténtalo de nuevo.");
                    }}>Álbum en PDF</button>
                    <button className="text-button" disabled={busy || !selected.artworkIds.length} onClick={() => {
                      void perform(async () => {
                        const response = await fetch(`/api/collections/${selected.id}/archive`, { cache: "no-store", signal: AbortSignal.timeout(120_000) });
                        if (!response.ok) throw new Error("No se pudo descargar la colección.");
                        const url = URL.createObjectURL(await response.blob());
                        const link = document.createElement("a");
                        link.href = url; link.download = `Recuerdos - ${selected.name.replace(/[^\p{L}\p{N} ._-]/gu, "-")}.zip`;
                        document.body.append(link); link.click(); link.remove();
                        window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
                      }, "No se pudo descargar la colección. Actualiza la página para comprobar las obras disponibles e inténtalo de nuevo.");
                    }}>Originales y datos (ZIP)</button>
                  </div>
                </details>
                <details className="collection-action-menu collection-more-menu">
                  <summary className="text-button">Más opciones</summary>
                  <div role="group" aria-label="Más opciones de la colección">
                    <button className="text-button danger-text" disabled={busy} onClick={event => {
                      setConfirmDelete(true);
                      event.currentTarget.closest("details")?.removeAttribute("open");
                    }}>Eliminar colección</button>
                  </div>
                </details>
              </>}
            </div>
          </header>
          {error && <p className="message error" role="alert">{error}</p>}
          {editingCollection && draft ? <ValidatedForm id="collection-edit-form" className="collection-create-form collection-edit-form" onSubmit={event => saveCollection(event, selected)}>
            <div className="collection-form-fields collection-edit-fields">
              <Field>Nombre de la colección<input ref={collectionNameField} name="name" maxLength={100} required defaultValue={draft.name} /></Field>
              <Field>Dedicatoria (opcional)<textarea name="dedication" maxLength={500} rows={3} defaultValue={draft.dedication} /></Field>
            </div>
            <div className="collection-cover-editor">
              <Field>Portada<select value={draft.coverArtworkId ?? ""} disabled={busy || !draft.artworkIds.length} onChange={event => setDraft(value => value ? { ...value, coverArtworkId: event.target.value || null } : value)}>
                {draft.artworkIds.length ? draft.artworkIds.map(id => <option value={id} key={id}>{artworksById.get(id)?.title ?? "Dibujo"}</option>) : <option value="">Se elegirá al añadir un dibujo</option>}
              </select></Field>
              {draftCover && <img src={draftCover.thumbnailUrl ?? draftCover.previewUrl ?? draftCover.photoUrl} alt={`Portada: ${draftCover.title}`} />}
            </div>
            <fieldset className="collection-works collection-edit-works">
              <legend>Obras de la colección</legend>
              {!!artworks.length && <Field>Buscar dibujos<input type="search" value={workSearch}
                onChange={event => setWorkSearch(event.target.value)} /></Field>}
              <p className="hint" role="status">{draft.artworkIds.length} {draft.artworkIds.length === 1 ? "dibujo seleccionado" : "dibujos seleccionados"}</p>
              {matchingWorks.length ? <ul>{matchingWorks.map(artwork => (
                <li key={artwork.id}>
                  <label>
                    <input type="checkbox" checked={draft.artworkIds.includes(artwork.id)} disabled={busy}
                      onChange={event => setDraft(value => {
                        if (!value) return value;
                        const artworkIds = event.target.checked ? [...value.artworkIds, artwork.id] : value.artworkIds.filter(id => id !== artwork.id);
                        return { ...value, artworkIds, coverArtworkId: artworkIds.includes(value.coverArtworkId ?? "") ? value.coverArtworkId : artworkIds[0] ?? null };
                      })} />
                    <img className="collection-work-preview" src={artwork.thumbnailUrl ?? artwork.previewUrl ?? artwork.photoUrl} alt="" loading="lazy" />
                    <span>{artwork.title}<small>{profilesById.get(artwork.childProfileId)?.name} · {dateLabel(artwork.creationDate)}</small></span>
                  </label>
                </li>
              ))}</ul> : <p className="hint">{artworks.length ? "No hay dibujos con esa búsqueda." : "Añade dibujos a la galería para poder incluirlos aquí."}</p>}
            </fieldset>
            <div className="actions"><button className="button primary" disabled={busy}>{busy ? "Guardando…" : "Guardar cambios"}</button><button type="button" className="button secondary" disabled={busy} onClick={() => { setEditingCollection(false); setDraft(null); editButton.current?.focus(); }}>Cancelar</button></div>
          </ValidatedForm> : <>
          {selected.dedication && <blockquote className="collection-dedication">{selected.dedication}</blockquote>}
          {selectedWorks.length > 0 ? (
            <ul className="collection-gallery" aria-label="Galería de la colección">
              {selectedWorks.map((artwork, index) => {
                const profile = profilesById.get(artwork.childProfileId);
                return (
                  <li className="artwork-card" key={artwork.id}>
                    <button id={`collection-artwork-${artwork.id}`} className="card-link" type="button" disabled={busy} onClick={() => onOpenArtwork(artwork, selected.id, selectedWorks.map(item => item.id))}>
                      <img src={artwork.previewUrl ?? artwork.thumbnailUrl ?? artwork.photoUrl} alt="" loading={index === 0 ? "eager" : "lazy"} decoding="async" />
                      <div className="card-caption">
                        {index === 0 && <span className="collection-cover-label">Portada</span>}
                        <h2>{artwork.title}</h2>
                        <p className="profile-name">{profile && <><ProfileAvatar profile={profile} />{profile.name} · </>}{dateLabel(artwork.creationDate)}</p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : <div className="empty"><h2>Esta colección está vacía</h2><p>Usa «Editar colección» para añadir dibujos de la galería.</p></div>}
          </>}
          {confirmDelete && (
            <div className="collection-confirm">
              <p>¿Eliminar la colección «{selected.name}»? Sus obras seguirán en la galería.</p>
              <div className="actions">
                <button className="button primary" disabled={busy} onClick={() => remove(selected)}>Confirmar eliminación</button>
                <button className="button secondary" disabled={busy} onClick={() => setConfirmDelete(false)}>Cancelar</button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
