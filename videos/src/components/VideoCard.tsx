import { useState } from "react";
import type { Video } from "../lib/types";
import { ago, thumbUrl, watchUrl } from "../lib/youtube";
import { setNote } from "../lib/sync";

export type Action = { label: string; onClick: () => void; kind?: "primary" | "good" | "ghost"; title?: string };

/** Ein Video mit Vorschaubild. Antippen öffnet YouTube (auf dem Handy die YouTube-App). */
export function VideoCard({ v, actions, info, onOpen }: { v: Video; actions: Action[]; info?: string; onOpen?: () => void }) {
  const [editing, setEditing] = useState(false);
  const [note, setNoteText] = useState(v.note);
  const url = watchUrl(v);
  return (
    <article className="vcard">
      <a className="thumb" href={url} target="_blank" rel="noreferrer" onClick={onOpen} aria-label={`${v.title} auf YouTube öffnen`}>
        <img src={thumbUrl(v.video_id)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => (e.currentTarget.style.visibility = "hidden")} />
        {v.is_short && <span className="badge">Short</span>}
      </a>
      <div className="vbody">
        <a className="vtitle" href={url} target="_blank" rel="noreferrer" onClick={onOpen}>{v.title || "Ohne Titel"}</a>
        <div className="vmeta">{[v.channel_title, ago(v.published_at), info].filter(Boolean).join(" · ")}</div>
        {v.note && !editing && <button className="vnote" onClick={() => setEditing(true)}>{v.note}</button>}
        {editing && (
          <form className="row" onSubmit={(e) => { e.preventDefault(); setNote(v, note.trim()); setEditing(false); }}>
            <input type="text" value={note} onChange={(e) => setNoteText(e.target.value)} placeholder="Notiz, z. B. „ab Minute 12“" autoFocus style={{ flex: 1 }} />
            <button className="btn sm primary">OK</button>
          </form>
        )}
      </div>
      <div className="vactions">
          {actions.map((a) => (
            <button key={a.label} className={`btn sm ${a.kind ?? ""}`} onClick={a.onClick} title={a.title}>{a.label}</button>
          ))}
          {!editing && !v.note && v.status !== "neu" && <button className="btn sm ghost" onClick={() => setEditing(true)}>Notiz</button>}
      </div>
    </article>
  );
}
