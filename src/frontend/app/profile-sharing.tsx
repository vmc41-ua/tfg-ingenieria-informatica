"use client";

import { useEffect, useRef, useState } from "react";
import { api, type Profile } from "./api";

type Guest = { accountId: string; email: string; displayName: string | null };
type Invitation = { code: string; expiresAt: string };

export default function ProfileSharing({ profile }: { profile: Profile }) {
  const [guests, setGuests] = useState<Guest[] | null>(null);
  const [loadingGuests, setLoadingGuests] = useState(true);
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const path = "/child-profiles/" + profile.id;
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "start" });
  }, [profile.id]);

  useEffect(() => {
    let active = true;
    api<Guest[]>(path + "/guests").then(
      result => { if (active) setGuests(result); },
      () => { if (active) setError("No se pudieron cargar las personas invitadas."); },
    ).finally(() => { if (active) setLoadingGuests(false); });
    return () => { active = false; };
  }, [path]);

  async function createLink() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const invitation = await api<Invitation>(path + "/invitations", "POST");
      setLink(window.location.origin + "/#invitacion=" + invitation.code);
    } catch {
      setError("No se pudo crear la invitación.");
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setNotice("Enlace copiado.");
    } catch {
      setNotice("Selecciona y copia el enlace desde el campo.");
    }
  }

  async function revoke(guest: Guest) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api(path + "/guests/" + guest.accountId, "DELETE");
      setGuests(items => items?.filter(item => item.accountId !== guest.accountId) ?? null);
      setNotice("Acceso retirado.");
    } catch {
      setError("No se pudo retirar el acceso.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="profile-sharing" aria-label="Compartir perfil infantil">
      <h2 ref={heading} tabIndex={-1}>Compartir el perfil de {profile.name}</h2>
      <p className="hint">Comparte este perfil para que otra persona pueda ver y subir dibujos. El código de invitación es de un único uso y caduca a los siete días.</p>
      <div><button type="button" className="button secondary" onClick={() => void createLink()} disabled={busy}>Crear invitación</button></div>
      {link && (
        <div className="invitation-link">
          <label>Enlace de invitación<input readOnly value={link} onFocus={event => event.currentTarget.select()} /></label>
          <div><button type="button" className="text-button" onClick={() => void copyLink()}>Copiar enlace</button></div>
        </div>
      )}
      {error && <p className="message error" role="alert">{error}</p>}
      {notice && <p className="message success" role="status">{notice}</p>}
      <h3>Personas con acceso</h3>
      {loadingGuests && <p className="hint" role="status">Cargando personas con acceso…</p>}
      {guests?.length === 0 && <p className="hint">Todavía no hay invitados en este perfil.</p>}
      {!!guests?.length && (
        <ul className="profile-list">{guests.map(guest => (
          <li key={guest.accountId}>
            <span>{guest.displayName ? `${guest.displayName} · ${guest.email}` : guest.email}</span>
            <button type="button" className="text-button" disabled={busy} onClick={() => void revoke(guest)}>Retirar acceso</button>
          </li>
        ))}</ul>
      )}
    </section>
  );
}
