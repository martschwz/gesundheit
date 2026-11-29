import { useState } from "react";
import { useStore } from "../lib/store";
import { addVideo, restore, setStatus } from "../lib/sync";
import { countByCategory, inCategory, useCategories, useChannelMap, useLocal } from "../lib/selectors";
import { ago, matches, parseVideoId } from "../lib/youtube";
import { VideoCard } from "../components/VideoCard";
import { CategoryChips, Search, Seg, toast, useMore } from "../components/ui";
import type { Video } from "../lib/types";

/** Merkliste: was ich noch sehen will. */
export function Watchlist() {
  const videos = useStore((s) => s.data.yt_videos);
  const map = useChannelMap();
  const categories = useCategories();
  const [cat, setCat] = useLocal("listCat", "");
  const [sort, setSort] = useLocal<"neu" | "alt" | "kanal">("listSort", "neu");
  const [q, setQ] = useState("");
  const { n, more } = useMore();

  const all = videos.filter((v) => v.status === "merken");
  const list = all
    .filter((v) => inCategory(v, map, cat) && matches(v, q))
    .sort((a, b) =>
      sort === "kanal" ? a.channel_title.localeCompare(b.channel_title, "de") || b.status_at.localeCompare(a.status_at)
      : sort === "alt" ? a.status_at.localeCompare(b.status_at)
      : b.status_at.localeCompare(a.status_at));

  function act(v: Video, status: Video["status"], text: string) {
    setStatus([v], status);
    toast(text, () => restore([v]));
  }

  return (
    <div className="grid narrow">
      <AddLink />
      <div className="row">
        <h2>Merkliste</h2>
        <span className="muted small">{all.length} Video{all.length === 1 ? "" : "s"}</span>
      </div>
      {all.length > 0 && (
        <>
          <CategoryChips value={cat} onChange={setCat} categories={categories} counts={countByCategory(all, map)} />
          <div className="row">
            {all.length > 5 && <Search value={q} onChange={setQ} />}
            <Seg label="Sortierung" value={sort} onChange={setSort} options={[["neu", "Zuletzt gemerkt"], ["alt", "Zuerst gemerkt"], ["kanal", "Kanal"]]} />
          </div>
        </>
      )}
      {list.length === 0 ? (
        <div className="card center muted">
          {all.length ? "Nichts gefunden." : "Noch leer. Merke dir Videos unter „Neu“, füge oben einen Link ein oder teile ein Video aus der YouTube-App mit „Videos“."}
        </div>
      ) : (
        list.slice(0, n).map((v) => (
          <VideoCard key={v.video_id} v={v} info={`gemerkt ${ago(v.status_at)}`} actions={[
            { label: "✓ Gesehen", kind: "good", onClick: () => act(v, "gesehen", "Als gesehen markiert") },
            { label: "✕", kind: "ghost", title: "Von der Merkliste nehmen", onClick: () => act(v, "weg", "Von der Merkliste genommen") },
          ]} />
        ))
      )}
      {list.length > n && <button className="btn" onClick={more}>Mehr zeigen ({list.length - n})</button>}
    </div>
  );
}

/** Link einfügen → Video auf die Merkliste. */
function AddLink() {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const id = parseVideoId(text);
    if (!id) return toast("Das sieht nicht nach einem YouTube-Video-Link aus.");
    setBusy(true);
    try {
      const { existed } = await addVideo(id, "merken", /\/shorts\//.test(text));
      toast(existed ? "War schon da, jetzt auf der Merkliste" : "Auf die Merkliste gelegt");
      setText("");
    } catch (err) {
      toast((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function paste() {
    try {
      const t = await navigator.clipboard.readText();
      if (t) setText(t.trim());
    } catch { /* Zugriff nicht erlaubt – dann eben von Hand einfügen */ }
  }
  return (
    <form className="card addlink" onSubmit={submit}>
      <input type="text" inputMode="url" placeholder="YouTube-Link einfügen" value={text} onChange={(e) => setText(e.target.value)} aria-label="YouTube-Link" />
      {!text && "clipboard" in navigator && "readText" in navigator.clipboard && <button type="button" className="btn sm" onClick={paste}>Einfügen</button>}
      <button className="btn sm primary" disabled={busy || !text.trim()}>{busy ? "…" : "Merken"}</button>
    </form>
  );
}
