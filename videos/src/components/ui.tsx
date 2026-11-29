import { useEffect, useState } from "react";

type ToastMsg = { text: string; undo?: () => void };
let showToast: (m: ToastMsg) => void = () => {};
/** Kurze Meldung unten; mit `undo` erscheint ein „Rückgängig“-Knopf. */
export const toast = (text: string, undo?: () => void) => showToast({ text, undo });

export function Toaster() {
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  useEffect(() => {
    let t: number | undefined;
    showToast = (m) => {
      setMsg(m);
      clearTimeout(t);
      t = window.setTimeout(() => setMsg(null), m.undo ? 5000 : 2600);
    };
  }, []);
  if (!msg) return null;
  return (
    <div className="toast" role="status">
      <span>{msg.text}</span>
      {msg.undo && <button onClick={() => { msg.undo!(); setMsg(null); }}>Rückgängig</button>}
    </div>
  );
}

export function Seg<T extends string | number>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label?: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([v, l]) => (
        <button key={String(v)} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>{l}</button>
      ))}
    </div>
  );
}

export function Confirm({ label, confirmLabel = "Ja, löschen", onConfirm, className = "btn sm ghost" }: { label: string; confirmLabel?: string; onConfirm: () => void; className?: string }) {
  const [ask, setAsk] = useState(false);
  if (!ask) return <button className={className} onClick={() => setAsk(true)}>{label}</button>;
  return (
    <span className="row">
      <span className="small">Wirklich?</span>
      <button className="btn sm bad" onClick={() => { setAsk(false); onConfirm(); }}>{confirmLabel}</button>
      <button className="btn sm ghost" onClick={() => setAsk(false)}>Nein</button>
    </span>
  );
}

/** Filter-Chips für Kategorien. "" = alle, "-" = ohne Kategorie. */
export function CategoryChips({ value, onChange, categories, counts }: { value: string; onChange: (v: string) => void; categories: string[]; counts?: Map<string, number> }) {
  if (!categories.length) return null;
  const n = (k: string) => (counts ? ` ${counts.get(k) ?? 0}` : "");
  return (
    <div className="chips" role="group" aria-label="Kategorie">
      <button aria-pressed={value === ""} onClick={() => onChange("")}>Alle{n("")}</button>
      {categories.map((c) => <button key={c} aria-pressed={value === c} onClick={() => onChange(c)}>{c}{n(c)}</button>)}
      {(!counts || (counts.get("-") ?? 0) > 0 || value === "-") && <button aria-pressed={value === "-"} onClick={() => onChange("-")}>Ohne Kategorie{n("-")}</button>}
    </div>
  );
}

export function Search({ value, onChange, placeholder = "Suchen …" }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return <input type="search" className="search" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} aria-label="Suchen" />;
}

/** Lange Listen nur stückweise zeigen. */
export function useMore(step = 40) {
  const [n, setN] = useState(step);
  return { n, more: () => setN((x) => x + step), reset: () => setN(step) };
}
