import { useRef, useState } from "react";
import { useStore } from "../lib/store";
import { supabase } from "../lib/supabase";
import { addChannels, importChannels, refresh, removeChannel, updateChannel } from "../lib/sync";
import { useCategories } from "../lib/selectors";
import { channelUrl, parseTakeout } from "../lib/youtube";
import { Confirm, Search, toast, useMore } from "../components/ui";
import type { Channel } from "../lib/types";

/** Abos verwalten: hinzufügen, importieren, Kategorien, entfernen. Dazu Konto. */
export function Channels() {
  const channels = useStore((s) => s.data.yt_channels);
  const videos = useStore((s) => s.data.yt_videos);
  const email = useStore((s) => s.session?.user.email);
  const categories = useCategories();
  const [q, setQ] = useState("");
  const { n, more } = useMore(60);

  const newCount = new Map<string, number>();
  for (const v of videos) if (v.status === "neu" && v.channel_id) newCount.set(v.channel_id, (newCount.get(v.channel_id) ?? 0) + 1);

  const list = channels
    .filter((c) => !q.trim() || `${c.title} ${c.category}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (a.category || "~").localeCompare(b.category || "~", "de") || a.title.localeCompare(b.title, "de"));

  return (
    <div className="grid narrow">
      <AddChannels categories={categories} />
      <div className="row">
        <h2>Abos</h2>
        <span className="muted small">{channels.length} Kanäle</span>
      </div>
      {channels.length > 8 && <Search value={q} onChange={setQ} placeholder="Kanal suchen …" />}
      <datalist id="cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
      {list.length > 0 && (
        <div className="card chlist">
          {list.slice(0, n).map((c) => <ChannelRow key={c.channel_id} c={c} fresh={newCount.get(c.channel_id) ?? 0} />)}
          {list.length > n && <button className="btn" onClick={more}>Mehr zeigen ({list.length - n})</button>}
        </div>
      )}
      {channels.length > 0 && <p className="small muted center" style={{ margin: 0 }}>Tipp: Gib Kanälen eine Kategorie (z. B. „Kochen“), dann kannst du „Neu“ und die Merkliste danach filtern.</p>}

      <section className="card grid">
        <h3>Konto</h3>
        <div className="row small"><span className="muted">Angemeldet als</span> <b>{email}</b><span className="spacer" /><button className="btn sm" onClick={() => supabase.auth.signOut()}>Abmelden</button></div>
        <p className="small muted" style={{ margin: 0 }}>Die App liest nur öffentliche Infos von YouTube (neue Videos, Titel). Dein YouTube-Konto wird nicht verbunden, und bei YouTube ändert sich nichts.</p>
      </section>
    </div>
  );
}

function ChannelRow({ c, fresh }: { c: Channel; fresh: number }) {
  const [cat, setCat] = useState(c.category);
  const save = () => cat.trim() !== c.category && updateChannel(c, { category: cat.trim() });
  return (
    <div className="chrow">
      <a href={channelUrl(c.channel_id)} target="_blank" rel="noreferrer" className="chname">
        {c.thumb ? <img src={c.thumb} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span className="chav">{(c.title || "?").slice(0, 1).toUpperCase()}</span>}
        <span><b>{c.title || c.channel_id}</b>{fresh > 0 && <span className="small muted"> · {fresh} neu</span>}</span>
      </a>
      <input type="text" list="cats" placeholder="Kategorie" value={cat} onChange={(e) => setCat(e.target.value)} onBlur={save}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} aria-label={`Kategorie für ${c.title}`} />
      <Confirm label="✕" confirmLabel="Entfernen" onConfirm={() => { removeChannel(c); toast(`„${c.title}“ entfernt`); }} />
    </div>
  );
}

function AddChannels({ categories }: { categories: string[] }) {
  const [text, setText] = useState("");
  const [category, setCategory] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null);
  const file = useRef<HTMLInputElement>(null);

  async function afterAdd(count: number) {
    if (!count) return;
    try { await refresh(); } catch { /* wird beim nächsten Öffnen nachgeholt */ }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const inputs = text.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
    if (!inputs.length) return;
    setBusy(true); setMsg(null);
    try {
      const { added, notFound } = await addChannels(inputs, category.trim());
      setText("");
      setMsg({
        err: notFound.length > 0 && !added.length,
        text: [added.length ? `${added.length} Kanal${added.length === 1 ? "" : "e"} hinzugefügt: ${added.map((c) => c.title).slice(0, 5).join(", ")}${added.length > 5 ? " …" : ""}.` : "",
          notFound.length ? `Nicht gefunden: ${notFound.join(", ")}. Am besten den Link von der Kanalseite kopieren.` : ""].filter(Boolean).join(" "),
      });
      await afterAdd(added.length);
    } catch (err) {
      setMsg({ err: true, text: (err as Error).message });
    } finally { setBusy(false); }
  }

  async function onFile(f: File | undefined) {
    if (!f) return;
    const list = parseTakeout(await f.text());
    if (file.current) file.current.value = "";
    if (!list.length) return setMsg({ err: true, text: "In der Datei wurden keine Kanäle gefunden. Es muss die Datei „subscriptions.csv“ (oder „Abos.csv“) aus Google Takeout sein." });
    const n = importChannels(list, category.trim());
    setMsg({ text: n ? `${n} Kanäle übernommen${list.length > n ? ` (${list.length - n} waren schon da)` : ""}. Neue Videos werden gesucht …` : "Alle Kanäle aus der Datei sind schon da." });
    setBusy(true);
    try { await afterAdd(n); setMsg({ text: `${n} Kanäle übernommen. Die neuen Videos stehen unter „Neu“.` }); }
    catch (err) { setMsg({ err: true, text: (err as Error).message }); }
    finally { setBusy(false); }
  }

  return (
    <section className="card grid">
      <h3>Kanal hinzufügen</h3>
      <form className="grid" onSubmit={submit} style={{ gap: 10 }}>
        <textarea rows={3} style={{ minHeight: 0 }} placeholder={"Link zum Kanal oder @Name, z. B. @kurzgesagt\nMehrere: eine Zeile pro Kanal"} value={text} onChange={(e) => setText(e.target.value)} aria-label="Kanäle" />
        <div className="row">
          <input type="text" list="cats" placeholder="Kategorie (optional)" value={category} onChange={(e) => setCategory(e.target.value)} style={{ flex: 1, minWidth: 140 }} aria-label="Kategorie für neue Kanäle" />
          <button className="btn primary" disabled={busy || !text.trim()}>{busy ? "Moment …" : "Hinzufügen"}</button>
        </div>
      </form>
      {msg && <div className={`notice ${msg.err ? "err" : "ok"}`} role="status">{msg.text}</div>}
      <details>
        <summary className="lbl">Alle Abos auf einmal übernehmen</summary>
        <ol className="small steps">
          <li>Im Browser <a href="https://takeout.google.com" target="_blank" rel="noreferrer">takeout.google.com</a> öffnen (mit deinem YouTube-Konto).</li>
          <li>„Auswahl aufheben“, dann nur <b>YouTube und YouTube Music</b> ankreuzen.</li>
          <li>Bei „Alle YouTube-Daten enthalten“ nur <b>Abos</b> (subscriptions) auswählen → Export erstellen.</li>
          <li>Die E-Mail von Google abwarten (meist wenige Minuten), ZIP herunterladen und öffnen.</li>
          <li>Unter <i>YouTube und YouTube Music → Abos</i> liegt die Datei <b>subscriptions.csv</b> (oder Abos.csv). Diese hier auswählen:</li>
        </ol>
        <label className="btn">
          Datei auswählen
          <input ref={file} type="file" accept=".csv,text/csv,text/plain" className="sr" onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
      </details>
    </section>
  );
}
