"use client";

import { Field } from "./form-validation";
import DateField from "./date-field";
import CreationPlace from "./creation-place";
import OriginalStatus from "./original-status";
import type { Artwork, Profile } from "./api";

export type ArtworkFieldsValue = { title: string; description: string; childProfileId: string; creationDate: string; creationPlace: string; originalStatus: Artwork["originalStatus"]; originalLocation: string };

export default function ArtworkFields({ value, profiles, onChange, fixedProfile = false }: { value: ArtworkFieldsValue; profiles: Profile[]; onChange: (changes: Partial<ArtworkFieldsValue>) => void; fixedProfile?: boolean }) {
  return <>
    <div className="form-grid">
      <h2>Información de la obra</h2>
      <Field>Título<input value={value.title} maxLength={150} required={fixedProfile} placeholder="Dale un nombre a esta obra" onChange={event => onChange({ title: event.target.value })} /></Field>
      <Field>Descripción<textarea value={value.description} rows={3} maxLength={1000} placeholder="Cuenta la historia detrás de esta obra" onChange={event => onChange({ description: event.target.value })} /></Field>
      <Field>Perfil infantil<select value={value.childProfileId} required disabled={fixedProfile} onChange={event => onChange({ childProfileId: event.target.value })}>
        {profiles.map(profile => <option key={profile.id} value={profile.id}>{profile.name}</option>)}
      </select></Field>
    </div>
    <div className="form-grid draft-record">
      <h2>Detalles</h2>
      <div className="field-row">
        <DateField label="Fecha de creación" value={value.creationDate} min={profiles.find(profile => profile.id === value.childProfileId)?.birthDate} required onChange={creationDate => onChange({ creationDate })} />
        <CreationPlace value={value.creationPlace} onChange={creationPlace => onChange({ creationPlace })} />
      </div>
      <OriginalStatus value={value.originalStatus} onChange={originalStatus => onChange({ originalStatus })} />
      {value.originalStatus === 1 && <Field>Ubicación del original<input value={value.originalLocation} maxLength={160} placeholder="Por ejemplo, carpeta azul del armario" onChange={event => onChange({ originalLocation: event.target.value })} /></Field>}
    </div>
  </>;
}
