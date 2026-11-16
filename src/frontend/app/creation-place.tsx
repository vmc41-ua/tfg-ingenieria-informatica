"use client";

import { useState } from "react";

const places = ["Colegio", "Casa", "Casa de los abuelos", "Escuela infantil", "Taller de arte", "Casa de familiares", "Al aire libre"];

export default function CreationPlace({ value, defaultValue = "", name, onChange }: { value?: string; defaultValue?: string; name?: string; onChange?: (value: string) => void }) {
  const [stored, setStored] = useState(defaultValue);
  const [custom, setCustom] = useState(false);
  const current = value ?? stored;
  const other = custom || (!!current && !places.includes(current));
  function change(next: string) { setStored(next); onChange?.(next); }
  return <div className="form-grid place-field">
    {name && <input type="hidden" name={name} value={current} />}
    <label>Lugar de creación<select value={other ? "__other" : current} onChange={event => {
      const next = event.target.value;
      setCustom(next === "__other");
      change(next === "__other" ? "" : next);
    }}><option value="">Sin indicar</option>{places.map(place => <option key={place}>{place}</option>)}<option value="__other">Otro lugar…</option></select></label>
    {other && <label>Otro lugar<input value={current} maxLength={160} placeholder="¿Dónde lo hizo?" onChange={event => change(event.target.value)} /></label>}
  </div>;
}
