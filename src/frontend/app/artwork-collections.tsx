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
  const [renaming, setRenaming] = useState(false);
  const [editingPresentation, setEditingPresentation] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editingWorks, setEditingWorks] = useState(false);
  const [workSearch, setWorkSearch] = useState("");
  const creating = view === "new";
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const presentationField = useRef<HTMLTextAreaElement>(null);
  const presentationButton = useRef<HTMLButtonElement>(null);
  const editButton = useRef<HTMLButtonElement>(null);
  const worksHeading = useRef<HTMLLegendElement>(null);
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
  useEffect(() => {
    if (editingWorks) worksHeading.current?.focus();
  }, [editingWorks]);
  useEffect(() => { if (editingPresentation) presentationField.current?.focus(); }, [editingPresentation]);
  const selected = collections.find(collection => collection.id === view);
  const artworksById = new Map(artworks.map(artwork => [artwork.id, artwork]));
  const profilesById = new Map(profiles.map(profile => [profile.id, profile]));
  const orderedIds = selected ? [selected.coverArtworkId, ...selected.artworkIds.filter(id => id !== selected.coverArtworkId)].filter((id): id is string => !!id) : [];
  const selectedWorks = orderedIds.flatMap(id => {
    const artwork = artworksById.get(id);
    return artwork ? [artwork] : [];
  });
  const query = workSearch.trim().toLocaleLowerCase("es");
  const matchingWorks = artworks.filter(artwork => !query ||
    artwork.title.toLocaleLowerCase("es").includes(query) ||
    profilesById.get(artwork.childProfileId)?.name.toLocaleLowerCase("es").includes(query));

  function changeView(next: string | null) {
    setError("");
    setRenaming(false);
    setEditingPresentation(false);
    setConfirmDelete(false);
    setEditingWorks(false);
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

  function rename(event: SubmitEvent<HTMLFormElement>, collection: Collection) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name")).trim();
    void perform(async () => {
      await api("/collections/" + collection.id, "PUT", { name });
      setCollections(previous => previous.map(item => item.id === collection.id ? { ...item, name } : item));
      setRenaming(false);
    }, "No se pudo cambiar el nombre.");
  }

  function remove(collection: Collection) {
    void perform(async () => {
      await api("/collections/" + collection.id, "DELETE");
      const remaining = collections.filter(item => item.id !== collection.id);
      setCollections(remaining);
      changeView(null);
    }, "No se pudo eliminar la colección.");
  }

  function toggle(collection: Collection, artworkId: string, included: boolean) {
    const previousIds = collection.artworkIds;
    const remaining = previousIds.filter(id => id !== artworkId);
    const artworkIds = included ? [...remaining, artworkId] : remaining;
    void perform(async () => {
      setCollections(previous => previous.map(item => item.id === collection.id ? { ...item, artworkIds } : item));
      try {
        await api(`/collections/${collection.id}/artworks/${artworkId}`, "PUT", { included });
        const updated = await api<Collection[]>("/collections");
        setCollections(updated);
      } catch (reason) {
        setCollections(previous => previous.map(item => item.id === collection.id ? { ...item, artworkIds: previousIds } : item));
        throw reason;
      }
    }, "No se pudo actualizar la colección.");
  }

  if (creating) return (
    <section aria-labelledby="create-collection-title">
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
          <p className="section-intro">Reúne sus dibujos por temas, etapas o momentos.</p>
        </div>
        <button type="button" className="button primary" ref={addButton} disabled={busy || loading}
          onClick={() => changeView("new")}>
          <OutlineIcon name="plus" /> Añadir colección
        </button>
      </header>
      {error && <p className="message error" role="alert">{error}</p>}
      {view && !loading && <button type="button" className="button secondary" onClick={() => changeView(null)}>
        {inGallery ? "Volver a la galería" : "Volver a colecciones"}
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
          }}>{inGallery ? "Volver a la galería" : "Volver a colecciones"}</button>
          <header className="section-heading collections-heading">
            <div>
              <h1 id="collection-detail-title" ref={detailHeading} tabIndex={-1}>{selected.name}</h1>
              <p className="collection-count">{selectedWorks.length} {selectedWorks.length === 1 ? "obra" : "obras"}</p>
              {!!selectedWorks.length && <p className="collection-authors">{[...new Set(selectedWorks.map(work => profilesById.get(work.childProfileId)?.name).filter(Boolean))].join(" · ")}</p>}
            </div>
            <button type="button" className="button primary" ref={editButton} disabled={busy}
              aria-expanded={editingWorks} aria-controls="collection-works-picker" onClick={() => setEditingWorks(!editingWorks)}>
              <OutlineIcon name="collection" /> {editingWorks ? "Cerrar edición" : "Editar obras"}
            </button>
          </header>
          {selected.dedication && <blockquote className="collection-dedication">{selected.dedication}</blockquote>}
          {error && <p className="message error" role="alert">{error}</p>}
          {editingPresentation && <ValidatedForm id="collection-presentation" className="collection-presentation-form form-grid" onSubmit={event => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            const dedication = String(data.get("dedication")).trim();
            const coverArtworkId = String(data.get("cover")) || null;
            void perform(async () => {
              await api(`/collections/${selected.id}/presentation`, "PUT", { dedication, coverArtworkId });
              setCollections(items => items.map(item => item.id === selected.id ? { ...item, dedication, coverArtworkId } : item));
              setEditingPresentation(false);
              presentationButton.current?.focus();
            }, "No se pudo guardar la presentación.");
          }}>
            <Field>Dedicatoria (opcional)<textarea ref={presentationField} disabled={busy} name="dedication" defaultValue={selected.dedication ?? ""} maxLength={500} rows={3} /></Field>
            <Field>Portada<select disabled={busy} name="cover" defaultValue={selected.coverArtworkId ?? ""}><option value="">Automática</option>{selectedWorks.map(work => <option value={work.id} key={work.id}>{work.title}</option>)}</select></Field>
            <div className="actions"><button className="button primary" disabled={busy}>Guardar presentación</button><button className="button secondary" type="button" disabled={busy} onClick={() => { setEditingPresentation(false); presentationButton.current?.focus(); }}>Cancelar</button></div>
          </ValidatedForm>}
          {editingWorks && (
            <fieldset className="collection-works" id="collection-works-picker">
              <legend ref={worksHeading} tabIndex={-1}>Obras de la colección</legend>
              {!!artworks.length && <Field>Buscar obras para añadir<input type="search" value={workSearch}
                onChange={event => setWorkSearch(event.target.value)} /></Field>}
              {matchingWorks.length ? <ul>{matchingWorks.map(artwork => (
                <li key={artwork.id}>
                  <label>
                    <input type="checkbox" checked={selected.artworkIds.includes(artwork.id)} disabled={busy}
                      onChange={event => toggle(selected, artwork.id, event.target.checked)} />
                    <img className="collection-work-preview" src={artwork.thumbnailUrl ?? artwork.previewUrl ?? artwork.photoUrl} alt="" loading="lazy" />
                    <span>{artwork.title}<small>{dateLabel(artwork.creationDate)}</small></span>
                  </label>
                </li>
              ))}</ul> : <p className="hint">{artworks.length ? "No hay obras con esa búsqueda." : "Añade obras a la galería para poder incluirlas aquí."}</p>}
              <button type="button" className="button secondary" disabled={busy} onClick={() => {
                setEditingWorks(false);
                editButton.current?.focus();
              }}>Ver colección</button>
            </fieldset>
          )}
          {selectedWorks.length > 0 ? (
            <ul className="collection-gallery" aria-label="Galería de la colección">
              {selectedWorks.map((artwork, index) => {
                const profile = profilesById.get(artwork.childProfileId);
                return (
                  <li className={index === 0 ? "artwork-card collection-featured" : "artwork-card"} key={artwork.id}>
                    <button id={`collection-artwork-${artwork.id}`} className="card-link" type="button" disabled={busy} onClick={() => onOpenArtwork(artwork, selected.id, selectedWorks.map(item => item.id))}>
                      <img src={index === 0 ? artwork.previewUrl ?? artwork.thumbnailUrl ?? artwork.photoUrl :
                        artwork.thumbnailUrl ?? artwork.previewUrl ?? artwork.photoUrl} alt="" loading={index === 0 ? "eager" : "lazy"} decoding="async" />
                      <div className="card-caption">
                        <h2>{artwork.title}</h2>
                        <p className="profile-name">{profile && <><ProfileAvatar profile={profile} />{profile.name} · </>}{dateLabel(artwork.creationDate)}</p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : !editingWorks && <div className="empty"><h2>Esta colección está vacía</h2><p>Usa «Editar obras» para añadir dibujos de la galería.</p></div>}
          <div className="collection-tools">
            <div className="actions" role="group" aria-label="Exportar colección">
              <button className="text-button" disabled={busy || !selected.artworkIds.length} onClick={() => {
                void perform(async () => {
                  const { downloadAlbum } = await import("./collection-album");
                  const included = selected.artworkIds.map(id => artworks.find(artwork => artwork.id === id));
                  if (included.some(artwork => !artwork)) throw new Error("Faltan obras de la colección.");
                  await downloadAlbum(selected.name, included as Artwork[], profiles, selected.dedication, selected.coverArtworkId);
                }, "No se pudo generar el álbum. Actualiza la página para comprobar las obras disponibles e inténtalo de nuevo.");
              }}>Descargar álbum en PDF</button>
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
              }}>Descargar originales y datos (ZIP)</button>
            </div>
            <div className="actions" role="group" aria-label="Gestionar colección">
              <button className="text-button" ref={presentationButton} disabled={busy} aria-expanded={editingPresentation} aria-controls="collection-presentation" onClick={() => { setEditingPresentation(!editingPresentation); setRenaming(false); }}>Portada y dedicatoria</button>
              <button className="text-button" disabled={busy} onClick={() => {
                setRenaming(true);
                setConfirmDelete(false);
              }}>Cambiar nombre</button>
              <button className="text-button" disabled={busy} onClick={() => {
                setConfirmDelete(true);
                setRenaming(false);
              }}>Eliminar colección</button>
            </div>
          </div>
          {renaming && (
            <ValidatedForm key={selected.id} className="form-grid" onSubmit={event => rename(event, selected)}>
              <Field>Nuevo nombre<input name="name" defaultValue={selected.name} maxLength={100} required /></Field>
              <div className="actions">
                <button className="button primary" disabled={busy}>Guardar nombre</button>
                <button className="button secondary" type="button" disabled={busy} onClick={() => setRenaming(false)}>Cancelar</button>
              </div>
            </ValidatedForm>
          )}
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
