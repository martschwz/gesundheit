import { useState } from "react";
import { newId, ownerId, remove, upsert, useStore } from "../lib/store";
import { SLOTS, fmt, goals, parseNum, slotForHour, sum } from "../lib/calc";
import { ROUGH, addPhotos, addRough, dropJob, rateDay, retryJob, saveMeal, useJobs } from "../lib/quick";
import { RATINGS } from "./CheckIn";
import { addDays, dayKey, formatDay } from "../lib/date";
import { currentKg, weightPoints } from "../lib/selectors";
import type { Meal, Settings } from "../lib/types";
import type { Go } from "../App";
import { Bar, Confirm, Ring, toast } from "../components/ui";
import { WaterCard } from "./Values";
import { activeDays, streak } from "../lib/achievements";

export function Today({ day, setDay, settings, go }: { day: string; setDay: (d: string) => void; settings: Settings; go: Go }) {
  const allMeals = useStore((s) => s.data.meals);
  const weights = useStore((s) => s.data.weights);
  const favorites = useStore((s) => s.data.favorites);
  const outdated = useStore((s) => s.schemaOutdated);
  const ratings = useStore((s) => s.data.day_ratings);
  const ratingsOk = useStore((s) => !s.missing.includes("day_ratings"));
  const mode = useStore((s) => s.data.prefs[0]?.mode ?? "genau");
  const jobs = useJobs();
  const meals = allMeals.filter((m) => m.day === day).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const kg = currentKg(weightPoints(weights), settings);
  const g = goals(settings, kg);
  const total = sum(meals);
  const today = dayKey();
  const isToday = day === today;
  const light = mode === "leicht";
  const rating = ratings.find((r) => r.day === day)?.rating;
  // Ampel: im leichten Modus immer, sonst abends bzw. für vergangene Tage, wenn kaum etwas eingetragen ist
  const showAmpel = ratingsOk && (light || ((!isToday || new Date().getHours() >= 18) && meals.length < 2) || !!rating);

  function photos(list: FileList | null) {
    const files = [...(list ?? [])].filter((f) => f.type.startsWith("image/"));
    if (!files.length) return;
    addPhotos(files, day);
    toast(files.length > 1 ? `${files.length} Fotos werden geschätzt …` : "Foto wird geschätzt …");
  }

  function toFavorite(m: Meal) {
    if (favorites.some((f) => f.title.trim().toLowerCase() === m.title.trim().toLowerCase())) return toast("Ist schon ein Favorit");
    upsert("favorites", [{ id: newId(), owner: ownerId(), title: m.title, slot: m.slot, items: m.items, kcal: m.kcal, protein: m.protein, carbs: m.carbs, fat: m.fat, uses: 0, created_at: new Date().toISOString() }]);
    toast("Als Favorit gespeichert ⭐");
  }

  return (
    <div className="grid narrow">
      <div className="daynav">
        <button className="btn sm" onClick={() => setDay(addDays(day, -1))} aria-label="Tag zurück">‹</button>
        <div className="center"><h2>{formatDay(day, today)}</h2>
          {isToday && (() => { const s = streak(activeDays({ meals: allMeals, ratings })); return s.current > 1 ? <button className="streakchip" onClick={() => go("coach")}>🔥 {s.current} Tage am Stück dabei</button> : null; })()}
        </div>
        <button className="btn sm" onClick={() => setDay(addDays(day, 1))} disabled={day >= today} aria-label="Tag vor">›</button>
      </div>

      {light && showAmpel && <Ampel day={day} rating={rating} light />}

      {(!light || meals.length > 0) && <section className="card today">
        <Ring eaten={total.kcal} goal={g.kcal} />
        <div className="grid" style={{ gap: 10, alignContent: "center" }}>
          <div className="small muted"><b className="ink">{fmt(total.kcal)}</b> von {fmt(g.kcal)} kcal gegessen</div>
          <Bar label="Eiweiß" value={total.protein} goal={g.protein} />
          <Bar label="Kohlenhydrate" value={total.carbs} />
          <Bar label="Fett" value={total.fat} />
        </div>
      </section>}

      <section className="addbar" aria-label="Essen eintragen">
        <label className="btn primary big">📷 Foto
          <input type="file" accept="image/*" capture="environment" className="sr" onChange={(e) => { photos(e.target.files); e.target.value = ""; }} />
        </label>
        <label className="btn big">🖼️ Fotos nach­tragen
          <input type="file" accept="image/*" multiple className="sr" onChange={(e) => { photos(e.target.files); e.target.value = ""; }} />
        </label>
        <button className="btn big" onClick={() => go("check", { day })}>🌙 Tag erzählen</button>
        <button className="btn big" onClick={() => go("add", { day, mode: "favorit" })}>✏️ Mehr …</button>
      </section>

      {jobs.length > 0 && <Jobs />}
      <Quick day={day} />
      {!light && showAmpel && <Ampel day={day} rating={rating} />}

      {isToday && !weights.some((w) => w.day === today) && <QuickWeight />}
      {!outdated && <WaterCard day={day} settings={settings} compact />}

      {SLOTS.map(([slot, label]) => {
        const list = meals.filter((m) => m.slot === slot);
        if (!list.length) return null;
        return (
          <section key={slot} className="card grid" style={{ gap: 8 }}>
            <div className="row"><h3>{label}</h3><span className="spacer" /><span className="muted small"><b>{fmt(sum(list).kcal)}</b> kcal</span></div>
            {list.map((m) => (
              <div key={m.id} className="meal">
                <button className="meal-main" onClick={() => go("add", { day, meal: m })}>
                  <b>{m.title || "Mahlzeit"}</b>
                  <span className="small muted">{m.items.map((i) => i.name).join(", ")}</span>
                </button>
                <span className="kcal">{fmt(m.kcal)}</span>
                <div className="meal-actions">
                  <button className="btn sm ghost" onClick={() => toFavorite(m)} aria-label="Als Favorit speichern" title="Als Favorit speichern">☆</button>
                  <Confirm label="✕" onConfirm={() => remove("meals", [m])} />
                </div>
              </div>
            ))}
          </section>
        );
      })}
      {!meals.length && <p className="muted center">{light ? "Kein Stress: Ein Foto, ein Satz oder die Ampel genügt." : "Noch nichts eingetragen. Fotografiere einfach deine nächste Mahlzeit."}</p>}
    </div>
  );
}

function QuickWeight() {
  const [v, setV] = useState("");
  function save(e: React.FormEvent) {
    e.preventDefault();
    const kg = parseNum(v);
    if (!kg || kg < 30 || kg > 300) return toast("Bitte ein Gewicht in kg eingeben");
    upsert("weights", [{ owner: ownerId(), day: dayKey(), kg }]);
    toast("Gewicht gespeichert");
  }
  return (
    <form className="card row" onSubmit={save}>
      <span style={{ fontWeight: 800 }}>⚖️ Heute schon gewogen?</span>
      <span className="spacer" />
      <input type="text" inputMode="decimal" placeholder="kg" value={v} onChange={(e) => setV(e.target.value)} style={{ width: 110 }} aria-label="Gewicht in kg" />
      <button className="btn primary">Speichern</button>
    </form>
  );
}

/** Fotos, die gerade im Hintergrund geschätzt werden. */
function Jobs() {
  const jobs = useJobs();
  return (
    <section className="card grid" style={{ gap: 8 }}>
      {jobs.map((j) => (
        <div key={j.id} className="job">
          <img src={j.preview} alt="" />
          <div className="grid" style={{ gap: 2, minWidth: 0 }}>
            {j.status === "fehler" ? <>
              <b className="bad-text">Schätzung hat nicht geklappt</b>
              <span className="small muted">{j.error}</span>
              <div className="row"><button className="btn sm" onClick={() => retryJob(j.id)}>Nochmal</button><button className="btn sm ghost" onClick={() => dropJob(j.id)}>Verwerfen</button></div>
            </> : <>
              <b>{j.status === "läuft" ? "Wird geschätzt …" : "Wartet …"}</b>
              <span className="small muted">{formatDay(j.day)} · wird automatisch eingetragen. Bitte die App kurz offen lassen.</span>
            </>}
          </div>
        </div>
      ))}
    </section>
  );
}

/** Mit einem Tipp eintragen: Gewohntes (Favoriten, gestern) und grobe Schätzungen. */
function Quick({ day }: { day: string }) {
  const meals = useStore((s) => s.data.meals);
  const favorites = useStore((s) => s.data.favorites);
  const [open, setOpen] = useState(false);
  const slot = slotForHour(new Date().getHours());
  const yesterday = meals.filter((m) => m.day === addDays(day, -1));
  const seen = new Set<string>();
  const usual = [
    ...[...favorites].sort((a, b) => b.uses - a.uses).map((f) => ({ key: "f" + f.id, title: f.title, kcal: f.kcal, items: f.items, fav: f })),
    ...yesterday.map((m) => ({ key: "m" + m.id, title: m.title, kcal: m.kcal, items: m.items, fav: undefined })),
  ].filter((u) => { const k = u.title.trim().toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });

  function add(u: (typeof usual)[number]) {
    saveMeal({ day, slot, title: u.title, items: u.items, source: u.fav ? "favorit" : "hand" });
    if (u.fav) upsert("favorites", [{ ...u.fav, uses: u.fav.uses + 1 }]);
    toast(`${u.title} eingetragen`);
  }
  const shown = open ? usual.slice(0, 12) : usual.slice(0, 4);
  return (
    <section className="card grid" style={{ gap: 10 }}>
      <div className="row"><b>⚡ Schnell eintragen</b><span className="spacer" /><span className="small muted">ein Tipp genügt</span></div>
      {usual.length > 0 && <>
        <span className="small muted">Wie gewohnt</span>
        <div className="chips">
          {shown.map((u) => <button key={u.key} className="chipbtn" onClick={() => add(u)}>{u.title} <span className="muted">· {fmt(u.kcal)}</span></button>)}
          {usual.length > 4 && !open && <button className="chipbtn ghost" onClick={() => setOpen(true)}>Mehr …</button>}
        </div>
      </>}
      <span className="small muted">Grob geschätzt – wenn du nicht genau weißt, was drin war</span>
      <div className="chips">
        {ROUGH.map((r) => <button key={r.label} className="chipbtn" onClick={() => { addRough(day, r); toast(`${r.label} (~${r.kcal} kcal) eingetragen`); }}>{r.label} <span className="muted">· ~{r.kcal}</span></button>)}
      </div>
    </section>
  );
}

/** Tagesampel: den Tag mit einem Tipp bewerten. */
function Ampel({ day, rating, light }: { day: string; rating?: string; light?: boolean }) {
  return (
    <section className="card grid" style={{ gap: 8 }}>
      <b>{light ? "Wie läuft dein Tag?" : "Keine Zeit zum Eintragen? Dann bewerte den Tag kurz:"}</b>
      <div className="ampel">
        {RATINGS.map(([k, icon, label]) => (
          <button key={k} aria-pressed={rating === k} onClick={() => { rateDay(day, k); toast(`${label} – gespeichert`); }}>{icon}<span>{label}</span></button>
        ))}
      </div>
    </section>
  );
}
