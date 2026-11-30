"use client";

import { Field, ValidatedForm } from "./form-validation";
import { useEffect, useRef, useState, type CSSProperties, type SubmitEvent, type MouseEvent, type ReactNode } from "react";
import { api, ApiError, type Artwork } from "./api";
import OutlineIcon from "./outline-icon";

type Point = { x: number; y: number };
type Annotation = Point & { id: string; label: string; width: number; height: number };
type Draft = Omit<Annotation, "id"> & { id?: string };
const coordinate = (n: number) => Math.round(Math.max(0, Math.min(1, n)) * 10000) / 10000;

export default function ArtworkAnnotations({ artwork, editable, onLabelsChange, actions, onBusyChange }: { onBusyChange?: (busy: boolean) => void; actions?: ReactNode; artwork: Artwork; editable: boolean; onLabelsChange: (labels: string[]) => void }) {
  const [showOriginal, setShowOriginal] = useState(false);
  const [expandedPhoto, setExpandedPhoto] = useState(false);
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadVersion, setLoadVersion] = useState(0);
  const [loadedSource, setLoadedSource] = useState("");
  const [busy, setBusy] = useState(false);
  const [tagging, setTagging] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [label, setLabel] = useState("");
  const [error, setError] = useState("");
  const [loadFailed, setLoadFailed] = useState(false);
  const [notice, setNotice] = useState("");
  const [cursor, setCursor] = useState<Point>({ x: .5, y: .5 });
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [panelHeight, setPanelHeight] = useState(170);
  const labelInput = useRef<HTMLInputElement>(null);
  const imageTarget = useRef<HTMLButtonElement>(null);
  const modeButton = useRef<HTMLButtonElement>(null);
  const imageBox = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const markers = useRef(new Map<string, HTMLButtonElement>());
  const focusAfterMutation = useRef<string | null>(null);
  const adjusted = !!artwork.adjustment && (artwork.adjustment.x !== 0 || artwork.adjustment.y !== 0 || artwork.adjustment.width !== 1 || artwork.adjustment.height !== 1 || artwork.adjustment.quarterTurns !== 0 || (artwork.adjustment.brightness ?? 0) !== 0 || (artwork.adjustment.contrast ?? 0) !== 0 || (artwork.adjustment.warmth ?? 0) !== 0 || (artwork.adjustment.filter ?? 0) !== 0);
  const view = adjusted && !showOriginal ? artwork.adjustment! : { x: 0, y: 0, width: 1, height: 1, quarterTurns: 0 };
  const source = adjusted && !showOriginal ? artwork.previewUrl ?? artwork.photoUrl : artwork.photoUrl;
  const imageReady = loadedSource === source;
  const route = `/artworks/${artwork.id}/annotations`;
  const selected = annotations.find(item => item.id === activeId);

  useEffect(() => {
    let active = true;
    setLoading(true); setLoadFailed(false);
    api<Annotation[]>(route).then(result => { if (active) { setAnnotations(result); setError(""); } }, () => {
      if (active) { setError("No se pudieron cargar las etiquetas."); setLoadFailed(true); }
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [route, loadVersion]);
  useEffect(() => {
    if (!imageBox.current) return;
    const observer = new ResizeObserver(entries => {
      const { width, height } = entries[0].contentRect;
      setSize({ width, height });
    });
    observer.observe(imageBox.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!panel.current) return;
    const observer = new ResizeObserver(entries => setPanelHeight(entries[0].target.getBoundingClientRect().height));
    observer.observe(panel.current);
    return () => observer.disconnect();
  }, [draft, selected, size.width, size.height, panelHeight]);
  useEffect(() => { if (draft) labelInput.current?.focus(); }, [draft?.id, draft?.x, draft?.y, !!draft]);

  useEffect(() => {
    if (busy || !focusAfterMutation.current) return;
    const target = focusAfterMutation.current === "mode" ? modeButton.current : markers.current.get(focusAfterMutation.current);
    if (target) { target.focus(); focusAfterMutation.current = null; }
  }, [annotations, busy]);

  useEffect(() => { onBusyChange?.(busy); }, [busy, onBusyChange]);

  function displayed(item: Draft): Point | null {
    const x = (item.x + item.width / 2 - view.x) / view.width;
    const y = (item.y + item.height / 2 - view.y) / view.height;
    if (x < 0 || y < 0 || x > 1 || y > 1) return null;
    switch (view.quarterTurns) {
      case 1: return { x: 1 - y, y: x };
      case 2: return { x: 1 - x, y: 1 - y };
      case 3: return { x: y, y: 1 - x };
      default: return { x, y };
    }
  }
  function originalPoint(point: Point) {
    let { x, y } = point;
    switch (view.quarterTurns) {
      case 1: [x, y] = [y, 1 - x]; break;
      case 2: [x, y] = [1 - x, 1 - y]; break;
      case 3: [x, y] = [1 - y, x]; break;
    }
    return { x: view.x + x * view.width, y: view.y + y * view.height };
  }
  function mark(event: MouseEvent<HTMLButtonElement>) {
    if (!tagging || busy) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const point = event.detail === 0 ? cursor : { x: coordinate((event.clientX - rect.left) / rect.width), y: coordinate((event.clientY - rect.top) / rect.height) };
    const original = originalPoint(point);
    const width = coordinate(view.width * .02), height = coordinate(view.height * .02);
    setDraft({ x: coordinate(Math.max(view.x, Math.min(view.x + view.width - width, original.x - width / 2))), y: coordinate(Math.max(view.y, Math.min(view.y + view.height - height, original.y - height / 2))), width, height, label: "" });
    setCursor(point); setLabel(""); setActiveId(null); setError(""); setNotice("");
  }
  function closePanel() {
    setDraft(null); setActiveId(null); setError("");
    const marker = activeId ? markers.current.get(activeId) : null;
    (marker ?? (tagging ? imageTarget.current : modeButton.current))?.focus({ preventScroll: true });
  }
  async function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !draft || !label.trim()) return;
    setBusy(true); setError("");
    try {
      let item: Annotation;
      if (draft.id) {
        await api(`${route}/${draft.id}`, "PUT", { label: label.trim() });
        item = { ...draft, id: draft.id, label: label.trim() };
      } else item = await api<Annotation>(route, "POST", { ...draft, label: label.trim() });
      const updated = draft.id ? annotations.map(previous => previous.id === item.id ? item : previous) : [...annotations, item];
      focusAfterMutation.current = item.id;
      setAnnotations(updated); onLabelsChange(updated.map(previous => previous.label));
      setDraft(null); setActiveId(null); setNotice(draft.id ? "Etiqueta actualizada." : "Etiqueta guardada.");
    } catch (reason) { setError(reason instanceof ApiError && reason.status === 400 ? reason.message : "No se pudo guardar la etiqueta. Puedes volver a intentarlo."); }
    finally { setBusy(false); }
  }
  async function remove(item: Annotation) {
    setBusy(true); setError("");
    try {
      await api(`${route}/${item.id}`, "DELETE");
      const updated = annotations.filter(previous => previous.id !== item.id);
      focusAfterMutation.current = "mode";
      setAnnotations(updated); onLabelsChange(updated.map(previous => previous.label));
      setActiveId(null); setDraft(null); setNotice("Etiqueta quitada.");
    } catch { setError("No se pudo quitar la etiqueta. Puedes volver a intentarlo."); }
    finally { setBusy(false); }
  }

  const activePoint = draft ? displayed(draft) : selected ? displayed(selected) : null;
  // Keep the selected point clear. On narrow images, place the field below the photograph.
  let panelPosition: CSSProperties | undefined;
  if (activePoint && size.width >= 480 && size.height >= panelHeight + 16) {
    const x = activePoint.x * size.width, y = activePoint.y * size.height;
    const width = 232, gap = 28;
    const top = Math.max(8, Math.min(size.height - panelHeight - 8, y - panelHeight / 2));
    if (size.width - x >= width + gap + 8) panelPosition = { left: x + gap, top };
    else if (x >= width + gap + 8) panelPosition = { left: x - width - gap, top };
  }
  const pointStyle = (point: Point): CSSProperties => ({ left: `${point.x * 100}%`, top: `${point.y * 100}%` });
  const panelContent = (draft || selected) && <div ref={panel} className={`annotation-card${panelPosition ? " beside-point" : " below-photo"}`} style={panelPosition} onKeyDown={event => {
    if (event.key === "Escape" && !busy) { event.preventDefault(); event.stopPropagation(); closePanel(); }
  }}>
    {draft ? <ValidatedForm onSubmit={save}>
      <Field>Etiqueta<input ref={labelInput} required maxLength={100} disabled={busy} value={label} onChange={event => { setLabel(event.target.value); setError(""); }} placeholder="Por ejemplo, mamá o el sol" /></Field>
      {error && <p className="message error" role="alert">{error}</p>}
      <div className="actions"><button className="button primary" disabled={busy}>Guardar etiqueta</button><button type="button" className="button secondary" disabled={busy} onClick={closePanel}>Cancelar</button></div>
    </ValidatedForm> : selected && <>
      <strong className="annotation-name">{selected.label}</strong>
      {error && <p className="message error" role="alert">{error}</p>}
      <div className="actions">{editable && <><button className="text-button" type="button" disabled={busy} onClick={() => { setDraft(selected); setLabel(selected.label); setError(""); }}>Cambiar nombre</button><button className="text-button" type="button" disabled={busy} aria-label={`Quitar etiqueta ${selected.label}`} onClick={() => void remove(selected)}>Quitar etiqueta</button></>}
      <button className="text-button" type="button" disabled={busy} onClick={closePanel}>Cerrar etiqueta</button></div>
    </>}
  </div>;

  return <div className="annotations" onKeyDown={event => {
    if (event.key === "Escape" && !busy && (tagging || draft || selected)) {
      event.preventDefault(); event.stopPropagation(); setTagging(false); setDraft(null); setActiveId(null); modeButton.current?.focus();
    }
  }}>
    {tagging && <p className="annotation-help" id="annotation-instructions">Toca una parte del dibujo para ponerle nombre. Con teclado, mueve el punto con las flechas y pulsa Intro.</p>}
    <div className="annotation-stage"><div className={`annotation-image${expandedPhoto ? " expanded" : ""}`} ref={imageBox}>
      <img key={source} src={source} alt={artwork.title} onLoad={() => setLoadedSource(source)} onError={() => setError("No se pudo cargar la fotografía. Vuelve a abrir la obra.")} />
      {tagging && <button ref={imageTarget} className="annotation-target" type="button" disabled={busy || !imageReady} aria-label="Elegir punto del dibujo" aria-describedby="annotation-instructions" onClick={mark} onKeyDown={event => {
        if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
        event.preventDefault();
        const step = event.shiftKey ? .05 : .01;
        setCursor(point => ({ x: coordinate(Math.max(.01, Math.min(.99, point.x + (event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0)))), y: coordinate(Math.max(.01, Math.min(.99, point.y + (event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0)))) }));
      }} />}
      {tagging && !draft && <span className="annotation-cursor" style={pointStyle(cursor)} aria-hidden="true" />}
      {annotations.map(item => {
        const point = displayed(item);
        return point && <button key={item.id} ref={element => { if (element) markers.current.set(item.id, element); else markers.current.delete(item.id); }} type="button" className={`annotation-marker${activeId === item.id ? " selected" : ""}`} style={pointStyle(point)} disabled={busy} aria-label={`Etiqueta: ${item.label}`} aria-expanded={activeId === item.id} onClick={() => { setActiveId(activeId === item.id ? null : item.id); setDraft(null); setError(""); setNotice(""); }}>
          <span className="annotation-dot" aria-hidden="true" />
          <span className={`annotation-tooltip${point.x > .5 ? " align-right" : ""}${point.y < .15 ? " below" : ""}`} aria-hidden="true">{item.label}</span>
        </button>;
      })}
      {draft && activePoint && <span className="annotation-draft-marker" style={pointStyle(activePoint)} aria-hidden="true" />}
      {panelPosition && panelContent}
    </div></div>
    {!panelPosition && panelContent}
    <div className="annotation-controls" role="group" aria-label="Acciones de la obra">
      {editable && <button ref={modeButton} className="viewer-icon" title={tagging ? "Terminar etiquetado" : "Etiquetar dibujo"} aria-label={tagging ? "Terminar etiquetado" : "Etiquetar dibujo"} type="button" disabled={busy || loading || loadFailed || !imageReady} aria-pressed={tagging} onClick={() => {
        setTagging(!tagging); setDraft(null); setActiveId(null); setError(""); setNotice("");
        if (!tagging) requestAnimationFrame(() => imageTarget.current?.focus({ preventScroll: true }));
      }}><OutlineIcon name="tag" /></button>}
      {adjusted && <button className="text-button" type="button" disabled={busy} onClick={() => { setShowOriginal(!showOriginal); setDraft(null); setActiveId(null); }}>{showOriginal ? "Ver fotografía ajustada" : "Ver original"}</button>}
      <button className="viewer-icon" type="button" disabled={busy} aria-pressed={expandedPhoto} aria-label={expandedPhoto ? "Ajustar a la pantalla" : "Ampliar fotografía"} title={expandedPhoto ? "Ajustar a la pantalla" : "Ampliar fotografía"} onClick={() => setExpandedPhoto(!expandedPhoto)}><OutlineIcon name="expand" /></button>
      {actions}
    </div>
    {loading && <p className="hint" role="status">Cargando etiquetas…</p>}
    {error && !draft && !selected && <p className="message error" role="alert">{error}</p>}
    {loadFailed && <button className="text-button" type="button" onClick={() => setLoadVersion(value => value + 1)}>Volver a cargar etiquetas</button>}
    {notice && <p className="hint" role="status">{notice}</p>}
    {annotations.length > 0 && <ul className="annotation-list" aria-label="Etiquetas del dibujo">{annotations.map(item => <li key={item.id}><button className="text-button" type="button" disabled={busy} aria-pressed={activeId === item.id} onClick={() => {
      if (!displayed(item)) setShowOriginal(true);
      setActiveId(item.id); setDraft(null); setError(""); setNotice("");
      requestAnimationFrame(() => markers.current.get(item.id)?.focus());
    }}>{item.label}</button></li>)}</ul>}
  </div>;
}
