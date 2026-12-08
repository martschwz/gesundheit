import { useState } from "react";
import { setBusy, useStore } from "../lib/store";
import { estimateDay, type DayEstimate } from "../lib/ai";
import { SLOTS, fmt, slotLabel, sum } from "../lib/calc";
import { addDays, dayKey, formatDay } from "../lib/date";
import { rateDay, saveMeal } from "../lib/quick";
import type { Rating, Slot } from "../lib/types";
import { Seg, toast } from "../components/ui";

export const RATINGS: [Rating, string, string][] = [
  ["gut", "🟢", "Gut"],
  ["okay", "🟡", "Okay"],
  ["viel", "🔴", "Zu viel"],
];

/** Abendcheck: den ganzen Tag in eigenen Worten erzählen, die KI macht Mahlzeiten daraus. */
export function CheckIn({ initialDay, onDone }: { initialDay: string; onDone: (day: string) => void }) {
  const today = dayKey();
  const [day, setDay] = useState(initialDay >= addDays(today, -1) ? initialDay : today);
  const meals = useStore((s) => s.data.meals).filter((m) => m.day === day);
  const ratingsMissing = useStore((s) => s.missing.includes("day_ratings"));
  const rating = useStore((s) => s.data.day_ratings.find((r) => r.day === day)?.rating);
  const [text, setText] = useState("");
  const [busy, setBusyState] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [result, setResult] = useState<DayEstimate | null>(null);

  async function run() {
    setBusyState(true); setBusy(true); setErr(null);
    try {
      const r = await estimateDay(text, meals.map((m) => `${slotLabel(m.slot)}: ${m.title}`));
      if (!r.meals.length) setErr(r.hint || "Ich habe nichts Essbares herausgelesen. Magst du es nochmal anders erzählen?");
      else setResult(r);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusyState(false); setBusy(false);
    }
  }

  function saveAll() {
    if (!result) return;
    result.meals.forEach((m, i) => saveMeal({ day, slot: m.slot, title: m.title, items: m.items, source: "text", created_at: new Date(Date.now() + i).toISOString() }));
    toast(`${result.meals.length} ${result.meals.length === 1 ? "Mahlzeit" : "Mahlzeiten"} eingetragen 👍`);
    onDone(day);
  }

  const setSlot = (i: number, slot: Slot) => setResult((r) => r && { ...r, meals: r.meals.map((m, j) => (j === i ? { ...m, slot } : m)) });
  const drop = (i: number) => setResult((r) => r && { ...r, meals: r.meals.filter((_, j) => j !== i) });

  return (
    <div className="grid narrow">
      <div className="row"><button className="btn sm ghost" onClick={() => onDone(day)}>‹ Zurück</button></div>
      <section className="card grid">
        <h2>🌙 Wie war {day === today ? "dein Tag" : "der Tag gestern"}?</h2>
        <Seg value={day} onChange={(d) => { setDay(d); setResult(null); }} label="Tag" options={[[today, "Heute"], [addDays(today, -1), "Gestern"]]} />

        {!result ? <>
          <label className="f">Erzähl einfach, was du gegessen und getrunken hast – grob reicht völlig.
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5}
              placeholder="z. B. Morgens Müsli, mittags in der Kantine Schnitzel mit Pommes, nachmittags zwei Kekse, abends Brot mit Käse und ein Bier." />
          </label>
          <span className="small muted">Tipp: Tippe auf das 🎤 auf deiner Tastatur und sprich einfach.</span>
          {meals.length > 0 && <span className="small muted">Schon eingetragen: {meals.map((m) => m.title).join(", ")} – das wird nicht doppelt gezählt.</span>}
          <button className="btn primary big" disabled={busy || text.trim().length < 3} onClick={run}>{busy ? "Wird ausgewertet …" : "Auswerten"}</button>
        </> : <>
          {result.hint && <div className="notice">💡 {result.hint}</div>}
          <div className="grid" style={{ gap: 8 }}>
            {result.meals.map((m, i) => (
              <div key={i} className="item">
                <div className="row"><b style={{ flex: 1, minWidth: 0 }}>{m.title}</b><b>{fmt(sum(m.items).kcal)} kcal</b>
                  <button className="btn sm ghost" onClick={() => drop(i)} aria-label="Entfernen">✕</button></div>
                <span className="small muted">{m.items.map((x) => `${x.name}${x.amount ? ` (${x.amount})` : ""}`).join(", ")}</span>
                <Seg value={m.slot} onChange={(s) => setSlot(i, s)} options={SLOTS} label="Mahlzeit" />
              </div>
            ))}
          </div>
          <div className="total"><b>{fmt(sum(result.meals.flatMap((m) => m.items)).kcal)} kcal</b><span className="small muted">zusammen – einzelne Mahlzeiten kannst du danach auf „Heute“ antippen und ändern.</span></div>
          <div className="row">
            <button className="btn primary big" onClick={saveAll} disabled={!result.meals.length}>Alle eintragen</button>
            <button className="btn ghost" onClick={() => setResult(null)}>Nochmal erzählen</button>
          </div>
        </>}
        {err && <div className="notice err" role="alert">{err}</div>}
      </section>

      {!ratingsMissing && (
        <section className="card grid">
          <h3>Oder nur kurz bewerten</h3>
          <p className="small muted" style={{ margin: 0 }}>Keine Lust auf Details? Auch das zählt für deine Serie.</p>
          <div className="ampel">
            {RATINGS.map(([k, icon, label]) => (
              <button key={k} aria-pressed={rating === k} onClick={() => { rateDay(day, k); toast(`${formatDay(day)}: ${label} – gespeichert`); }}>{icon}<span>{label}</span></button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
