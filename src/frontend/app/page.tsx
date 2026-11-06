"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent } from "react";
import DateField from "./date-field";
import { Field, ValidatedForm } from "./form-validation";
import { api, ApiError, type Profile } from "./api";
import logo from "../../../assets/branding/logo-oficial.png";

export default function Home() {
  const [email, setEmail] = useState<string | null | undefined>();
  const [registering, setRegistering] = useState(false);
  const [profiles, setProfiles] = useState<Profile[]>([]);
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
    api<Profile[]>("/child-profiles").then(
      result => { if (active) { setProfiles(result); setLoading(false); } },
      reason => {
        if (!active) return;
        setLoading(false);
        if (reason instanceof ApiError && reason.status === 401) setEmail(null);
        else { setLoadFailed(true); setError("No se pudieron cargar los perfiles. Puedes volver a intentarlo."); }
      },
    );
    return () => { active = false; };
  }, [email, loadVersion]);

  useEffect(() => {
    if (formOpen) profileFormHeading.current?.focus();
  }, [formOpen]);

  async function perform(action: () => Promise<void>, fallback: string) {
    setBusy(true);
    setError("");
    setNotice("");
    try { await action(); }
    catch (reason) {
      if (reason instanceof ApiError && reason.status === 401 && email) {
        setEmail(null);
        setProfiles([]);
        setError("La sesión ha terminado. Vuelve a entrar.");
      } else setError(reason instanceof ApiError && [400, 409].includes(reason.status) ? reason.message : fallback);
    } finally { setBusy(false); }
  }

  function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const credentials = { email: String(fields.get("email")), password: String(fields.get("password")) };
    void perform(async () => {
      if (registering) await api("/account/register", "POST", credentials);
      await api("/account/login", "POST", credentials);
      const session = await api<{ email: string }>("/account/session");
      setEmail(session.email);
    }, registering ? "No se pudo crear tu cuenta." : "No se pudo iniciar sesión. Revisa el correo y la contraseña.");
  }

  function navigate(showForm: boolean, profile: Profile | null = null) {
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
      navigate(false);
    }, "No se pudo cerrar la sesión.");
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
        <ValidatedForm onSubmit={signIn} className="form-grid">
          <Field>Correo electrónico<input name="email" type="email" autoComplete="email" required maxLength={256} /></Field>
          <Field>Contraseña<input name="password" type="password" autoComplete={registering ? "new-password" : "current-password"} minLength={registering ? 12 : undefined} maxLength={128} required /></Field>
          {registering && <p className="hint">Al menos 12 caracteres, con mayúscula, minúscula, número y símbolo.</p>}
          {error && <p className="message error" role="alert">{error}</p>}
          <button className="button primary" disabled={busy}>{busy ? "Un momento…" : registering ? "Crear cuenta" : "Entrar"}</button>
        </ValidatedForm>
        <button type="button" className="text-button" disabled={busy} onClick={() => { setRegistering(!registering); setError(""); }}>{registering ? "Ya tengo cuenta" : "Crear una cuenta"}</button>
      </section>
    </main>
  );

  return (
    <>
      <header className="main-header"><div className="header-inner">
        <span className="brand"><Image src={logo} alt="" width={40} height={60} unoptimized priority /><span>Recuerdos</span></span>
        <nav aria-label="Navegación principal"><button type="button" className="current" disabled={busy} onClick={() => navigate(false)}>Perfiles</button></nav>
        <button className="text-button logout" disabled={busy} onClick={logout}>Cerrar sesión</button>
      </div></header>
      <main className="workspace">
        {error && <p className="message error" role="alert">{error}</p>}
        {notice && <p className="message success" role="status">{notice}</p>}
        {loading && <p role="status">Cargando perfiles…</p>}
        {loadFailed && <button className="button secondary" onClick={() => { setError(""); setLoadVersion(value => value + 1); }}>Volver a cargar los perfiles</button>}
        {!loading && !loadFailed && !formOpen && <section className="profiles-page" aria-labelledby="profiles-title">
          <header className="section-heading profiles-heading">
            <h1 id="profiles-title">Nuestros pequeños artistas</h1>
            <button type="button" className="button primary" disabled={busy} onClick={() => navigate(true)}>Añadir perfil</button>
          </header>
          {profiles.length === 0 && <p className="hint">Aún no hay perfiles infantiles.</p>}
          <ul className="profile-list">{profiles.map(profile => <li key={profile.id}>
            <span>{profile.name}</span>
            <div className="actions">
              <button className="text-button" disabled={busy} onClick={() => navigate(true, profile)}>Editar</button>
              <button className="text-button" disabled={busy} onClick={() => setConfirmProfileDelete(profile)}>Eliminar</button>
            </div>
          </li>)}</ul>
          {confirmProfileDelete && <section className="collection-confirm" aria-label="Eliminar perfil infantil">
            <h2>Eliminar el perfil de {confirmProfileDelete.name}</h2>
            <p>¿Quieres eliminar este perfil? Si tiene obras guardadas, tendrás que eliminarlas primero.</p>
            <div className="actions"><button className="text-button" disabled={busy} onClick={() => deleteProfile(confirmProfileDelete)}>Sí, eliminar perfil</button><button className="text-button" disabled={busy} onClick={() => setConfirmProfileDelete(null)}>Cancelar</button></div>
          </section>}
        </section>}
        {!loading && !loadFailed && formOpen && <section aria-labelledby="profile-form-title">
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