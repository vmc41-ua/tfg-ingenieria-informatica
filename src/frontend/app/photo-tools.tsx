"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import OutlineIcon from "./outline-icon";
import type { PhotoAdjustment } from "./api";
import { colorPixels, photoFilters } from "./photo-color";

export const originalPhoto: PhotoAdjustment = { x: 0, y: 0, width: 1, height: 1, quarterTurns: 0, brightness: 0, contrast: 0, warmth: 0, filter: 0 };
const rounded = (number: number) => Math.round(number * 10000) / 10000;
export const validAdjustment = (view: PhotoAdjustment) => view.x >= 0 && view.y >= 0 && view.width > 0 && view.height > 0 && view.x + view.width <= 1 && view.y + view.height <= 1;

export default function PhotoTools({ source, title, value, onChange, disabled = false, previewOnly = false }: { previewOnly?: boolean; source: string; title: string; value: PhotoAdjustment; onChange: (value: PhotoAdjustment) => void; disabled?: boolean }) {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [cropping, setCropping] = useState(false);
  const [panel, setPanel] = useState<"light" | "filters" | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);
  const [error, setError] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  type Corner = "nw" | "ne" | "sw" | "se";
  const drag = useRef<{ mode: Corner | "draw" | "move"; x: number; y: number; view: PhotoAdjustment } | null>(null);
  const valid = validAdjustment(value);
  useEffect(() => {
    let active = true;
    const image = new Image();
    image.onload = () => { if (active) { setImage(image); setError(""); } };
    image.onerror = () => { if (active) setError("No se pudo leer la fotografía. Elige otra imagen."); };
    image.src = source;
    return () => { active = false; };
  }, [source]);
  useEffect(() => {
    if (!canvas.current || !image || !valid) return;
    const view = showOriginal && !previewOnly ? originalPhoto : value;
    const width = Math.max(1, image.naturalWidth * view.width), height = Math.max(1, image.naturalHeight * view.height);
    const scale = Math.min(1, 1200 / Math.max(width, height));
    const swap = view.quarterTurns % 2 === 1;
    const target = canvas.current;
    target.width = Math.max(1, Math.round((swap ? height : width) * scale));
    target.height = Math.max(1, Math.round((swap ? width : height) * scale));
    const context = target.getContext("2d");
    if (!context) return;
    context.translate(target.width / 2, target.height / 2); context.rotate(view.quarterTurns * Math.PI / 2);
    context.drawImage(image, view.x * image.naturalWidth, view.y * image.naturalHeight, width, height, -width * scale / 2, -height * scale / 2, width * scale, height * scale);
    const pixels = context.getImageData(0, 0, target.width, target.height);
    colorPixels(pixels.data, view);
    context.putImageData(pixels, 0, 0);
  }, [image, value, valid, showOriginal, previewOnly]);
  function point(event: PointerEvent<HTMLButtonElement>) {
    const box = surface.current!.getBoundingClientRect();
    return { x: Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)), y: Math.max(0, Math.min(1, (event.clientY - box.top) / box.height)) };
  }
  function beginDrag(event: PointerEvent<HTMLButtonElement>, mode: Corner | "draw" | "move") {
    if (disabled || !image) return;
    event.preventDefault();
    const p = point(event);
    drag.current = { mode, ...p, view: { ...value } };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function resize(view: PhotoAdjustment, corner: Corner, dx: number, dy: number) {
    const minimum = .02;
    let left = view.x, top = view.y, right = view.x + view.width, bottom = view.y + view.height;
    if (corner.includes("w")) left = Math.max(0, Math.min(right - minimum, left + dx));
    else right = Math.min(1, Math.max(left + minimum, right + dx));
    if (corner.includes("n")) top = Math.max(0, Math.min(bottom - minimum, top + dy));
    else bottom = Math.min(1, Math.max(top + minimum, bottom + dy));
    const x = rounded(left), y = rounded(top);
    return { ...view, x, y, width: Math.min(rounded(right - left), 1 - x), height: Math.min(rounded(bottom - top), 1 - y) };
  }
  function mark(event: PointerEvent<HTMLButtonElement>) {
    const active = drag.current;
    if (!active) return;
    const end = point(event), dx = end.x - active.x, dy = end.y - active.y;
    if (active.mode === "move") {
      onChange({ ...active.view, x: rounded(Math.max(0, Math.min(1 - active.view.width, active.view.x + dx))), y: rounded(Math.max(0, Math.min(1 - active.view.height, active.view.y + dy))) });
    } else if (active.mode !== "draw") onChange(resize(active.view, active.mode, dx, dy));
    else {
      const x = rounded(Math.min(active.x, end.x)), y = rounded(Math.min(active.y, end.y));
      const width = rounded(Math.abs(end.x - active.x)), height = rounded(Math.abs(end.y - active.y));
      if (width > .001 && height > .001) onChange({ ...active.view, x, y, width: Math.min(width, 1 - x), height: Math.min(height, 1 - y) });
    }
  }
  const endDrag = (event: PointerEvent<HTMLButtonElement>) => { mark(event); drag.current = null; };
  const clearDrag = () => { drag.current = null; };
  const corners = [["nw", "superior izquierda"], ["ne", "superior derecha"], ["sw", "inferior izquierda"], ["se", "inferior derecha"]] as const;
  return <div className={`photo-tools${previewOnly ? " preview-only" : ""}`}>
    <div className={`photo-stage${cropping ? " is-cropping" : ""}`}>
      <canvas ref={canvas} hidden={cropping && !previewOnly && !showOriginal} aria-label={`Vista previa de ${title}`} />
      {cropping && !previewOnly && !showOriginal && <div className="photo-source" ref={surface}>
        <img src={source} alt={`Original de ${title}`} />
        <span className="crop-box" style={{ left: `${value.x * 100}%`, top: `${value.y * 100}%`, width: `${value.width * 100}%`, height: `${value.height * 100}%` }} />
        <button className="crop-target" type="button" disabled={disabled || !image} aria-label="Arrastrar para recortar la fotografía" onPointerDown={event => beginDrag(event, "draw")} onPointerMove={mark} onPointerUp={endDrag} onPointerCancel={clearDrag} onLostPointerCapture={clearDrag} />
        {valid && <>
          {(value.width < .999 || value.height < .999) && <button className="crop-move" type="button" aria-label="Mover el recorte" disabled={disabled || !image} style={{ left: `${value.x * 100}%`, top: `${value.y * 100}%`, width: `${value.width * 100}%`, height: `${value.height * 100}%` }} onPointerDown={event => beginDrag(event, "move")} onPointerMove={mark} onPointerUp={endDrag} onPointerCancel={clearDrag} onLostPointerCapture={clearDrag} onKeyDown={event => {
            if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
            event.preventDefault();
            const step = event.shiftKey ? .05 : .01;
            onChange({ ...value, x: Math.max(0, Math.min(1 - value.width, rounded(value.x + (event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0)))), y: Math.max(0, Math.min(1 - value.height, rounded(value.y + (event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0)))) });
          }} />}
          {corners.map(([corner, label]) => <button key={corner} className={`crop-handle crop-handle-${corner}`} type="button" disabled={disabled || !image} aria-label={`Ajustar esquina ${label}`} style={{ left: `${(value.x + (corner.includes("e") ? value.width : 0)) * 100}%`, top: `${(value.y + (corner.includes("s") ? value.height : 0)) * 100}%` }} onPointerDown={event => beginDrag(event, corner)} onPointerMove={mark} onPointerUp={endDrag} onPointerCancel={clearDrag} onLostPointerCapture={clearDrag} onKeyDown={event => {
            if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
            event.preventDefault(); const step = event.shiftKey ? .05 : .01;
            onChange(resize(value, corner, event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0, event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0));
          }} />)}
        </>}

      </div>}
      {!image && !error && <p className="hint">Preparando fotografía…</p>}
    </div>
    <div className="photo-toolbar" hidden={previewOnly} aria-label="Herramientas de la fotografía">
      <button type="button" className={cropping ? "tool-button active" : "tool-button"} aria-label={cropping ? "Terminar recorte" : "Recortar"} title={cropping ? "Terminar recorte" : "Recortar"} aria-pressed={cropping} disabled={disabled || !image} onClick={() => { setCropping(!cropping); setPanel(null); setShowOriginal(false); }}><OutlineIcon name={cropping ? "check" : "crop"} /></button>
      <button type="button" className="tool-button" aria-label="Girar a la izquierda" title="Girar a la izquierda" disabled={disabled || !image} onClick={() => onChange({ ...value, quarterTurns: (value.quarterTurns + 3) % 4 })}><OutlineIcon name="rotateLeft" /></button>
      <button type="button" className="tool-button" aria-label="Girar a la derecha" title="Girar a la derecha" disabled={disabled || !image} onClick={() => onChange({ ...value, quarterTurns: (value.quarterTurns + 1) % 4 })}><OutlineIcon name="rotateRight" /></button>
      <button type="button" className={panel === "light" ? "tool-button active" : "tool-button"} aria-label="Luz y color" title="Luz y color" aria-expanded={panel === "light"} disabled={disabled || !image} onClick={() => { setPanel(panel === "light" ? null : "light"); setCropping(false); setShowOriginal(false); }}><OutlineIcon name="light" /></button>
      <button type="button" className={panel === "filters" ? "tool-button active" : "tool-button"} aria-label="Filtros" title="Filtros" aria-expanded={panel === "filters"} disabled={disabled || !image} onClick={() => { setPanel(panel === "filters" ? null : "filters"); setCropping(false); setShowOriginal(false); }}><OutlineIcon name="effects" /></button>
    </div>
    <div className="photo-comparison" hidden={previewOnly}>
      <button type="button" className="text-button" aria-pressed={showOriginal} disabled={disabled || !image} onClick={() => setShowOriginal(!showOriginal)}>{showOriginal ? "Ver ajustes" : "Ver original"}</button>
      <button type="button" className="text-button" disabled={disabled} onClick={() => { onChange({ ...originalPhoto }); setCropping(false); setShowOriginal(false); }}>Restablecer</button>
    </div>
    {panel === "light" && !previewOnly && <div className="photo-adjustment-panel" aria-label="Luz y color">
      {([["brightness", "Brillo"], ["contrast", "Contraste"], ["warmth", "Calidez"]] as const).map(([field, label]) => <label key={field}><span>{label}<output>{value[field] ?? 0}</output></span><input type="range" min="-50" max="50" step="1" aria-label={label} disabled={disabled || showOriginal} value={value[field] ?? 0} onChange={event => onChange({ ...value, [field]: Number(event.target.value) })} /></label>)}
      <button type="button" className="text-button" disabled={disabled} onClick={() => onChange({ ...value, brightness: 0, contrast: 0, warmth: 0 })}>Restablecer luz y color</button>
    </div>}
    {panel === "filters" && !previewOnly && <div className="photo-filter-options" aria-label="Filtros suaves">
      {photoFilters.map((label, index) => <button key={label} type="button" className="photo-filter" aria-pressed={(value.filter ?? 0) === index} disabled={disabled || showOriginal} onClick={() => onChange({ ...value, filter: index })}>
        {image && <FilterThumbnail image={image} view={{ ...value, filter: index }} />}<span>{label}</span>
      </button>)}
    </div>}
    {cropping && !previewOnly && <p className="editor-help">Mueve las esquinas para encuadrarlo a tu gusto.</p>}
    {error && <p className="message error" role="alert">{error}</p>}
    {!valid && <p className="message error" role="alert">El recorte debe quedar dentro de la fotografía.</p>}
  </div>;
}

function FilterThumbnail({ image, view }: { image: HTMLImageElement; view: PhotoAdjustment }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const target = ref.current;
    if (!target) return;
    const width = image.naturalWidth * view.width, height = image.naturalHeight * view.height;
    const scale = 140 / Math.max(width, height);
    const swap = view.quarterTurns % 2 === 1;
    target.width = Math.max(1, Math.round((swap ? height : width) * scale));
    target.height = Math.max(1, Math.round((swap ? width : height) * scale));
    const context = target.getContext("2d");
    if (!context) return;
    context.translate(target.width / 2, target.height / 2);
    context.rotate(view.quarterTurns * Math.PI / 2);
    context.drawImage(image, view.x * image.naturalWidth, view.y * image.naturalHeight, width, height, -width * scale / 2, -height * scale / 2, width * scale, height * scale);
    const pixels = context.getImageData(0, 0, target.width, target.height);
    colorPixels(pixels.data, view);
    context.putImageData(pixels, 0, 0);
  }, [image, view]);
  return <canvas ref={ref} aria-hidden="true" />;
}
