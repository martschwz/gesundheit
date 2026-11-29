import { useState } from "react";
import { useStore } from "../lib/store";
import { isRefreshing, lastRefresh, refresh, restore, setStatus } from "../lib/sync";
import { countByCategory, inCategory, useCategories, useChannelMap, useLocal } from "../lib/selectors";
import { ago } from "../lib/youtube";
import { VideoCard } from "../components/VideoCard";
import { CategoryChips, Confirm, toast, useMore } from "../components/ui";
import type { Video } from "../lib/types";
import type { Go } from "../App";

/** Neue Videos aus den Abos: einsortieren in Merkliste, Gesehen oder Ausblenden. */
export function Inbox({ go }: { go: Go }) {
  const videos = useStore((s) => s.data.yt_videos);
  const channelCount = useStore((s) => s.data.yt_channels.length);
  const map = useChannelMap();
  const categories = useCategories();
  const [cat, setCat] = useLocal("inboxCat", "");
  const [shorts, setShorts] = useLocal("shorts", true);
  const [busy, setBusy] = useState(isRefreshing());
  const { n, more } = useMore();

  const all = videos.filter((v) => v.status === "neu" && (shorts || !v.is_short));
  const list = all.filter((v) => inCategory(v, map, cat)).sort((a, b) => (b.published_at ?? "").localeCompare(a.published_at ?? ""));
  const hiddenShorts = shorts ? 0 : videos.filter((v) => v.status === "neu" && v.is_short).length;

  async function update() {
    setBusy(true);
    try {
      const r = await refresh();
      toast(r.added ? `${r.added} neue${r.added === 1 ? "s" : ""} Video${r.added === 1 ? "" : "s"}` : "Nichts Neues");
      if (r.failed.length) toast(`Nicht erreichbar: ${r.failed.slice(0, 3).join(", ")}${r.failed.length > 3 ? ` und ${r.failed.length - 3} weitere` : ""}`);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function act(v: Video, status: Video["status"], text: string) {
    setStatus([v], status);
    toast(text, () => restore([v]));
  }

  if (!channelCount) {
    return (
      <section className="card grid narrow">
        <h2>Willkommen!</h2>
        <p className="muted" style={{ margin: 0 }}>Hier erscheinen die neuen Videos deiner Abos. Füge zuerst Kanäle hinzu, einzeln per Link oder alle auf einmal aus deiner YouTube-Abo-Liste.</p>
        <div className="row">
          <button className="btn primary" onClick={() => go("abos")}>Kanäle hinzufügen</button>
          <button className="btn" onClick={() => go("merken")}>Einzelnes Video merken</button>
        </div>
      </section>
    );
  }

  return (
    <div className="grid narrow">
      <div className="row">
        <h2>Neu</h2>
        <span className="muted small">{lastRefresh() ? `nachgesehen ${ago(new Date(lastRefresh()).toISOString())}` : ""}</span>
        <span className="spacer" />
        <button className="btn sm" onClick={update} disabled={busy}>{busy ? "Sucht …" : "↻ Aktualisieren"}</button>
      </div>
      <CategoryChips value={cat} onChange={setCat} categories={categories} counts={countByCategory(all, map)} />
      {list.length === 0 ? (
        <div className="card center grid">
          <div style={{ fontSize: "2rem" }}>🎉</div>
          <b>Alles einsortiert.</b>
          <span className="muted small">{busy ? "Suche nach neuen Videos …" : "Neue Videos deiner Abos erscheinen hier automatisch."}</span>
        </div>
      ) : (
        <>
          {list.slice(0, n).map((v) => (
            <VideoCard key={v.video_id} v={v} actions={[
              { label: "+ Merken", kind: "primary", onClick: () => act(v, "merken", "Auf der Merkliste") },
              { label: "✓ Gesehen", onClick: () => act(v, "gesehen", "Als gesehen markiert") },
              { label: "✕", kind: "ghost", title: "Ausblenden", onClick: () => act(v, "weg", "Ausgeblendet") },
            ]} />
          ))}
          {list.length > n && <button className="btn" onClick={more}>Mehr zeigen ({list.length - n})</button>}
          <div className="row center" style={{ justifyContent: "center" }}>
            <Confirm label={`Alle ${list.length} ausblenden`} confirmLabel="Ja, ausblenden" onConfirm={() => {
              setStatus(list, "weg");
              toast(`${list.length} Videos ausgeblendet`, () => restore(list));
            }} />
          </div>
        </>
      )}
      <label className="check small muted" style={{ justifySelf: "center" }}>
        <input type="checkbox" checked={shorts} onChange={(e) => setShorts(e.target.checked)} /> Shorts anzeigen{hiddenShorts ? ` (${hiddenShorts} versteckt)` : ""}
      </label>
    </div>
  );
}
