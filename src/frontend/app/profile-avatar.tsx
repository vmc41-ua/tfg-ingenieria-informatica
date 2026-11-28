import type { Profile } from "./api";

export const avatarLabels = {initials:"Iniciales",unicorn:"Unicornio",dinosaur:"Dinosaurio",butterfly:"Mariposa",star:"Estrella",rocket:"Cohete"};
export const profileColors = {lavender:"Lila",peach:"Melocotón",sky:"Azul",mint:"Menta",rose:"Rosa",sand:"Arena"};
const paths: Record<string,string> = {
 unicorn:"M5 20V10l4-4 3 2 5-6-1 7 4 4-2 4h-5v3M5 14h6M9 10h.01",
 dinosaur:"M3 19V9l3-4 4 1v5h5l4-4 2 2-3 7-5 1v4M7 17v4M4 10h3M7 7h.01",
 butterfly:"M12 9C5-2-2 7 7 13c-7 5 1 11 5 2 4 9 12 3 5-2 9-6 2-15-5-4Zm0 0v7M10 3l2 3 2-3",
 star:"m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z",
 rocket:"M9 15 5 19l1-6 6-8 8-2-2 8-8 6-6 1M9 15l4-4M14 7h.01M7 18l-3 3"
};
export default function ProfileAvatar({profile,name,photoUrl}:{profile?:Partial<Profile>;name?:string;photoUrl?:string|null}) {
 const label=name??profile?.name??"";const photo=photoUrl??profile?.photoUrl;
 const initials=label.trim().split(/\s+/).slice(0,2).map(word=>word[0]).join("").toLocaleUpperCase("es")||"R";
 return <span className={`profile-avatar avatar-${profile?.color??"lavender"}`} aria-hidden="true">{photo?<img src={photo} alt="" />:paths[profile?.avatar??""]?<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d={paths[profile!.avatar!]} /></svg>:initials}</span>;
}
