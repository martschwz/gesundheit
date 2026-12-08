// Schnell eintragen: Fotos im Hintergrund schätzen, Mahlzeiten mit einem Tipp speichern,
// Tagesampel und leichter Modus.
import { useSyncExternalStore } from "react";
import { getState, newId, ownerId, upsert } from "./store";
import { estimateMeal } from "./ai";
import { slotForHour, sum } from "./calc";
import { dayKey } from "./date";
import type { FoodItem, Meal, Mode, Rating, Slot, Source } from "./types";

/** Mahlzeit speichern (Summen werden aus den Bestandteilen berechnet). */
export function saveMeal(m: { day: string; slot: Slot; title: string; items: FoodItem[]; source: Source; created_at?: string }) {
  const row: Meal = { id: newId(), owner: ownerId(), ...m, ...sum(m.items), created_at: m.created_at ?? new Date().toISOString() };
  upsert("meals", [row]);
  return row;
}

/* ---------- Fotos im Hintergrund schätzen ---------- */
export type Job = { id: string; file: File; preview: string; day: string; slot: Slot; at: string; status: "wartet" | "läuft" | "fehler"; error?: string };
let jobs: Job[] = [];
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const setJobs = (j: Job[]) => { jobs = j; emit(); };
export const useJobs = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => jobs);

/** Fotos in die Warteschlange: Tag und Mahlzeit ergeben sich aus der Aufnahmezeit des Fotos. */
export function addPhotos(files: File[], fallbackDay?: string) {
  const now = Date.now();
  const add: Job[] = files.map((file) => {
    // Bei Fotos aus der Galerie ist lastModified meist der Aufnahmezeitpunkt
    const t = file.lastModified && file.lastModified <= now ? new Date(file.lastModified) : new Date();
    const day = fallbackDay && fallbackDay !== dayKey() && now - t.getTime() < 60_000 ? fallbackDay : dayKey(t);
    return { id: newId(), file, preview: URL.createObjectURL(file), day, slot: slotForHour(t.getHours()), at: t.toISOString(), status: "wartet" };
  });
  setJobs([...jobs, ...add]);
  run();
}

let running = false;
async function run() {
  if (running) return;
  running = true;
  try {
    for (;;) {
      const job = jobs.find((j) => j.status === "wartet");
      if (!job) break;
      setJobs(jobs.map((j) => (j.id === job.id ? { ...j, status: "läuft" } : j)));
      try {
        const r = await estimateMeal({ file: job.file });
        if (!r.items.length) throw new Error(r.hint || "Auf dem Foto war kein Essen zu erkennen.");
        saveMeal({ day: job.day, slot: job.slot, title: r.title || r.items.map((i) => i.name).join(", "), items: r.items, source: "foto", created_at: job.at });
        URL.revokeObjectURL(job.preview);
        setJobs(jobs.filter((j) => j.id !== job.id));
      } catch (e) {
        setJobs(jobs.map((j) => (j.id === job.id ? { ...j, status: "fehler", error: (e as Error).message } : j)));
      }
    }
  } finally {
    running = false;
  }
}

export function retryJob(id: string) { setJobs(jobs.map((j) => (j.id === id ? { ...j, status: "wartet", error: undefined } : j))); run(); }
export function dropJob(id: string) {
  const j = jobs.find((x) => x.id === id);
  if (j) URL.revokeObjectURL(j.preview);
  setJobs(jobs.filter((x) => x.id !== id));
}

/* ---------- Grob schätzen: für unklare Situationen ---------- */
export const ROUGH: { label: string; kcal: number; protein: number; slot?: Slot }[] = [
  { label: "🍪 Kleiner Snack", kcal: 150, protein: 3, slot: "snack" },
  { label: "🍫 Süßes", kcal: 250, protein: 3, slot: "snack" },
  { label: "🍺 Getränk", kcal: 200, protein: 1, slot: "snack" },
  { label: "🥪 Kleine Mahlzeit", kcal: 400, protein: 18 },
  { label: "🍽️ Normale Mahlzeit", kcal: 650, protein: 30 },
  { label: "🍕 Große Mahlzeit / Restaurant", kcal: 1000, protein: 40 },
];

export function addRough(day: string, r: (typeof ROUGH)[number]) {
  const name = r.label.replace(/^\S+\s/, "");
  return saveMeal({ day, slot: r.slot ?? slotForHour(new Date().getHours()), title: `${name} (grob)`, items: [{ name, amount: "geschätzt", kcal: r.kcal, protein: r.protein, carbs: Math.round((r.kcal * 0.45) / 4), fat: Math.round((r.kcal * 0.35) / 9) }], source: "hand" });
}

/* ---------- Tagesampel und Modus ---------- */
export function rateDay(day: string, rating: Rating) { upsert("day_ratings", [{ owner: ownerId(), day, rating }]); }
export function setMode(mode: Mode) { upsert("prefs", [{ owner: ownerId(), mode }]); }
export const currentMode = (): Mode => getState().data.prefs[0]?.mode ?? "genau";
