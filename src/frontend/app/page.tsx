"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent } from "react";
import DateField from "./date-field";
import ArtworkUpload from "./artwork-upload";
import ArtworkViewer from "./artwork-viewer";
import ArtworkEditor from "./artwork-editor";
import ArtworkCollections from "./artwork-collections";
import ProfileSharing from "./profile-sharing";
import OutlineIcon from "./outline-icon";
import { Field, ValidatedForm } from "./form-validation";
import { api, ApiError, dateLabel, type Artwork, type Profile } from "./api";
import logo from "../../../assets/branding/logo-oficial.png";

export default function Home() {
  const [email, setEmail] = useState<string | null | undefined>();
  const [registering, setRegistering] = useState(false);
  const [accessErrors, setAccessErrors] = useState<Record<string, string>>({});
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [sharing, setSharing] = useState<Profile | null>(null);
  const [invitation, setInvitation] = useState("");
  const [artworks, setArtworks] = useState<Artwork[]>([]);
  const [panel, setPanel] = useState<"gallery" | "profiles" | "upload" | "collections">("gallery");
  const [collectionView, setCollectionView] = useState<string | null>(null);
  const [selectedArtwork, setSelectedArtwork] = useState<Artwork | null>(null);
  const [editingArtwork, setEditingArtwork] = useState<Artwork | null>(null);
  const [artworkSequence, setArtworkSequence] = useState<string[]>([]);
  const detailRegion = useRef<HTMLElement | null>(null);
  const detailCloseButton = useRef<HTMLButtonElement | null>(null);
  const galleryReturn = useRef<{ id: string; top: number; collection: boolean } | null>(null);
  const returnToArtwork = useRef<string | null>(null);
  const [uploadVisited, setUploadVisited] = useState(false);
  const [pendingUploadCount, setPendingUploadCount] = useState(0);
  const [search, setSearch] = useState("");
  const [child, setChild] = useState("");
  const [status, setStatus] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [order, setOrder] = useState("recent");
  const [editing, setEditing] = useState<Profile | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [confirmProfileDelete, setConfirmProfileDelete] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadVersion, setLoadVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const profileFormHeading = useRef<HTMLHeadingElement>(null);


  function rememberCollection(id: string | null, origin: "gallery" | "collections") {
    const url = new URL(window.location.href);
    if (id && id !== "new") url.searchParams.set("collection", id);
    else url.searchParams.delete("collection");
    if (origin === "collections") url.searchParams.set("section", origin);
    else url.searchParams.delete("section");
    if (url.href !== window.location.href) window.history.pushState(null, "", url);
  }

  useEffect(() => {
    function restoreCollection() {
      const params = new URLSearchParams(window.location.search);
      const id = params.get("collection");
      setCollectionView(id && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id) ? id : null);
      setPanel(params.get("section") === "collections" ? "collections" : "gallery");
      setSelectedArtwork(null);
    }
    restoreCollection();
    window.addEventListener("popstate", restoreCollection);
    return () => window.removeEventListener("popstate", restoreCollection);
  }, []);

  useEffect(() => {
    if (loading || loadFailed || (panel !== "gallery" && panel !== "collections")) return;
    if (selectedArtwork) {
      detailCloseButton.current?.focus({ preventScroll: true });
      detailRegion.current?.scrollIntoView({ block: "start" });
    } else if (returnToArtwork.current) {
      const origin = galleryReturn.current;
      const card = document.getElementById((origin?.collection ? "collection-artwork" : "artwork") + "-" + returnToArtwork.current);
      returnToArtwork.current = null;
      requestAnimationFrame(() => { card?.focus({ preventScroll: true }); if (origin) window.scrollTo({ top: origin.top }); card?.scrollIntoView({ block: "nearest" }); });
      galleryReturn.current = null;
    }
  }, [selectedArtwork?.id, panel, loading, loadFailed]);

  function openArtwork(artwork: Artwork, sequence?: string[]) {
    if (!selectedArtwork) {
      galleryReturn.current = { id: artwork.id, top: window.scrollY, collection: !!collectionView };
      setArtworkSequence(sequence ?? filtered.map(item => item.id));
    }
    setSelectedArtwork(artwork);
  }
  function closeArtwork() {
    returnToArtwork.current = galleryReturn.current?.id ?? selectedArtwork?.id ?? null;
    setSelectedArtwork(null);
  }
  function startUpload() {
    if (busy || loading || loadFailed) return;
    if (!profiles.length) { navigate(true); return; }
    setEditingArtwork(null);
    setUploadVisited(true);
    setPanel("upload");
    setError(""); setNotice("");
  }

  useEffect(() => { if (!email) { setUploadVisited(false); setPendingUploadCount(0); } }, [email]);

  function showCollections() {
    setEditingArtwork(null);
    setPanel("collections");
    setCollectionView(null);
    setSelectedArtwork(null);
    setError("");
    setNotice("");
    rememberCollection(null, "collections");
  }


  useEffect(() => {
    function readInvitation() {
      const code = new URLSearchParams(window.location.hash.slice(1)).get("invitacion");
      setInvitation(code && /^[0-9a-f]{64}$/i.test(code) ? code : "");
    }
    readInvitation();
    window.addEventListener("hashchange", readInvitation);
    return () => window.removeEventListener("hashchange", readInvitation);
  }, []);

  useEffect(() => { setSharing(null); }, [panel]);

  function acceptInvitation() {
    void perform(async () => {
      await api("/child-profiles/invitations/accept", "POST", { code: invitation });
      setInvitation("");
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      showGallery();
      setLoadVersion(value => value + 1);
      setNotice("Ya tienes acceso al perfil compartido.");
    }, "No se pudo aceptar la invitación. Puede que ya se haya usado o haya caducado.");
  }

  useEffect(() => {
    let active = true;
    api<{ email: string }>("/account/session").then(
      result => { if (active) setEmail(result.email); },
      reason => {
        if (!active) return;
        setEmail(null);
        if (!(reason instanceof ApiError && reason.status === 401)) setError("No se pudo conectar con Recuerdos. Comprueba que la API está en marcha.");
      },
    );
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!email) return;
    let active = true;
    setLoading(true);
    setLoadFailed(false);
    Promise.all([api<Profile[]>("/child-profiles"), api<Artwork[]>("/artworks")]).then(
      ([savedProfiles, savedArtworks]) => { if (active) { setProfiles(savedProfiles); setArtworks(savedArtworks); setLoading(false); } },
      reason => {
        if (!active) return;
        setLoading(false);
        if (reason instanceof ApiError && reason.status === 401) setEmail(null);
        else { setLoadFailed(true); setError("No se pudo cargar la galería. Puedes volver a intentarlo."); }
      },
    );
    return () => { active = false; };
  }, [email, loadVersion]);

  useEffect(() => {
    if (formOpen) profileFormHeading.current?.focus();
  }, [formOpen]);

  async function perform(action: () => Promise<void>, fallback: string | ((reason: unknown) => string)) {
    setBusy(true);
    setError("");
    setNotice("");
    try { await action(); }
    catch (reason) {
      if (reason instanceof ApiError && reason.status === 401 && email) {
        setEmail(null);
        setProfiles([]);
        setArtworks([]);
        setError("La sesión ha terminado. Vuelve a entrar.");
      } else setError(reason instanceof ApiError && [400, 409].includes(reason.status) ? reason.message : typeof fallback === "function" ? fallback(reason) : fallback);
    } finally { setBusy(false); }
  }

  function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const nextErrors: Record<string, string> = {};
    for (const name of ["email", "password"]) {
      const input = form.elements.namedItem(name) as HTMLInputElement;
      const message = accessFieldError(input, registering);
      if (message) nextErrors[name] = message;
    }
    setAccessErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      (form.elements.namedItem(Object.keys(nextErrors)[0]) as HTMLInputElement).focus();
      return;
    }
    const fields = new FormData(form);
    const credentials = { email: String(fields.get("email")), password: String(fields.get("password")) };
    void perform(async () => {
      if (registering) await api("/account/register", "POST", credentials);
      await api("/account/login", "POST", credentials);
      const session = await api<{ email: string }>("/account/session");
      setEmail(session.email);
    }, reason => {
      if (reason instanceof ApiError && reason.status === 401) return "El correo o la contraseña no son correctos.";
      if (!(reason instanceof ApiError)) return "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo.";
      return registering ? "No se pudo crear tu cuenta. Inténtalo de nuevo más tarde." : "No se pudo iniciar sesión. Inténtalo de nuevo más tarde.";
    });
  }

  function navigate(showForm: boolean, profile: Profile | null = null) {
    setEditingArtwork(null);
    setSharing(null);
    setCollectionView(null);
    setSelectedArtwork(null);
    rememberCollection(null, "gallery");
    setPanel("profiles");
    setFormOpen(showForm);
    setEditing(profile);
    setConfirmProfileDelete(null);
    setError("");
    setNotice("");
  }

  function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const data = { name: String(fields.get("name")).trim(), birthDate: String(fields.get("birthDate")) };
    const currentProfile = editing;
    void perform(async () => {
      if (currentProfile) {
        await api(`/child-profiles/${currentProfile.id}`, "PUT", data);
        setProfiles(items => items.map(item => item.id === currentProfile.id ? { ...item, ...data } : item));
      } else {
        const profile = await api<Profile>("/child-profiles", "POST", data);
        setProfiles(items => [...items, profile]);
      }
      navigate(false);
      setNotice(currentProfile ? "Perfil actualizado." : "Perfil creado.");
    }, "No se pudo guardar el perfil.");
  }

  function deleteProfile(profile: Profile) {
    void perform(async () => {
      await api(`/child-profiles/${profile.id}`, "DELETE");
      setProfiles(items => items.filter(item => item.id !== profile.id));
      setConfirmProfileDelete(null);
      setNotice("Perfil eliminado.");
    }, "No se pudo eliminar el perfil.");
  }

  function logout() {
    void perform(async () => {
      await api("/account/logout", "POST");
      setEmail(null);
      setProfiles([]);
      setArtworks([]);
      navigate(false);
    }, "No se pudo cerrar la sesión.");
  }

  const profileById = new Map(profiles.map(profile => [profile.id, profile]));
  const words = normalizeSearch(search).trim().split(/\s+/).filter(Boolean);
  const filtered = artworks.filter(artwork => {
    const content = normalizeSearch(`${artwork.title} ${artwork.description ?? ""} ${(artwork.labels ?? []).join(" ")}`);
    return (!child || artwork.childProfileId === child) &&
      (!status || String(artwork.originalStatus) === status) &&
      (!favoritesOnly || artwork.isFavorite === true) &&
      words.every(word => content.includes(word));
  }).sort((a, b) => order === "oldest" ? a.creationDate.localeCompare(b.creationDate) : b.creationDate.localeCompare(a.creationDate));

  function showGallery() {
    setEditingArtwork(null);
    setCollectionView(null);
    setSelectedArtwork(null);
    rememberCollection(null, "gallery");
    setPanel("gallery");
    setFormOpen(false);
    setConfirmProfileDelete(null);
    setError("");
    setNotice("");
  }

  function updateArtwork(artwork: Artwork) {
    setArtworks(items => items.map(item => item.id === artwork.id ? artwork : item));
    setSelectedArtwork(current => current?.id === artwork.id ? artwork : current);
  }
  function toggleFavorite(artwork: Artwork) {
    const isFavorite = !artwork.isFavorite;
    void perform(async () => {
      await api("/artworks/" + artwork.id + "/favorite", "PUT", { isFavorite });
      updateArtwork({ ...artwork, isFavorite });
    }, "No se pudo actualizar el favorito.");
  }
  function deleteArtwork(artwork: Artwork) {
    void perform(async () => {
      await api("/artworks/" + artwork.id, "DELETE");
      setArtworks(items => items.filter(item => item.id !== artwork.id));
      closeArtwork(); setNotice("Obra eliminada.");
    }, "No se pudo eliminar la obra. Actualiza la galería e inténtalo de nuevo.");
  }

  if (email === undefined) return <main className="workspace"><p role="status">Cargando…</p></main>;

  if (!email) return (
    <main className="welcome">
      <section className="welcome-story">
        <div className="welcome-brand-space" aria-hidden="true" />
        <h1>De la nevera<br />a tu galería.</h1>
        <p>Guarda los dibujos de tus hijos en un álbum digital</p>
        <div className="paper-stack" aria-hidden="true"><div className="paper paper-back" /><div className="paper paper-front"><Image src={logo} alt="" sizes="240px" unoptimized priority /></div></div>
      </section>
      <section className="welcome-form">
        <h2>{registering ? "Crea tu cuenta" : "Entra en Recuerdos"}</h2>
        {invitation && <p className="hint">Entra o crea tu cuenta para aceptar la invitación.</p>}
          <form noValidate onSubmit={signIn} className="form-grid" onInput={event => {
            const input = event.target as HTMLInputElement;
            if (accessErrors[input.name]) setAccessErrors(current => ({ ...current, [input.name]: accessFieldError(input, registering) }));
            setError("");
          }}>
            <div className="access-field"><label htmlFor="access-email">Correo electrónico</label><input id="access-email" name="email" type="email" autoComplete="email" required maxLength={256} aria-invalid={Boolean(accessErrors.email)} aria-describedby={accessErrors.email ? "access-email-error" : undefined} />{accessErrors.email && <p id="access-email-error" className="field-error" aria-live="polite">{accessErrors.email}</p>}</div>
            <div className="access-field"><label htmlFor="access-password">Contraseña</label><input id="access-password" name="password" type="password" autoComplete={registering ? "new-password" : "current-password"} minLength={registering ? 12 : undefined} maxLength={128} required aria-invalid={Boolean(accessErrors.password)} aria-describedby={[registering ? "access-password-hint" : "", accessErrors.password ? "access-password-error" : ""].filter(Boolean).join(" ") || undefined} />{accessErrors.password && <p id="access-password-error" className="field-error" aria-live="polite">{accessErrors.password}</p>}</div>
            {registering && <p id="access-password-hint" className="hint">Al menos 12 caracteres, con mayúscula, minúscula, número y símbolo.</p>}
            {error && <p className="message error" role="alert">{error}</p>}
            <button type="submit" className="button primary" disabled={busy}>
              {busy ? "Un momento…" : registering ? "Crear cuenta" : "Entrar"}
            </button>
          </form>
        <button type="button" className="text-button" disabled={busy} onClick={() => { setRegistering(!registering); setAccessErrors({}); setError(""); }}>{registering ? "Ya tengo cuenta" : "Crear una cuenta"}</button>
      </section>
    </main>
  );

  return (
    <>
      <header className="main-header"><div className="header-inner">
        <span className="brand"><Image src={logo} alt="" width={40} height={60} unoptimized priority /><span>Recuerdos</span></span>
        <nav aria-label="Navegación principal">
          <button type="button" className={panel === "gallery" ? "current" : ""} disabled={busy} onClick={showGallery}>Galería</button>
          <button type="button" className={panel === "collections" ? "current" : ""} disabled={busy} onClick={showCollections}>Colecciones</button>
          <button type="button" className={panel === "profiles" ? "current" : ""} disabled={busy} onClick={() => navigate(false)}>Perfiles</button>
        </nav>
        <button className="text-button logout" disabled={busy} onClick={logout}>Cerrar sesión</button>
      </div></header>
      <main className="workspace">
        {error && <p className="message error" role="alert">{error}</p>}
        {notice && <p className="message success" role="status">{notice}</p>}
        {invitation && !loading && !loadFailed && <section className="invitation-banner" aria-label="Invitación recibida">
          <p>Tienes una invitación a un perfil infantil.</p>
          <button type="button" className="button primary" disabled={busy} onClick={acceptInvitation}>Aceptar invitación</button>
        </section>}
        {loading && <p role="status">Cargando tu galería…</p>}
        {loadFailed && <button className="button secondary" onClick={() => { setError(""); setLoadVersion(value => value + 1); }}>Volver a cargar la galería</button>}
        {!loading && !loadFailed && panel === "gallery" && !collectionView && !selectedArtwork && (
          <header className="section-heading gallery-heading">
            <div><h1 id="gallery-title">Nuestra galería</h1><p className="section-intro">Un lugar para volver a sus creaciones.</p></div>
            <button type="button" className="button primary" disabled={busy} onClick={startUpload}><OutlineIcon name="plus" /> {profiles.length ? "Añadir obra" : "Crear perfil"}</button>
          </header>
        )}
        {!loading && !loadFailed && <div hidden={(panel !== "collections" && panel !== "gallery") || !!selectedArtwork}>
          <ArtworkCollections artworks={artworks} profiles={profiles}
            inGallery={panel === "gallery"} visible={(panel === "gallery" || panel === "collections") && !selectedArtwork}
            view={collectionView} onBusyChange={setBusy}
            onViewChange={view => {
              setSelectedArtwork(null);
              setCollectionView(view);
              rememberCollection(view, panel === "collections" ? "collections" : "gallery");
            }}
            onOpenArtwork={(artwork, _collectionId, artworkIds) => openArtwork(artwork, artworkIds)} />
        </div>}
        {!loading && !loadFailed && panel === "gallery" && !collectionView && !selectedArtwork && <section aria-labelledby="gallery-title">

          {artworks.length > 0 && <section className="gallery-discovery" aria-label="Buscar y filtrar dibujos">
            <label className="gallery-search"><span className="sr-only">Buscar dibujos</span><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" /></svg><input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar dibujos" /></label>
            <div className="discovery-toolbar">
              <div className="filter-chips" aria-label="Filtros rápidos">
                <button className="filter-chip" type="button" aria-pressed={!favoritesOnly && !status} onClick={() => { setFavoritesOnly(false); setStatus(""); }}><OutlineIcon name="gallery" /> Todos</button>
                <button className="filter-chip" type="button" aria-pressed={favoritesOnly} onClick={() => setFavoritesOnly(!favoritesOnly)}><OutlineIcon name="favorite" /> Favoritos</button>
                <button className="filter-chip" type="button" aria-pressed={status === "1"} onClick={() => setStatus(status === "1" ? "" : "1")}><OutlineIcon name="archive" /> Guardados</button>
                <button className="filter-chip" type="button" aria-pressed={status === "2"} onClick={() => setStatus(status === "2" ? "" : "2")}><OutlineIcon name="gift" /> Regalados</button>
                <button className="filter-chip" type="button" aria-pressed={status === "3"} onClick={() => setStatus(status === "3" ? "" : "3")}><OutlineIcon name="trash" /> Retirados</button>
              </div>
              <label><span className="sr-only">Orden de la galería</span><select className="gallery-sort" value={order} onChange={event => setOrder(event.target.value)}><option value="recent">Más recientes</option><option value="oldest">Más antiguos</option></select></label>
            </div>
            <div className="profile-filters" aria-label="Filtrar por perfil infantil">
              <span className="filter-caption">PERFILES</span>
              <button className="filter-chip" type="button" aria-pressed={!child} onClick={() => setChild("")}>Todos los perfiles</button>
              {profiles.map(profile => <button key={profile.id} className="filter-chip" type="button" aria-pressed={child === profile.id} onClick={() => setChild(child === profile.id ? "" : profile.id)}>{profile.name}</button>)}
            </div>
            <div className="discovery-footer"><span aria-live="polite">{filtered.length} {filtered.length === 1 ? "dibujo" : "dibujos"}</span>
              {(search || child || status || favoritesOnly) && <button className="text-button" type="button" onClick={() => { setSearch(""); setChild(""); setStatus(""); setFavoritesOnly(false); }}>Limpiar filtros</button>}
            </div>
          </section>}
          {filtered.length > 0 ? <ul className="gallery-grid">{filtered.map(artwork => <li key={artwork.id} className="artwork-card">
            <button type="button" id={`artwork-${artwork.id}`} className="card-link" disabled={busy} onClick={() => openArtwork(artwork)}>
              <img src={artwork.thumbnailUrl ?? artwork.photoUrl} alt="" loading="lazy" decoding="async" />
              <div className="card-caption"><h2>{artwork.title}</h2><p>{profileById.get(artwork.childProfileId)?.name} · {dateLabel(artwork.creationDate)}</p></div>
            </button>
          </li>)}</ul> : <div className="empty">
            <h2>{artworks.length ? "No hay obras con esos filtros" : "Tu galería empieza aquí"}</h2>
            <p>{artworks.length ? "Prueba otra búsqueda o cambia los filtros." : "Aún no hay dibujos guardados."}</p>
          </div>}
        </section>}


        {!loading && !loadFailed && selectedArtwork && (panel === "gallery" || panel === "collections") && <section ref={detailRegion} className="artwork-detail artwork-viewer" aria-label="Detalle de la obra">
          <ArtworkViewer key={selectedArtwork.id} artwork={selectedArtwork} profile={profileById.get(selectedArtwork.childProfileId)} artworks={artworks}
            busy={busy} onBusyChange={setBusy} closeButton={detailCloseButton} onClose={closeArtwork} fromCollection={!!collectionView}
            onOpen={openArtwork} previous={artworks.find(item => item.id === artworkSequence[artworkSequence.indexOf(selectedArtwork.id) - 1])}
            next={artworks.find(item => item.id === artworkSequence[artworkSequence.indexOf(selectedArtwork.id) + 1])}
            position={Math.max(1, artworkSequence.indexOf(selectedArtwork.id) + 1)} total={artworkSequence.includes(selectedArtwork.id) ? artworkSequence.length : 1}
            onFavorite={() => toggleFavorite(selectedArtwork)}
            onEdit={() => { setEditingArtwork(selectedArtwork); setPanel("upload"); setError(""); setNotice(""); }}
            onDelete={() => deleteArtwork(selectedArtwork)}
            onLabels={labels => updateArtwork({ ...selectedArtwork, labels })}
            onVoice={hasVoiceNote => updateArtwork({ ...selectedArtwork, hasVoiceNote })}
            onStatus={originalStatus => { const current = selectedArtwork; void perform(async () => {
              const updated = await api<Artwork>("/artworks/" + current.id, "PUT", { title: current.title, description: current.description, creationDate: current.creationDate, originalStatus, originalLocation: current.originalLocation, creationPlace: current.creationPlace });
              updateArtwork(updated); setNotice("Estado del original actualizado.");
            }, "No se pudo cambiar el estado del original."); }} />
        </section>}

        {!loading && !loadFailed && panel === "upload" && editingArtwork && profileById.get(editingArtwork.childProfileId) && <ArtworkEditor key={editingArtwork.id}
          artwork={editingArtwork} profile={profileById.get(editingArtwork.childProfileId)!} onBusyChange={setBusy}
          onCancel={() => { setEditingArtwork(null); setPanel(collectionView ? (new URLSearchParams(window.location.search).get("section") === "collections" ? "collections" : "gallery") : "gallery"); }}
          onSaved={updated => { updateArtwork(updated); setEditingArtwork(null); setPanel(collectionView ? (new URLSearchParams(window.location.search).get("section") === "collections" ? "collections" : "gallery") : "gallery"); setNotice("Obra actualizada."); }} />}
        {!loading && !loadFailed && uploadVisited && <div hidden={panel !== "upload" || !!editingArtwork}>
          {panel !== "upload" && pendingUploadCount > 0 && <span className="sr-only">Hay fotografías pendientes de guardar.</span>}
          <ArtworkUpload profiles={profiles} onPendingChange={setPendingUploadCount} onBusyChange={setBusy}
            onSessionExpired={() => { setEmail(null); setProfiles([]); setArtworks([]); setError("La sesión ha terminado. Vuelve a entrar."); }}
            onSaved={artwork => setArtworks(items => [...items.filter(item => item.id !== artwork.id), artwork])}
            onDone={count => { setUploadVisited(false); setPendingUploadCount(0); showGallery(); if (count) setNotice(count === 1 ? "Obra guardada." : count + " obras guardadas."); }} />
        </div>}
        {!loading && !loadFailed && panel === "profiles" && !formOpen && <section className="profiles-page" aria-labelledby="profiles-title">
          <header className="section-heading profiles-heading">
            <h1 id="profiles-title">Nuestros pequeños artistas</h1>
            <button type="button" className="button primary" disabled={busy} onClick={() => navigate(true)}>Añadir perfil</button>
          </header>
          {profiles.length === 0 && <p className="hint">Aún no hay perfiles infantiles.</p>}
          <ul className="profile-list">{profiles.map(profile => <li key={profile.id}>
            <span>{profile.name}{!profile.canManage && <small className="hint"> · Compartido contigo</small>}</span>
            {profile.canManage && <div className="actions">
              <button className="text-button" disabled={busy} onClick={() => navigate(true, profile)}>Editar</button>
              <button className="text-button" disabled={busy} onClick={() => { setSharing(profile); setConfirmProfileDelete(null); }}>Compartir</button>
              <button className="text-button" disabled={busy} onClick={() => { setSharing(null); setConfirmProfileDelete(profile); }}>Eliminar</button>
            </div>}
          </li>)}</ul>
          {confirmProfileDelete && <section className="collection-confirm" aria-label="Eliminar perfil infantil">
            <h2>Eliminar el perfil de {confirmProfileDelete.name}</h2>
            <p>¿Quieres eliminar este perfil? Si tiene obras guardadas, tendrás que eliminarlas primero.</p>
            <div className="actions"><button className="text-button" disabled={busy} onClick={() => deleteProfile(confirmProfileDelete)}>Sí, eliminar perfil</button><button className="text-button" disabled={busy} onClick={() => setConfirmProfileDelete(null)}>Cancelar</button></div>
          </section>}
          {sharing && <ProfileSharing key={sharing.id} profile={sharing} />}
        </section>}
        {!loading && !loadFailed && panel === "profiles" && formOpen && <section aria-labelledby="profile-form-title">
          <header className="section-heading profiles-heading"><h1 id="profile-form-title" ref={profileFormHeading} tabIndex={-1}>{editing ? `Editar perfil de ${editing.name}` : "Añadir perfil"}</h1></header>
          <ValidatedForm key={editing?.id ?? "new"} onSubmit={saveProfile} className="form-grid creation-content">
            <Field>Nombre<input name="name" maxLength={100} defaultValue={editing?.name} required /></Field>
            <DateField label="Fecha de nacimiento" name="birthDate" defaultValue={editing?.birthDate} required />
            <div className="actions"><button className="button primary" disabled={busy}>Guardar perfil</button><button type="button" className="button secondary" disabled={busy} onClick={() => navigate(false)}>Cancelar</button></div>
          </ValidatedForm>
        </section>}
      </main>
    </>
  );
}

function accessFieldError(input: HTMLInputElement, registering: boolean) {
  if (!input.value) return input.name === "email" ? "Escribe tu correo electrónico." : "Escribe tu contraseña.";
  if (input.name === "email" && input.validity.typeMismatch) return "Escribe un correo válido, como nombre@ejemplo.com.";
  if (input.value.length > input.maxLength) return "El texto es demasiado largo.";
  if (input.name === "password" && registering &&
      (input.value.length < 12 || !/\p{Lu}/u.test(input.value) || !/\p{Ll}/u.test(input.value) || !/\d/.test(input.value) || !/[^\p{L}\p{N}]/u.test(input.value))) {
    return "Usa al menos 12 caracteres, con mayúscula, minúscula, número y símbolo.";
  }
  return "";
}
function normalizeSearch(value: string) {
  return value.toLocaleLowerCase("es").normalize("NFD").replace(/\p{M}/gu, "");
}
