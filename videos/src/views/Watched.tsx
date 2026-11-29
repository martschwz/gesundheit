import { useState } from "react";
import { useStore } from "../lib/store";
import { deleteVideos, restore, setStatus } from "../lib/sync";
import { matches } from "../lib/youtube";
import { VideoCard } from "../components/VideoCard";
import { Search, toast, useMore } from "../components/ui";

const monthName = (iso: string) => new Date(iso).toLocaleDateString("de-DE", { month: "long", year: "numeric" });
const dayName = (iso: string) => new Date(iso).toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "numeric" });

/** Gesehene Videos, nach Monat gruppiert. */
export function Watched() {
  const videos = useStore((s) => s.data.yt_videos);
  const [q, setQ] = useState("");
  const { n, more } = useMore();
  const all = videos.filter((v) => v.status === "gesehen");
  const list = all.filter((v) => matches(v, q)).sort((a, b) => b.status_at.localeCompare(a.status_at));
  const shown = list.slice(0, n);

  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  const thisMonth = all.filter((v) => new Date(v.status_at) >= monthStart).length;

  return (
    <div className="grid narrow">
      <div className="row">
        <h2>Gesehen</h2>
        <span className="muted small">{all.length} insgesamt · {thisMonth} diesen Monat</span>
      </div>
      {all.length > 5 && <Search value={q} onChange={setQ} />}
      {list.length === 0 && <div className="card center muted">{all.length ? "Nichts gefunden." : "Hier landen Videos, die du als gesehen markierst."}</div>}
      {shown.map((v, i) => (
        <div key={v.video_id} className="grid" style={{ gap: 8 }}>
          {(i === 0 || monthName(shown[i - 1].status_at) !== monthName(v.status_at)) && <h3 className="month">{monthName(v.status_at)}</h3>}
          <VideoCard v={v} info={`gesehen ${dayName(v.status_at)}`} actions={[
            { label: "Nochmal merken", onClick: () => { setStatus([v], "merken"); toast("Wieder auf der Merkliste", () => restore([v])); } },
            { label: "Löschen", kind: "ghost", onClick: () => { deleteVideos([v]); toast("Gelöscht", () => restore([v])); } },
          ]} />
        </div>
      ))}
      {list.length > n && <button className="btn" onClick={more}>Mehr zeigen ({list.length - n})</button>}
    </div>
  );
}
