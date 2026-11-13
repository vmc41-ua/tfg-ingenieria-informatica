"use client";

import { originalStatuses, type Artwork } from "./api";
import OutlineIcon from "./outline-icon";

export default function OriginalStatus({value,onChange,name,disabled=false}: {value: Artwork["originalStatus"]; onChange:(value:Artwork["originalStatus"])=>void;name?:string;disabled?:boolean}) {
  return <fieldset className="original-status"><legend>Estado del original</legend>
    {name && <input type="hidden" name={name} value={value} />}
    <div className="status-options">{([1,2,3] as const).map(status=><button key={status} type="button" aria-pressed={value===status} disabled={disabled} onClick={()=>onChange(status)}><OutlineIcon name={status===1?"archive":status===2?"gift":"trash"} />{originalStatuses[status]}</button>)}</div>
  </fieldset>;
}
