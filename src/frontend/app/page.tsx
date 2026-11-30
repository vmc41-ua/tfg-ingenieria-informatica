"use client";

import { Field, ValidatedForm } from "./form-validation";

import Image from "next/image";
import ArtworkUpload from "./artwork-upload";
import ArtworkViewer from "./artwork-viewer";
import ArtworkEditor from "./artwork-editor";
import ArtworkCollections from "./artwork-collections";
import ProfileAvatar from "./profile-avatar";
import ProfileAppearance, { ProfileAppearanceOptions } from "./profile-appearance";
import ProfileSharing from "./profile-sharing";
import DateField from "./date-field";
import CreationPlace from "./creation-place";
import OutlineIcon from "./outline-icon";
import { notifySessionChange, useSessionSynchronization } from "./session-events";
import { useEffect, useRef, useState, type SubmitEvent, type ReactNode } from "react";
import logo from "../../../assets/branding/logo-oficial.png";
import { ageAt, api, ApiError, dateLabel, localDate, type Artwork, type Profile } from "./api";

type Panel = "gallery" | "profiles" | "profile-form" | "upload" | "account" | "collections";
type Session = { email: string; displayName: string | null; photoUrl?: string|null };

const monthFormatter = new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric", timeZone: "UTC" });
const monthLabel = (month: string) => monthFormatter.format(new Date(month + "-01T00:00:00Z"));

function normalizeSearch(value: string) {
  return value.toLocaleLowerCase("es").normalize("NFD").replace(/\p{M}/gu, "");
}

async function loadFamilyArchive() {
  const profiles = await api<Profile[]>("/child-profiles");
  const artworks = profiles.length ? await api<Artwork[]>("/artworks") : [];
  return { profiles, artworks };
}

export default function Home() {
  const { version, rememberSession, restartSession } = useSessionSynchronization();
  return <FamilyArchive key={version} onSessionResolved={rememberSession} onSessionChanged={restartSession} />;
}

function FamilyArchive({ onSessionResolved, onSessionChanged }: { onSessionResolved: (email: string | null | undefined) => void; onSessionChanged: () => void }) {
  const [email, setEmail] = useState<string | null | undefined>();
  const [accountPhoto,setAccountPhoto]=useState<string|null>(null);
  const [displayName, setDisplayName] = useState("");
  const [registering, setRegistering] = useState(false);
  const [accessErrors, setAccessErrors] = useState<Record<string, string>>({});
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [sharing, setSharing] = useState<Profile | null>(null);
  const [invitation, setInvitation] = useState("");
  const [artworks, setArtworks] = useState<Artwork[]>([]);
  const [panel, setPanel] = useState<Panel>("gallery");
  const [collectionView, setCollectionView] = useState<string | null>(null);
  const returnToCollection = useRef<{ id: string; panel: "gallery" | "collections" } | null>(null);
  const [uploadVisited, setUploadVisited] = useState(false);
  const [pendingUploadCount, setPendingUploadCount] = useState(0);
  const [editing, setEditing] = useState<Profile | null>(null);
  const [confirmProfileDelete, setConfirmProfileDelete] = useState<Profile | null>(null);
  const profileFormHeading = useRef<HTMLHeadingElement>(null);
  const [newProfileAppearance, setNewProfileAppearance] = useState({ avatar: "initials", color: "lavender" });
  const [newProfileName, setNewProfileName] = useState("");
  const [newProfilePhotoName, setNewProfilePhotoName] = useState("");
  const newProfilePhoto = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState<Artwork | null>(null);
  const [detailVisit, setDetailVisit] = useState(0);
  const detailRegion = useRef<HTMLElement | null>(null);
  const detailCloseButton = useRef<HTMLButtonElement | null>(null);
  const returnToArtwork = useRef<string | null>(null);
  const [artworkSequence, setArtworkSequence] = useState<string[]>([]);
  const galleryReturn = useRef<{ id: string; top: number; collection: boolean } | null>(null);
  const [editingArtwork, setEditingArtwork] = useState<Artwork | null>(null);
  const [search, setSearch] = useState("");
  const [child, setChild] = useState("");
  const [place, setPlace] = useState("");
  const [status, setStatus] = useState("");
  const [ageFrom, setAgeFrom] = useState("");
  const [ageTo, setAgeTo] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [order, setOrder] = useState("recent");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadVersion, setLoadVersion] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => { onSessionResolved(email); }, [email, onSessionResolved]);

  function rememberCollection(id: string | null, origin: "gallery" | "collections", replace = false) {
    const url = new URL(window.location.href);
    if (id && id !== "new") { url.searchParams.set("collection", id); url.searchParams.set("section", origin); }
    else { url.searchParams.delete("collection"); if (origin === "collections") url.searchParams.set("section", origin); else url.searchParams.delete("section"); }
    if (url.href !== window.location.href) window.history[replace ? "replaceState" : "pushState"](null, "", url);
  }
  useEffect(() => {
    function restoreCollection() {
      const params = new URLSearchParams(window.location.search);
      const id = params.get("collection");
      const valid = id && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id) ? id : null;
      setCollectionView(valid);
      setPanel(params.get("section") === "collections" ? "collections" : "gallery");
      setSelected(null);
      returnToCollection.current = null;
    }
    restoreCollection();
    window.addEventListener("popstate", restoreCollection);
    return () => window.removeEventListener("popstate", restoreCollection);
  }, []);

  useEffect(() => {
    function readInvitation() {
      const code = new URLSearchParams(window.location.hash.slice(1)).get("invitacion");
      setInvitation(code && /^[0-9a-f]{64}$/i.test(code) ? code : "");
    }
    readInvitation();
    window.addEventListener("hashchange", readInvitation);
    let active = true;
    api<Session>("/account/session").then(
      result => {
        if (!active) return;
        setEmail(result.email);
        setDisplayName(result.displayName ?? ""); setAccountPhoto(result.photoUrl??null);
      },
      reason => {
        if (!active) return;
        setEmail(null);
        if (!(reason instanceof ApiError && reason.status === 401)) {
          setError("No se pudo conectar con Recuerdos. Comprueba que la API está en marcha.");
        }
      },
    );
    return () => {
      active = false;
      window.removeEventListener("hashchange", readInvitation);
    };
  }, []);

  useEffect(() => {
    if (!email) return;
    let active = true;
    setLoading(true);
    setLoadFailed(false);
    setError("");
    loadFamilyArchive().then(
      ({ profiles: savedProfiles, artworks: savedArtworks }) => {
        if (!active) return;
        setProfiles(savedProfiles);
        setArtworks(savedArtworks);
        setLoading(false);
      },
      reason => {
        if (!active) return;
        setLoading(false);
        if (reason instanceof ApiError && reason.status === 401) setEmail(null);
        else {
          setLoadFailed(true);
          setError("No se pudo cargar el archivo familiar. Puedes volver a intentarlo.");
        }
      },
    );
    return () => { active = false; };
  }, [email, loadVersion]);

  useEffect(() => { window.scrollTo({ top: 0 }); }, [panel]);

  useEffect(() => {
    if (panel === "profile-form") profileFormHeading.current?.focus();
  }, [panel]);

  useEffect(() => {
    if (!email) { setUploadVisited(false); setPendingUploadCount(0); }
  }, [email]);

  useEffect(() => {
    if (!["gallery", "collections"].includes(panel) || loading || loadFailed) return;
    if (selected) {
      detailCloseButton.current?.focus({ preventScroll: true });
      detailRegion.current?.scrollIntoView({ block: "start" });
    } else if (returnToArtwork.current) {
      const origin = galleryReturn.current;
      const card = document.getElementById(`${origin?.collection ? "collection-artwork" : "artwork"}-${returnToArtwork.current}`);
      returnToArtwork.current = null;
      requestAnimationFrame(() => {
        card?.focus({ preventScroll: true });
        if (origin) window.scrollTo({ top: origin.top });
        card?.scrollIntoView({ block: "nearest" });
      });
      galleryReturn.current = null;
    }
  }, [selected?.id, detailVisit, panel, loading, loadFailed]);

  function openArtwork(artwork: Artwork, sequence?: string[]) {
    if (!selected) {
      galleryReturn.current = { id: artwork.id, top: window.scrollY, collection: !!collectionView };
      setArtworkSequence(sequence ?? filtered.map(item => item.id));
    }
    setSelected(artwork);
    setDetailVisit(value => value + 1);
  }

  function closeArtwork() {
    const collection = returnToCollection.current;
    if (collection) {
      returnToArtwork.current = galleryReturn.current?.id ?? selected?.id ?? null;
      setPanel(collection.panel);
      setSelected(null);
      setCollectionView(collection.id);
      returnToCollection.current = null;
      return;
    }
    returnToArtwork.current = galleryReturn.current?.id ?? selected?.id ?? null;
    setSelected(null);
  }
  async function perform(action: () => Promise<void>, fallback: string | ((reason: unknown) => string)) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401 && email) {
        setEmail(null);
        setProfiles([]);
        setArtworks([]);
        setError("La sesión ha terminado. Vuelve a entrar.");
      } else {
        setError(reason instanceof ApiError && (reason.status === 400 || reason.status === 409) ? reason.message : typeof fallback === "function" ? fallback(reason) : fallback);
      }
    } finally {
      setBusy(false);
    }
  }

  function signIn(event: SubmitEvent<HTMLFormElement>) {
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
      notifySessionChange();
      onSessionChanged();
    }, reason => {
      if (reason instanceof ApiError && reason.status === 401) return "El correo o la contraseña no son correctos.";
      if (!(reason instanceof ApiError)) return "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo.";
      return registering ? "No se pudo crear tu cuenta. Inténtalo de nuevo más tarde." : "No se pudo iniciar sesión. Inténtalo de nuevo más tarde.";
    });
  }

  function navigate(next: Panel) {
    rememberCollection(null, next === "collections" ? "collections" : "gallery");
    if (next === "upload") setUploadVisited(true);
    if (next === "profile-form") {
      setNewProfileAppearance({ avatar: "initials", color: "lavender" });
      setNewProfilePhotoName("");
      setNewProfileName("");
    }
    returnToArtwork.current = null;
    galleryReturn.current = null;
    returnToCollection.current = null;
    setCollectionView(null);
    setPanel(next);
    setSelected(null);
    setEditing(null);
    setEditingArtwork(null);
    setSharing(null);
    setConfirmProfileDelete(null);
    setError("");
    setNotice("");
  }

  function saveProfile(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const data = { name: String(fields.get("name")).trim(), birthDate: String(fields.get("birthDate")) };
    const currentProfile = editing;
    void perform(async () => {
      if (currentProfile) {
        await api(`/child-profiles/${currentProfile.id}`, "PUT", data);
        setProfiles(items => items.map(item => item.id === currentProfile.id ? { ...item, ...data } : item));
      } else {
        fields.set("name", data.name);
        fields.set("avatar", newProfileAppearance.avatar);
        fields.set("color", newProfileAppearance.color);
        const photo = fields.get("photo");
        if (!(photo instanceof File) || !photo.name) fields.delete("photo");
        const profile = await api<Profile>("/child-profiles", "POST", fields);
        setProfiles(items => [...items, profile]);
      }

      navigate("profiles");
      setNotice(currentProfile ? "Perfil actualizado." : "Perfil creado. Ya puedes guardar su primera obra.");
    }, "No se pudo guardar el perfil.");
  }

  function deleteProfile(profile: Profile) {
    void perform(async () => {
      await api(`/child-profiles/${profile.id}`, "DELETE");
      setProfiles(items => items.filter(item => item.id !== profile.id));
      if (child === profile.id) setChild("");
      setEditing(null); setSharing(null); setConfirmProfileDelete(null);
      setNotice("Perfil eliminado.");
    }, "No se pudo eliminar el perfil. Actualiza la página e inténtalo de nuevo.");
  }

  function saveAccount(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    void perform(async () => {
      const session = await api<Session>("/account/profile", "PUT", {
        displayName: String(fields.get("displayName")).trim(),
      });
      setDisplayName(session.displayName ?? "");
      setNotice("Perfil adulto actualizado.");
    }, "No se pudo actualizar tu perfil.");
  }

  function changePassword(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const newPassword = String(fields.get("newPassword"));
    void perform(async () => {
      if (newPassword !== fields.get("confirmPassword")) {
        throw new ApiError(400, "Las contraseñas nuevas no coinciden.");
      }

      await api("/account/password", "PUT", {
        currentPassword: String(fields.get("currentPassword")),
        newPassword,
      });
      form.reset();
      setNotice("Contraseña actualizada.");
    }, "No se pudo cambiar la contraseña.");
  }

  function acceptInvitation() {
    void perform(async () => {
      await api("/child-profiles/invitations/accept", "POST", { code: invitation });
      setInvitation("");
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      const { profiles: savedProfiles, artworks: savedArtworks } = await loadFamilyArchive();
      setProfiles(savedProfiles);
      setArtworks(savedArtworks);
      navigate("gallery");
      setNotice("Ya tienes acceso al perfil compartido.");
    }, "No se pudo aceptar la invitación. Puede que ya se haya usado o haya caducado.");
  }

  function logout() {
    void perform(async () => {
      await api("/account/logout", "POST");
      notifySessionChange();
      onSessionChanged();
    }, "No se pudo cerrar la sesión.");
  }

  const profileById = new Map(profiles.map(profile => [profile.id, profile]));
  const words = normalizeSearch(search).trim().split(/\s+/).filter(Boolean);
  const minimumAge = ageFrom === "" ? 0 : Number(ageFrom);
  const maximumAge = ageTo === "" ? 120 : Number(ageTo);
  const invalidAgeRange = !Number.isInteger(minimumAge) || !Number.isInteger(maximumAge) ||
    minimumAge < 0 || maximumAge > 120 || minimumAge > maximumAge;
  const places = new Map<string, string>();
  for (const artwork of artworks) {
    if (artwork.creationPlace) places.set(normalizeSearch(artwork.creationPlace), artwork.creationPlace);
  }
  const filtered = artworks.filter(artwork => {
    const profile = profileById.get(artwork.childProfileId);
    const content = normalizeSearch(`${artwork.title} ${artwork.description ?? ""} ${artwork.originalLocation ?? ""} ${artwork.creationPlace ?? ""} ${artwork.labels.join(" ")}`);
    const artworkAge = profile ? ageAt(profile.birthDate, artwork.creationDate) : null;
    return !invalidAgeRange && (!favoritesOnly || artwork.isFavorite) && (!child || artwork.childProfileId === child) &&
      (!status || String(artwork.originalStatus) === status) &&
      (!place || (!!artwork.creationPlace && "place:" + normalizeSearch(artwork.creationPlace) === place)) &&
      ((!ageFrom && !ageTo) || (artworkAge !== null && artworkAge >= minimumAge && artworkAge <= maximumAge)) &&
      words.every(word => content.includes(word));
  });

  filtered.sort((a, b) => order === "oldest" ? a.creationDate.localeCompare(b.creationDate) : b.creationDate.localeCompare(a.creationDate));

  const grouped = filtered.reduce<Record<string, Artwork[]>>((months, artwork) => {
    const month = artwork.creationDate.slice(0, 7);
    (months[month] ??= []).push(artwork);
    return months;
  }, {});

  function toggleFavorite(artwork: Artwork) {
    const isFavorite = !artwork.isFavorite;
    void perform(async () => {
      await api("/artworks/" + artwork.id + "/favorite", "PUT", { isFavorite });
      setArtworks(items => items.map(item => item.id === artwork.id ? { ...item, isFavorite } : item));
      setSelected(item => item?.id === artwork.id ? { ...item, isFavorite } : item);
    }, "No se pudo actualizar el favorito.");
  }

  function deleteArtwork(artwork: Artwork) {
    void perform(async () => {
      await api("/artworks/" + artwork.id, "DELETE");
      setArtworks(items => items.filter(item => item.id !== artwork.id));
      setSelected(null);
        setNotice("Obra eliminada.");
    }, "No se pudo eliminar la obra. Actualiza la galería e inténtalo de nuevo.");
  }

  if (email === undefined) {
    return <main className="loading" role="status">Abriendo Recuerdos…</main>;
  }

  if (!email) {
    return (
      <main className="welcome">
        <section className="welcome-story">
          <div className="welcome-brand-space" aria-hidden="true" />
          <h1>De la nevera<br />a tu galería.</h1>
          <p>Guarda los dibujos de tus hijos en un álbum digital</p>
          <div className="paper-stack" aria-hidden="true">
            <div className="paper paper-back" />
            <div className="paper paper-front"><Image src={logo} alt="" sizes="240px" unoptimized priority /></div>
          </div>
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
          <button type="button" className="text-button" disabled={busy} onClick={() => { setRegistering(!registering); setAccessErrors({}); setError(""); }}>
            {registering ? "Ya tengo cuenta" : "Crear una cuenta"}
          </button>
        </section>
      </main>
    );
  }

  return (
    <>
      <header className="main-header">
        <div className="header-inner">
          <Brand disabled={busy} onHome={() => navigate("gallery")} />
          <nav aria-label="Navegación principal">
            <button disabled={busy} className={panel === "gallery" ? "current" : ""} onClick={() => navigate("gallery")}><OutlineIcon name="gallery" className="nav-icon" /><span>Galería</span></button>
            <button disabled={busy} className={panel === "collections" ? "current" : ""} onClick={() => navigate("collections")}><OutlineIcon name="collection" className="nav-icon" /><span>Colecciones</span></button>
            <button disabled={busy || loading || loadFailed} className="nav-add" onClick={() => navigate(profiles.length ? "upload" : "profile-form")}><span className="nav-add-icon"><OutlineIcon name="plus" /></span><span>Añadir</span></button>
            <button disabled={busy} className={panel === "profiles" || panel === "profile-form" ? "current" : ""} onClick={() => navigate("profiles")}><OutlineIcon name="profile" className="nav-icon" /><span>Perfiles</span></button>
          </nav>
          <details className="account-menu" key={panel} onKeyDown={event => { if (event.key === "Escape") { event.currentTarget.open = false; event.currentTarget.querySelector("summary")?.focus(); } }}>
            <summary aria-label="Menú de cuenta"><ProfileAvatar name={displayName||email||""} photoUrl={accountPhoto}/><span>Mi cuenta</span></summary>
            <div className="account-popover"><div className="account-identity"><strong>{displayName || "Mi cuenta"}</strong><span>{email}</span></div><button type="button" disabled={busy} onClick={() => navigate("account")}>Mi cuenta</button><button type="button" disabled={busy} onClick={logout}>Cerrar sesión</button></div>
          </details>
        </div>
      </header>

      <main className="workspace">
        {error && <p className="message error" role="alert">{error}</p>}
        {loadFailed && <button className="button secondary" onClick={() => setLoadVersion(value => value + 1)}>Volver a cargar la galería</button>}
        {notice && <p className="message success" role="status">{notice}</p>}
        {invitation && !loading && (
          <section className="invitation-banner" aria-label="Invitación recibida">
            <p>Tienes una invitación a un perfil infantil.</p>
            <button type="button" className="button primary" disabled={busy} onClick={acceptInvitation}>Aceptar invitación</button>
          </section>
        )}
        {loading && <p role="status">Cargando tu galería…</p>}

        {!loading && !loadFailed && panel === "gallery" && !collectionView && !selected && (
          <section className="section-heading gallery-heading">
              <div><h1>Nuestra galería</h1><p className="section-intro">Un lugar para volver a sus creaciones.</p></div>
              <button className={profiles.length && !pendingUploadCount ? "button primary gallery-add" : "button primary"} disabled={busy} onClick={() => navigate(profiles.length ? "upload" : "profile-form")}>
                <span aria-hidden="true">＋</span> {pendingUploadCount ? `Continuar subida (${pendingUploadCount})` : profiles.length ? "Añadir obra" : "Crear perfil"}
              </button>
            </section>
        )}

        {!loading && !loadFailed && (
          <div hidden={(panel !== "collections" && panel !== "gallery") || !!selected}>
            <ArtworkCollections artworks={artworks} profiles={profiles}
              inGallery={panel === "gallery"}
              visible={(panel === "collections" || panel === "gallery") && !selected}
              view={collectionView} onViewChange={view => { setSelected(null); setCollectionView(view); rememberCollection(view, panel === "collections" ? "collections" : "gallery"); }}
              onBusyChange={setBusy}
              onOpenArtwork={(artwork, collectionId, ids) => {
                const origin = panel === "collections" ? "collections" : "gallery";
                setPanel("gallery");
                returnToCollection.current = { id: collectionId, panel: origin };
                setCollectionView(collectionId);
                rememberCollection(collectionId, origin, true);
                openArtwork(artwork, ids);
              }} />
          </div>
        )}

        {!loading && !loadFailed && panel === "gallery" && (
          <>
            {!collectionView && artworks.length > 0 && (
              <section hidden={!!selected} className="gallery-discovery" aria-label="Buscar y filtrar dibujos">
                <label className="gallery-search"><span className="sr-only">Buscar</span><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" /></svg><input type="search" aria-label="Buscar" value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar dibujos" />{search && <button className="search-clear" type="button" aria-label="Borrar búsqueda" onClick={() => setSearch("")}>×</button>}</label>
                <div className="discovery-toolbar">
                  <div className="filter-chips" aria-label="Filtros rápidos">
                    <button className="filter-chip" type="button" aria-pressed={!favoritesOnly && !status} onClick={() => { setFavoritesOnly(false); setStatus(""); }}><OutlineIcon name="gallery" /> Todos</button>
                    <button className="filter-chip" type="button" aria-pressed={favoritesOnly} onClick={() => setFavoritesOnly(!favoritesOnly)}><OutlineIcon name="favorite" /> Favoritos</button>
                    <button className="filter-chip" type="button" aria-pressed={status === "1"} onClick={() => setStatus(status === "1" ? "" : "1")}><OutlineIcon name="archive" /> Guardados</button>
                    <button className="filter-chip" type="button" aria-pressed={status === "2"} onClick={() => setStatus(status === "2" ? "" : "2")}><OutlineIcon name="gift" /> Regalados</button>
                    <button className="filter-chip" type="button" aria-pressed={status === "3"} onClick={() => setStatus(status === "3" ? "" : "3")}><OutlineIcon name="trash" /> Retirados</button>
                    <button className="filter-chip" type="button" aria-expanded={filtersOpen} aria-controls="advanced-gallery-filters" onClick={() => setFiltersOpen(!filtersOpen)}><OutlineIcon name="filters" /> Más filtros{ageFrom || ageTo || place ? " · activos" : ""}</button>
                  </div>
                  <label><span className="sr-only">Orden de la galería</span><select className="gallery-sort" value={order} onChange={event => setOrder(event.target.value)}><option value="recent">↓ Más recientes</option><option value="oldest">↑ Más antiguos</option></select></label>
                </div>
                <div className="profile-filters" aria-label="Filtrar por perfil infantil"><span className="filter-caption">PERFILES</span><button className="filter-chip" type="button" aria-pressed={!child} onClick={() => setChild("")}>Todos los perfiles</button>{profiles.map(profile => <button key={profile.id} className="filter-chip" type="button" aria-pressed={child === profile.id} onClick={() => setChild(child === profile.id ? "" : profile.id)}><ProfileAvatar profile={profile}/> {profile.name}</button>)}</div>
                {filtersOpen && <div className="advanced-filters" id="advanced-gallery-filters">
                  <fieldset className="age-filter"><legend>Edad al crear el dibujo</legend><label>Desde<input type="number" min="0" max="120" step="1" value={ageFrom} placeholder="0 años" aria-invalid={invalidAgeRange} onChange={event => setAgeFrom(event.target.value)} /></label><label>Hasta<input type="number" min="0" max="120" step="1" value={ageTo} placeholder="Cualquier edad" aria-invalid={invalidAgeRange} onChange={event => setAgeTo(event.target.value)} /></label></fieldset>
                  <label>Lugar de creación<select value={place} onChange={event => setPlace(event.target.value)}><option value="">Todos los lugares</option>{[...places].sort((a, b) => a[1].localeCompare(b[1], "es")).map(([key, name]) => <option key={key} value={"place:" + key}>{name}</option>)}</select></label>
                </div>}
                {invalidAgeRange && <p className="message error" role="alert">Indica edades enteras entre 0 y 120 años. La edad inicial debe ser menor o igual que la final.</p>}
                <div className="discovery-footer"><span aria-live="polite">{filtered.length} {filtered.length === 1 ? "dibujo" : "dibujos"}</span>{search || child || status || place || ageFrom || ageTo || favoritesOnly ? <button className="text-button" type="button" onClick={() => { setSearch(""); setChild(""); setPlace(""); setStatus(""); setAgeFrom(""); setAgeTo(""); setFavoritesOnly(false); }}>Limpiar filtros</button> : null}</div>
              </section>
            )}
            {selected && (
              <section ref={detailRegion} className="artwork-detail artwork-viewer" aria-label="Detalle de la obra">
                <ArtworkViewer key={selected.id} artwork={selected} profile={profileById.get(selected.childProfileId)} artworks={artworks} busy={busy} onBusyChange={setBusy}
                  closeButton={detailCloseButton} onClose={closeArtwork} fromCollection={!!returnToCollection.current}
                  onOpen={openArtwork} previous={artworks.find(item => item.id === artworkSequence[artworkSequence.indexOf(selected.id) - 1])}
                  next={artworks.find(item => item.id === artworkSequence[artworkSequence.indexOf(selected.id) + 1])}
                  position={Math.max(1, artworkSequence.indexOf(selected.id) + 1)} total={artworkSequence.includes(selected.id) ? artworkSequence.length : 1}
                  onFavorite={() => toggleFavorite(selected)}
                  onEdit={() => { setEditingArtwork(selected); setPanel("upload"); setError(""); setNotice(""); }}
                  onDelete={() => deleteArtwork(selected)}
                  onLabels={labels => { setArtworks(items => items.map(item => item.id === selected.id ? { ...item, labels } : item)); setSelected(item => item?.id === selected.id ? { ...item, labels } : item); }}
                  onVoice={hasVoiceNote => { setArtworks(items => items.map(item => item.id === selected.id ? { ...item, hasVoiceNote } : item)); setSelected(item => item?.id === selected.id ? { ...item, hasVoiceNote } : item); }}
                  onStatus={originalStatus => { const current = selected; void perform(async () => {
                    const updated = await api<Artwork>(`/artworks/${current.id}`, "PUT", { title: current.title, description: current.description, creationDate: current.creationDate, originalStatus, originalLocation: current.originalLocation, creationPlace: current.creationPlace });
                    setArtworks(items => items.map(item => item.id === updated.id ? updated : item)); setSelected(updated); setNotice("Estado del original actualizado.");
                  }, "No se pudo cambiar el estado del original."); }} />
              </section>
            )}
            {!collectionView && (filtered.length > 0 ? (
              <div className="gallery-months" hidden={!!selected}>
                {Object.entries(grouped).map(([month, items]) => (
                  <section key={month} className="gallery-month" aria-label={monthLabel(month)}>
                    <h2>{monthLabel(month)}</h2>
                    <ul className="gallery-grid">
                      {items.map(artwork => (
                        <li key={artwork.id} className="artwork-card">
                          <button id={`artwork-${artwork.id}`} className="card-link" disabled={busy} onClick={() => openArtwork(artwork)}>
                            <img src={artwork.thumbnailUrl ?? artwork.previewUrl ?? artwork.photoUrl} alt="" loading="lazy" decoding="async" />
                            <div className="card-caption">
                              <h3>{artwork.title}</h3>
                              <p className="profile-name"><ProfileAvatar profile={profileById.get(artwork.childProfileId)}/>{profileById.get(artwork.childProfileId)?.name} · {dateLabel(artwork.creationDate)}</p>
                            </div>
                          </button>
                          <button type="button" className="favorite-button" aria-pressed={artwork.isFavorite}
                            aria-label={`Favorito: ${artwork.title}`} disabled={busy} onClick={() => toggleFavorite(artwork)}>
                            <OutlineIcon name="favorite" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>

            ) : (
              <div hidden={!!selected} className="empty">
                <h2>{artworks.length ? "No hay obras con esos filtros" : "Tu galería empieza aquí"}</h2>
                <p>{artworks.length ? "Prueba otra búsqueda o cambia los filtros." : profiles.length ? "Añade la primera creación a tu archivo familiar." : "Crea un perfil infantil para empezar a guardar sus dibujos."}</p>
              </div>
            ))}
          </>
        )}

        {!loading && !loadFailed && panel === "profiles" && (
          <section className="profiles-page" aria-labelledby="profiles-title">
            <header className="section-heading profiles-heading">
              <div>
                <h1 id="profiles-title">Nuestros pequeños artistas</h1>
                <p className="section-intro">Personaliza sus perfiles y compártelos con la familia.</p>
              </div>
              <button type="button" className="button primary" disabled={busy}
                onClick={() => navigate("profile-form")}>
                <OutlineIcon name="plus" /> Añadir perfil
              </button>
            </header>
            {profiles.length === 0 && <p className="hint">Aún no hay perfiles infantiles.</p>}
            {profiles.length > 0 && (
              <ul className="profile-list">{profiles.map(profile => (
                <li key={profile.id}>
                  <span className="profile-name"><ProfileAvatar profile={profile}/>{profile.name}{!profile.canManage && <small className="hint"> · Compartido contigo</small>}</span>
                  {profile.canManage && <div className="actions">
                    <button className="text-button" disabled={busy} onClick={() => { navigate("profile-form"); setEditing(profile); }}>Editar</button>
                    <button className="text-button" disabled={busy} onClick={() => { setEditing(null); setSharing(profile); setConfirmProfileDelete(null); }}>Compartir</button>
                    <button className="text-button" disabled={busy} onClick={() => { setEditing(null); setSharing(null); setConfirmProfileDelete(profile); }}>Eliminar</button>
                  </div>}
                </li>
              ))}</ul>
            )}
            {confirmProfileDelete && <section className="collection-confirm" aria-label="Eliminar perfil infantil">
              <h2>Eliminar el perfil de {confirmProfileDelete.name}</h2>
              {artworks.some(artwork => artwork.childProfileId === confirmProfileDelete.id) ? <>
                <p>Este perfil tiene obras guardadas. Para eliminarlo, elimina primero sus obras desde la galería.</p>
                <button className="text-button" disabled={busy} onClick={() => {
                  const id = confirmProfileDelete.id;
                  navigate("gallery"); setSearch(""); setChild(id); setPlace(""); setStatus(""); setAgeFrom(""); setAgeTo(""); setFavoritesOnly(false);
                }}>Ver sus obras</button>
              </> : <>
                <p>¿Quieres eliminar este perfil? Se retirarán también sus invitaciones y los accesos de sus familiares.</p>
                <button className="text-button" disabled={busy} onClick={() => deleteProfile(confirmProfileDelete)}>Sí, eliminar perfil</button>
              </>}
              <button className="text-button" disabled={busy} onClick={() => setConfirmProfileDelete(null)}>Cancelar</button>
            </section>}
            {sharing && <ProfileSharing key={sharing.id} profile={sharing} />}
          </section>
        )}

        {!loading && !loadFailed && panel === "profile-form" && (
          <section aria-labelledby="profile-form-title">
            <header className="section-heading profiles-heading">
              <h1 id="profile-form-title" ref={profileFormHeading} tabIndex={-1}>{editing ? `Editar perfil de ${editing.name}` : "Añadir perfil"}</h1>
            </header>
            <div className="creation-content">
              <ValidatedForm key={`profile-form-${editing?.id ?? "new"}`} onSubmit={saveProfile} className="form-grid">
                <Field>Nombre<input name="name" maxLength={100} defaultValue={editing?.name} required
                  onChange={editing ? undefined : event => setNewProfileName(event.target.value)} /></Field>
                <DateField label="Fecha de nacimiento" name="birthDate" defaultValue={editing?.birthDate} required />
                {!editing && (
                  <div className="profile-appearance new-profile-appearance">
                    <h2>Personalización</h2>
                    <label className="portrait-upload">
                      <span className="portrait-upload-label">Elegir fotografía</span>
                      <input ref={newProfilePhoto} name="photo" type="file" accept="image/jpeg,image/png" disabled={busy}
                        onChange={event => setNewProfilePhotoName(event.target.files?.[0]?.name ?? "")} />
                    </label>
                    <p className="hint">{newProfilePhotoName || "Opcional · JPEG o PNG, hasta 2 MiB."}</p>
                    {newProfilePhotoName && <button type="button" className="text-button" disabled={busy} onClick={() => {
                      if (newProfilePhoto.current) newProfilePhoto.current.value = "";
                      setNewProfilePhotoName("");
                    }}>Quitar fotografía</button>}
                    <ProfileAppearanceOptions name={newProfileName} {...newProfileAppearance} disabled={busy}
                      onChange={(avatar, color) => setNewProfileAppearance({ avatar, color })} />
                  </div>
                )}
                <Actions busy={busy} cancel={() => navigate("profiles")}>Guardar perfil</Actions>
              </ValidatedForm>
              {editing && <ProfileAppearance key={`profile-appearance-${editing.id}`} profile={editing} onProfile={updated => {
                setEditing(updated);
                setProfiles(items => items.map(item => item.id === updated.id ? updated : item));
              }} />}
            </div>
          </section>
        )}

        {!loading && !loadFailed && panel === "account" && (
          <section className="editor account-page">
            <h1>Mi cuenta</h1>
            <p className="hint">{email}</p>
            <div className="account-blocks"><section className="account-block"><h2>Datos personales</h2>
            <ProfileAppearance name={displayName || email || ""} photoUrl={accountPhoto} onPhoto={setAccountPhoto} />
            <ValidatedForm key={displayName} onSubmit={saveAccount} className="form-grid">
              <Field>Nombre visible<input name="displayName" autoComplete="name" maxLength={100} defaultValue={displayName} /></Field>
              <Actions busy={busy} cancel={() => navigate("gallery")}>Guardar perfil adulto</Actions>
            </ValidatedForm>
            </section><section className="account-block">
            <h2>Cambiar contraseña</h2>
            <ValidatedForm onSubmit={changePassword} className="form-grid">
              <Field>Contraseña actual<input name="currentPassword" type="password" autoComplete="current-password" maxLength={128} required /></Field>
              <Field>Nueva contraseña<input name="newPassword" type="password" autoComplete="new-password" minLength={12} maxLength={128} required /></Field>
              <Field>Repetir nueva contraseña<input name="confirmPassword" type="password" autoComplete="new-password" minLength={12} maxLength={128} required /></Field>
              <p className="hint">Al menos 12 caracteres, con mayúscula, minúscula, número y símbolo.</p>
              <div><button className="button primary" disabled={busy}>Cambiar contraseña</button></div>
            </ValidatedForm></section></div>
          </section>
        )}

        {uploadVisited && (
          <div hidden={loading || loadFailed || panel !== "upload" || !!editingArtwork}>
            <ArtworkUpload profiles={profiles} onPendingChange={setPendingUploadCount} onSaved={artwork => {
              setArtworks(items => [...items.filter(item => item.id !== artwork.id), artwork]
                .sort((a, b) => b.creationDate.localeCompare(a.creationDate)));
            }} onDone={count => {
              setUploadVisited(false); setPendingUploadCount(0);
              setSearch(""); setChild(""); setPlace(""); setStatus(""); setAgeFrom(""); setAgeTo(""); setFavoritesOnly(false);
              navigate("gallery");
              if (count) setNotice(count === 1 ? "Obra guardada en tu galería." : `${count} obras guardadas en tu galería.`);
            }} onBusyChange={setBusy} onSessionExpired={() => setEmail(null)} />
          </div>
        )}

        {!loading && !loadFailed && panel === "upload" && editingArtwork && profileById.has(editingArtwork.childProfileId) && (
          <ArtworkEditor key={editingArtwork.id} artwork={editingArtwork} profile={profileById.get(editingArtwork.childProfileId)!} onBusyChange={setBusy}
            onCancel={() => { setEditingArtwork(null); setPanel("gallery"); openArtwork(editingArtwork); setError(""); }}
            onSaved={artwork => {
              setArtworks(items => items.map(item => item.id === artwork.id ? artwork : item));
              setEditingArtwork(null); setPanel("gallery"); openArtwork(artwork); setNotice("Obra actualizada.");
            }} />
        )}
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

function Brand({ disabled = false, onHome }: { disabled?: boolean; onHome?: () => void }) {
  return <a className="brand" href="/" aria-label="Recuerdos, ir al inicio" aria-disabled={disabled} tabIndex={disabled ? -1 : undefined} onClick={event => {
    if (disabled) { event.preventDefault(); return; }
    if (onHome && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && event.button === 0) { event.preventDefault(); onHome(); }
  }}><Image src={logo} alt="" width={40} height={60} unoptimized /><span>Recuerdos</span></a>;
}

function Actions({ children, busy, cancel }: { children: ReactNode; busy: boolean; cancel: () => void }) {
  return (
    <div className="actions">
      <button className="button primary" type="submit" disabled={busy}>{busy ? "Guardando…" : children}</button>
      <button className="button secondary" type="button" disabled={busy} onClick={cancel}>Cancelar</button>
    </div>
  );
}
