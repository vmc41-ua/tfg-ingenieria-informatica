"use client";

import { useEffect, useId, useRef, useState, type ComponentProps } from "react";

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
function isControl(target: EventTarget | null): target is Control {
  return target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement;
}
const blankTextMessage = "Escribe algo más que espacios.";
function validateRequiredText(input: Control) {
  const text = input instanceof HTMLTextAreaElement || input instanceof HTMLInputElement && ["text", "search"].includes(input.type);
  if (!text || !input.required || input.disabled) return;
  if (input.validity.customError && input.validationMessage !== blankTextMessage) return;
  input.setCustomValidity(input.value && !input.value.trim() ? blankTextMessage : "");
}
function validationMessage(input: Control) {
  const validity = input.validity;
  if (validity.valid) return "";
  if (validity.valueMissing) return input instanceof HTMLSelectElement ? "Selecciona una opción." : input instanceof HTMLInputElement && input.type === "date" ? "Indica una fecha." : "Completa este dato.";
  if (validity.typeMismatch) return "Revisa el formato de este dato.";
  if (validity.rangeUnderflow && input instanceof HTMLInputElement) return `El valor debe ser igual o posterior a ${input.min}.`;
  if (validity.rangeOverflow && input instanceof HTMLInputElement) return `El valor no puede superar ${input.max}.`;
  if (validity.tooShort && input instanceof HTMLInputElement) return `Usa al menos ${input.minLength} caracteres.`;
  return input.validationMessage;
}

export function ValidatedForm({ onSubmit, noValidate = false, ...props }: ComponentProps<"form">) {
  function submit(event: Parameters<NonNullable<ComponentProps<"form">["onSubmit"]>>[0]) {
    if (!noValidate) {
      for (const element of Array.from(event.currentTarget.elements)) {
        if (isControl(element)) validateRequiredText(element);
      }
    }
    if (!noValidate && !event.currentTarget.checkValidity()) {
      event.preventDefault();
      event.currentTarget.querySelector<Control>("input:invalid, select:invalid, textarea:invalid")?.focus();
      return;
    }
    onSubmit?.(event);
  }
  return <form {...props} noValidate onSubmit={submit} onInvalidCapture={event => {
    event.preventDefault();
    props.onInvalidCapture?.(event);
  }} />;
}

export function Field({ children, ...props }: ComponentProps<"label">) {
  const errorId = useId();
  const [message, setMessage] = useState("");
  const control = useRef<Control | null>(null);
  function update(input: Control) {
    control.current = input;
    validateRequiredText(input);
    const next = validationMessage(input);
    setMessage(next);
    input.setAttribute("aria-invalid", String(Boolean(next)));
    const descriptions = (input.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(id => id && id !== errorId);
    if (next) descriptions.push(errorId);
    if (descriptions.length) input.setAttribute("aria-describedby", descriptions.join(" "));
    else input.removeAttribute("aria-describedby");
  }
  useEffect(() => {
    if (message && control.current?.validity.valid) update(control.current);
  });
  return <div className="validated-field" onInvalid={event => {
    if (isControl(event.target)) update(event.target);
  }} onInput={event => {
    if (isControl(event.target)) {
      validateRequiredText(event.target);
      if (message) update(event.target);
    }
  }} onChange={event => {
    if (isControl(event.target)) {
      validateRequiredText(event.target);
      if (message) update(event.target);
    }
  }}>
    <label {...props}>{children}</label>
    {message && <p id={errorId} className="field-error" aria-live="polite">{message}</p>}
  </div>;
}
