"use client";

import { useEffect, useId, useRef, useState } from "react";
import { localDate } from "./api";
import { Field } from "./form-validation";

const months = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const isoDay = (year: number, month: number, day: number) => `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

export default function DateField({ label, name, value, defaultValue = "", onChange, min = "1900-01-01", max = localDate(), required = false }: {
  label: string; name?: string; value?: string; defaultValue?: string; onChange?: (value: string) => void; min?: string; max?: string; required?: boolean;
}) {
  const calendarId = useId();
  const [stored, setStored] = useState(defaultValue);
  const current = value ?? stored;
  const [open, setOpen] = useState(false);
  const [above, setAbove] = useState(false);
  const [month, setMonth] = useState((current || max).slice(0, 7));
  const wrapper = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const year = Number(month.slice(0, 4)), monthIndex = Number(month.slice(5, 7)) - 1;
  const offset = (new Date(Date.UTC(year, monthIndex, 1)).getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const minYear = Number(min.slice(0, 4)), maxYear = Number(max.slice(0, 4));

  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) { if (!wrapper.current?.contains(event.target as Node)) setOpen(false); }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  function choose(next: string) { setStored(next); onChange?.(next); }
  function shift(amount: number) {
    const date = new Date(Date.UTC(year, monthIndex + amount, 1));
    setMonth(isoDay(date.getUTCFullYear(), date.getUTCMonth(), 1).slice(0, 7));
  }
  return <div className="date-field" ref={wrapper} onKeyDown={event => {
    if (event.key === "Escape") { setOpen(false); trigger.current?.focus(); }
  }}>
    <Field>{label}<input className="date-input" name={name} type="date" value={current} min={min} max={max} required={required} onChange={event => choose(event.target.value)} /></Field>
    <button className="date-trigger" type="button" ref={trigger} aria-label={`Elegir ${label.toLocaleLowerCase("es")}`} aria-expanded={open} onClick={() => {
      if (!open) {
        setMonth((current || max).slice(0, 7));
        const bounds = wrapper.current?.getBoundingClientRect();
        setAbove(!!bounds && innerHeight - bounds.bottom - (innerWidth <= 680 ? 90 : 0) < 340 && bounds.top > 340);
      }
      setOpen(!open);
    }}><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M7 3v4M17 3v4M3 11h18M7 15h2M12 15h2" /></svg></button>
    {open && <div className={`calendar-panel${above ? " above" : ""}`} role="dialog" aria-label={`Calendario de ${label.toLocaleLowerCase("es")}`}>
      <div className="calendar-heading">
        <button type="button" className="calendar-arrow" aria-label="Mes anterior" disabled={month <= min.slice(0, 7)} onClick={() => shift(-1)}>‹</button>
        <label className="sr-only" htmlFor={`${calendarId}-month`}>Mes del calendario</label>
        <select id={`${calendarId}-month`} value={monthIndex} onChange={event => setMonth(isoDay(year, Number(event.target.value), 1).slice(0, 7))}>{months.map((text, index) => <option key={text} value={index}>{text}</option>)}</select>
        <label className="sr-only" htmlFor={`${calendarId}-year`}>Año del calendario</label>
        <select id={`${calendarId}-year`} value={year} onChange={event => setMonth(isoDay(Number(event.target.value), monthIndex, 1).slice(0, 7))}>{Array.from({ length: Math.max(1, maxYear - minYear + 1) }, (_, index) => minYear + index).map(item => <option key={item} value={item}>{item}</option>)}</select>
        <button type="button" className="calendar-arrow" aria-label="Mes siguiente" disabled={month >= max.slice(0, 7)} onClick={() => shift(1)}>›</button>
      </div>
      <div className="calendar-grid">
        {["L", "M", "X", "J", "V", "S", "D"].map(day => <span className="calendar-weekday" key={day}>{day}</span>)}
        {Array.from({ length: offset }, (_, index) => <span key={`empty-${index}`} />)}
        {Array.from({ length: count }, (_, index) => index + 1).map(day => {
          const date = isoDay(year, monthIndex, day);
          return <button type="button" key={date} className={date === current ? "calendar-day selected" : "calendar-day"} aria-label={`${day} de ${months[monthIndex].toLocaleLowerCase("es")} de ${year}`} aria-pressed={date === current} disabled={date < min || date > max} onClick={() => {
            choose(date); setOpen(false); trigger.current?.focus();
          }}>{day}</button>;
        })}
      </div>
    </div>}
  </div>;
}
