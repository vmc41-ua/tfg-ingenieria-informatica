"use client";

import { useEffect, useRef, useState } from "react";
import { api, ApiError, type Artwork } from "./api";
import OutlineIcon from "./outline-icon";

const maximumBytes = 10 * 1024 * 1024;

export default function VoiceNote({ artwork, editable, disabled = false, onChange, onBusyChange }: {
  artwork: Artwork;
  editable: boolean;
  disabled?: boolean;
  onChange: (exists: boolean) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirmation, setConfirmation] = useState<"replace" | "delete" | null>(null);
  const [version, setVersion] = useState(0);
  const active = useRef(true);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<number | null>(null);
  const route = `/artworks/${artwork.id}/voice-note`;

  function releaseMicrophone() {
    if (timer.current !== null) window.clearInterval(timer.current);
    timer.current = null;
    stream.current?.getTracks().forEach(track => track.stop());
    stream.current = null;
  }

  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      if (recorder.current?.state === "recording") recorder.current.stop();
      releaseMicrophone();
    };
  }, []);

  useEffect(() => {
    if (!file) { setPreview(""); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function record() {
    if (disabled || busy || recording) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Este navegador no permite grabar audio. Puedes adjuntar un archivo.");
      return;
    }
    setBusy(true); onBusyChange(true); setError(""); setNotice(""); setConfirmation(null);
    let startedRecording = false;
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!active.current) { media.getTracks().forEach(track => track.stop()); return; }
      stream.current = media;
      const source = new MediaRecorder(media);
      recorder.current = source;
      const chunks: Blob[] = [];
      let bytes = 0;
      let failed = false;
      source.ondataavailable = event => {
        bytes += event.data.size;
        if (bytes <= maximumBytes) chunks.push(event.data);
        else if (source.state === "recording") source.stop();
      };
      source.onerror = () => {
        failed = true;
        releaseMicrophone();
        if (active.current) {
          setRecording(false); onBusyChange(false);
          setError("La grabación se ha interrumpido. Puedes volver a intentarlo.");
        }
      };
      source.onstop = () => {
        releaseMicrophone();
        if (!active.current) return;
        setRecording(false); onBusyChange(false);
        if (failed) return;
        if (bytes > maximumBytes) { setError("La grabación supera los 10 MiB. Graba una nota más breve."); return; }
        if (!bytes) { setError("No se ha capturado audio. Vuelve a intentarlo."); return; }
        const type = source.mimeType || chunks[0]?.type || "audio/webm";
        const extension = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm";
        setFile(new File(chunks, `nota-de-voz.${extension}`, { type }));
      };
      source.start(250);
      startedRecording = true;
      setFile(null); setRecording(true); setElapsed(0);
      const started = Date.now();
      timer.current = window.setInterval(() => {
        const seconds = Math.floor((Date.now() - started) / 1000);
        setElapsed(seconds);
        if (seconds >= 119 && source.state === "recording") source.stop();
      }, 250);
    } catch {
      releaseMicrophone();
      if (active.current) setError("No se pudo acceder al micrófono. Comprueba los permisos o adjunta un archivo de audio.");
    } finally {
      if (active.current) setBusy(false);
      if (!startedRecording) onBusyChange(false);
    }
  }

  async function save() {
    if (!file || busy || disabled) return;
    setBusy(true); onBusyChange(true); setError(""); setNotice("");
    const fields = new FormData(); fields.set("audio", file);
    try {
      await api(route, "PUT", fields);
      setVersion(Date.now()); onChange(true); setFile(null); setConfirmation(null); setNotice("Nota de voz guardada.");
    } catch (reason) {
      setError(reason instanceof ApiError && reason.status === 400 ? reason.message : "No se pudo guardar la nota de voz. Inténtalo de nuevo.");
    } finally { setBusy(false); onBusyChange(false); }
  }

  async function remove() {
    if (busy || disabled) return;
    setBusy(true); onBusyChange(true); setError(""); setNotice("");
    try { await api(route, "DELETE"); onChange(false); setConfirmation(null); setNotice("Nota de voz eliminada."); }
    catch { setError("No se pudo eliminar la nota de voz."); }
    finally { setBusy(false); onBusyChange(false); }
  }

  if (!editable && !artwork.hasVoiceNote) return null;
  return (
    <section className="voice-note" aria-label="Nota de voz">
      <h3>Nota de voz</h3>
      {artwork.hasVoiceNote && <audio key={version} controls preload="metadata" src={`/api${route}?v=${version}`} aria-label="Nota de voz guardada" />}
      {error && <p className="message error" role="alert">{error}</p>}
      {notice && <p className="message success" role="status">{notice}</p>}
      {editable && <button className="text-button voice-toggle" type="button" aria-expanded={open} disabled={busy || disabled || recording} onClick={() => setOpen(!open)}><OutlineIcon name="audio" />{open ? "Cerrar opciones de audio" : artwork.hasVoiceNote ? "Cambiar nota de voz" : "Añadir nota de voz"}</button>}
      {editable && <div hidden={!open}>
        <p className="hint">Hasta dos minutos y 10 MiB. Graba lo que cuenta el niño o adjunta un audio.</p>
        <div className="actions">
          {recording ? <button className="button primary" type="button" onClick={() => recorder.current?.stop()}>Detener grabación</button>
            : <button className="button secondary" type="button" disabled={busy || disabled} onClick={() => void record()}>Grabar nota de voz</button>}
          {artwork.hasVoiceNote && <button className="text-button" type="button" disabled={busy || disabled || recording} onClick={() => setConfirmation("delete")}>Eliminar nota de voz</button>}
        </div>
        {recording && <p role="status">Grabando · {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")}</p>}
        <label className="audio-upload">
          <span className="button secondary">Elegir audio</span>
          <input type="file" accept="audio/*,.m4a,.webm,.ogg,.mp3,.wav,.flac" disabled={busy || disabled || recording} onChange={event => {
          const selected = event.target.files?.[0]; event.target.value = "";
          if (!selected) return;
          if (!selected.size || selected.size > maximumBytes) { setError("Selecciona un audio de hasta 10 MiB."); return; }
          setFile(selected); setConfirmation(null); setError(""); setNotice("");
        }} /></label>
        {file && !recording && <div className="voice-draft">
          <p>Audio seleccionado · {file.name}</p>
          {preview && <audio controls src={preview} aria-label="Vista previa del audio seleccionado" />}
          <div className="actions">
            <button type="button" className="button primary" disabled={busy || disabled} onClick={() => artwork.hasVoiceNote ? setConfirmation("replace") : void save()}>{busy ? "Guardando…" : "Guardar nota de voz"}</button>
            <button type="button" className="text-button" disabled={busy || disabled} onClick={() => { setFile(null); setConfirmation(null); }}>Descartar audio seleccionado</button>
          </div>
        </div>}
        {confirmation && <div className="collection-confirm" role="group" aria-label="Confirmación de nota de voz">
          <p>{confirmation === "delete" ? "¿Eliminar la nota de voz? Esta acción es permanente." : "¿Sustituir la nota de voz guardada por el audio seleccionado?"}</p>
          <div className="actions">
            <button className="button primary" type="button" disabled={busy || disabled} onClick={() => confirmation === "delete" ? void remove() : void save()}>Confirmar {confirmation === "delete" ? "eliminación" : "sustitución"}</button>
            <button className="button secondary" type="button" disabled={busy || disabled} onClick={() => setConfirmation(null)}>Cancelar</button>
          </div>
        </div>}
      </div>}
    </section>
  );
}
