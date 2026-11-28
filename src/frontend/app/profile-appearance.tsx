"use client";
import {useState,type ChangeEvent} from "react";
import {api,type Profile} from "./api";
import ProfileAvatar,{avatarLabels,profileColors} from "./profile-avatar";
export default function ProfileAppearance({profile,name,photoUrl,onPhoto,onProfile}:{profile?:Profile;name?:string;photoUrl?:string|null;onPhoto?:(url:string|null)=>void;onProfile?:(profile:Profile)=>void}) {
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 const base=profile?`/child-profiles/${profile.id}`:"/account";
 async function action(run:()=>Promise<void>){if(busy)return;setBusy(true);setError("");try{await run();}catch{setError("No se pudo guardar el cambio. Inténtalo de nuevo.");}finally{setBusy(false);}}
 async function photo(event:ChangeEvent<HTMLInputElement>){const file=event.target.files?.[0];event.target.value="";if(!file)return;
 if(!["image/png","image/jpeg"].includes(file.type)||file.size>2*1024*1024){setError("Elige una fotografía JPEG o PNG de hasta 2 MiB.");return;}
 await action(async()=>{const data=new FormData();data.set("photo",file);const result=await api<{photoUrl:string}>(base+"/photo","POST",data);if(profile)onProfile?.({...profile,photoUrl:result.photoUrl});else onPhoto?.(result.photoUrl);});}
 function appearance(avatar:string,color:string){void action(async()=>onProfile?.(await api<Profile>(base+"/appearance","PUT",{avatar,color})));}
 return <section className="profile-appearance" aria-label={profile?`Personalizar a ${profile.name}`:"Fotografía de mi cuenta"}>
 <ProfileAvatar profile={profile} name={name} photoUrl={photoUrl}/>
 <label className="portrait-upload"><span className="portrait-upload-label">{(profile?.photoUrl??photoUrl)?"Cambiar fotografía":"Añadir fotografía"}</span><input type="file" accept="image/jpeg,image/png" disabled={busy} onChange={event=>void photo(event)}/></label>
 <p className="hint">JPEG o PNG de hasta 2 MiB.</p>
 {(profile?.photoUrl??photoUrl)&&<button type="button" className="text-button" disabled={busy} onClick={()=>void action(async()=>{await api(base+"/photo","DELETE");if(profile)onProfile?.({...profile,photoUrl:null});else onPhoto?.(null);})}>Quitar fotografía</button>}
 {profile&&<><ProfileAppearanceOptions
   name={profile.name} avatar={profile.avatar ?? "initials"} color={profile.color ?? "lavender"}
   disabled={busy} onChange={appearance} />
 {profile.photoUrl&&<p className="hint">La fotografía tiene prioridad. Quítala para mostrar su avatar.</p>}</>}
 {busy&&<p role="status" className="hint">Guardando…</p>}{error&&<p role="alert" className="message error">{error}</p>}
 </section>;
}

export function ProfileAppearanceOptions({ name, avatar, color, disabled, onChange }: {
  name: string;
  avatar: string;
  color: string;
  disabled: boolean;
  onChange: (avatar: string, color: string) => void;
}) {
  return <>
    <fieldset>
      <legend>Su avatar</legend>
      <div className="avatar-options">{Object.entries(avatarLabels).map(([id, label]) => (
        <button type="button" key={id} title={label} aria-label={label} aria-pressed={avatar === id}
          disabled={disabled} onClick={() => onChange(id, color)}>
          <ProfileAvatar profile={{ name, avatar: id, color }} />
        </button>
      ))}</div>
    </fieldset>
    <fieldset>
      <legend>Su color</legend>
      <div className="avatar-options">{Object.entries(profileColors).map(([id, label]) => (
        <button type="button" key={id} title={label} aria-label={label} aria-pressed={color === id}
          disabled={disabled} onClick={() => onChange(avatar, id)}>
          <span className={`profile-avatar avatar-${id}`} />
        </button>
      ))}</div>
    </fieldset>
  </>;
}
