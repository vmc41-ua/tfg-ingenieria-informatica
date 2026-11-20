"use client";

import { useState } from "react";
import { api } from "./api";
import OutlineIcon from "./outline-icon";
import type { Collection } from "./artwork-collections";

export default function ArtworkMembership({ artworkId, disabled, onBusyChange, compact = false }: { compact?: boolean; artworkId: string; disabled: boolean; onBusyChange: (value: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  async function show() {
    if (open) { setOpen(false); return; }
    setOpen(true); setLoading(true); setError(""); setNotice("");
    try { setItems(await api<Collection[]>("/collections")); }
    catch { setError("No se pudieron cargar las colecciones. Cierra el panel y vuelve a intentarlo."); }
    finally { setLoading(false); }
  }
  async function toggle(item: Collection, included: boolean) {
    setSaving(true); onBusyChange(true); setError(""); setNotice("");
    const previous = items;
    setItems(current => current.map(collection => collection.id === item.id ? { ...collection, artworkIds: included ? [...collection.artworkIds, artworkId] : collection.artworkIds.filter(id => id !== artworkId) } : collection));
    try {
      await api(`/collections/${item.id}/artworks/${artworkId}`, "PUT", { included });
      window.dispatchEvent(new Event("recuerdos-collections-changed"));
      setNotice("Colecciones actualizadas.");
    } catch { setItems(previous); setError("No se pudo actualizar la colección. Inténtalo de nuevo."); }
    finally { setSaving(false); onBusyChange(false); }
  }
  return <section className={`artwork-membership${compact ? " compact" : ""}`} aria-label="Colecciones de esta obra">
    <button className={compact ? "viewer-icon" : "button secondary"} title="Colecciones" aria-label="Colecciones" type="button" disabled={disabled || saving} aria-expanded={open} aria-controls="artwork-membership-options" onClick={() => void show()}><OutlineIcon name="collection" />{!compact && " Colecciones"}</button>
    {open && <div id="artwork-membership-options" className="membership-options">
      {loading && <p role="status">Cargando colecciones…</p>}
      {error && <p className="message error" role="alert">{error}</p>}
      {!loading && !error && !items.length && <p>Aún no tienes colecciones. Puedes crear una desde Galería o Colecciones.</p>}
      {!loading && items.map(item => <label key={item.id}><input type="checkbox" checked={item.artworkIds.includes(artworkId)} disabled={disabled || saving} onChange={event => void toggle(item, event.target.checked)} />{item.name}</label>)}
      {saving && <p role="status">Guardando…</p>}
      {notice && <p role="status">{notice}</p>}
    </div>}
  </section>;
}
