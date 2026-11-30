"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "./api";

const eventName = "recuerdos-session-changed";
let lastLocalSignal = "";

export function notifySessionChange() {
  const signal = crypto.randomUUID();
  lastLocalSignal = signal;
  try {
    const channel = new BroadcastChannel(eventName);
    channel.postMessage(signal);
    channel.close();
  } catch { /* La comprobación al volver a la pestaña también valida la sesión. */ }
  try { localStorage.setItem(eventName, signal); }
  catch { /* Algunos navegadores no permiten almacenamiento local. */ }
}

export function useSessionSynchronization() {
  const [version, setVersion] = useState(0);
  const identity = useRef<string | null | undefined>(undefined);
  const generation = useRef(0);
  const restartSession = useCallback(() => {
    generation.current++;
    identity.current = undefined;
    setVersion(current => current + 1);
  }, []);
  const rememberSession = useCallback((email: string | null | undefined) => {
    if (identity.current !== email) generation.current++;
    identity.current = email;
  }, []);

  useEffect(() => {
    let active = true;
    let checking = false;
    let lastSignal = "";
    const reset = restartSession;
    function changed(signal: unknown) {
      if (typeof signal !== "string" || signal.length !== 36 || signal === lastSignal || signal === lastLocalSignal) return;
      lastSignal = signal;
      reset();
    }
    async function checkSession() {
      if (document.visibilityState === "hidden" || identity.current === undefined || checking) return;
      const requestGeneration = generation.current;
      checking = true;
      try {
        const session = await api<{ email: string }>("/account/session");
        if (active && requestGeneration === generation.current && session.email !== identity.current) reset();
      } catch (reason) {
        if (active && requestGeneration === generation.current && reason instanceof ApiError && reason.status === 401 && identity.current !== null) reset();
      } finally { checking = false; }
    }
    function storageChanged(event: StorageEvent) { if (event.key === eventName) changed(event.newValue); }
    let channel: BroadcastChannel | undefined;
    try { channel = new BroadcastChannel(eventName); channel.onmessage = event => changed(event.data); }
    catch { /* Los eventos de almacenamiento y foco siguen disponibles. */ }
    window.addEventListener("storage", storageChanged);
    window.addEventListener("focus", checkSession);
    window.addEventListener("pageshow", checkSession);
    document.addEventListener("visibilitychange", checkSession);
    return () => {
      active = false;
      generation.current++;
      channel?.close();
      window.removeEventListener("storage", storageChanged);
      window.removeEventListener("focus", checkSession);
      window.removeEventListener("pageshow", checkSession);
      document.removeEventListener("visibilitychange", checkSession);
    };
  }, [restartSession]);
  return { version, rememberSession, restartSession };
}
