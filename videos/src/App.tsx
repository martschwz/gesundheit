import { useEffect, useState } from "react";
import { useStore } from "./lib/store";
import { CONFIGURED } from "./config";
import { Login } from "./views/Login";
import { Inbox } from "./views/Inbox";
import { Watchlist } from "./views/Watchlist";
import { Watched } from "./views/Watched";
import { Channels } from "./views/Channels";
import { Toaster, toast } from "./components/ui";
import { addVideo } from "./lib/sync";
import { findVideoInText } from "./lib/youtube";

export type View = "neu" | "merken" | "gesehen" | "abos";
export type Go = (v: View) => void;

export default function App() {
  const authReady = useStore((s) => s.authReady);
  const session = useStore((s) => s.session);
  const loaded = useStore((s) => s.loaded);
  const loadError = useStore((s) => s.loadError);
  const missingTables = useStore((s) => s.missingTables);
  const pending = useStore((s) => s.pending);
  const online = useStore((s) => s.online);
  const videos = useStore((s) => s.data.yt_videos);
  const [view, setView] = useState<View>(() => (sharedVideo() ? "merken" : "neu"));

  // Aus der YouTube-App geteilt („Teilen“ → „Videos“): Video auf die Merkliste legen
  useEffect(() => {
    if (!loaded || missingTables) return;
    const shared = sharedVideo();
    if (!shared) return;
    history.replaceState(null, "", import.meta.env.BASE_URL);
    addVideo(shared.id, "merken", shared.short)
      .then(({ existed }) => toast(existed ? "War schon da, jetzt auf der Merkliste" : "Auf die Merkliste gelegt"))
      .catch((e) => toast((e as Error).message));
  }, [loaded, missingTables]);

  if (!CONFIGURED) return <main className="wrap"><div className="card narrow">Die Verbindung zur Datenbank fehlt (src/config.ts).</div></main>;
  if (!authReady) return null;
  if (!session) return <><Login /><Toaster /></>;
  if (!loaded) return <main className="wrap"><div className="card narrow">Wird geladen …</div></main>;

  const go: Go = (v) => { setView(v); window.scrollTo(0, 0); };
  const count = (st: string) => videos.filter((v) => v.status === st).length;
  const tabs: [View, string, number][] = [["neu", "Neu", count("neu")], ["merken", "Merkliste", count("merken")], ["gesehen", "Gesehen", 0], ["abos", "Abos", 0]];

  return (
    <>
      <header className="top">
        <div className="wrap">
          <div className="topbar">
            <div className="brand"><img src={import.meta.env.BASE_URL + "icon.svg"} alt="" /><h1>Videos</h1></div>
            <span className={`chip ${!online ? "warn" : pending ? "" : "ok"}`} title="Synchronisation">
              {!online ? "Offline" : pending ? "Wird gespeichert …" : "Gespeichert"}
            </span>
          </div>
          <nav className="tabs" aria-label="Bereiche">
            {tabs.map(([v, l, n]) => (
              <button key={v} aria-current={view === v ? "page" : undefined} onClick={() => go(v)}>
                {l}{n > 0 && <span className="count">{n > 999 ? "999+" : n}</span>}
              </button>
            ))}
          </nav>
        </div>
      </header>
      <main className="wrap">
        {loadError && <div className="notice err narrow" style={{ marginBottom: 12 }}>{loadError}</div>}
        {missingTables ? <Setup /> : (
          <>
            {view === "neu" && <Inbox go={go} />}
            {view === "merken" && <Watchlist />}
            {view === "gesehen" && <Watched />}
            {view === "abos" && <Channels />}
          </>
        )}
        <p className="small muted center" style={{ marginTop: 32 }}>Diese App gehört nicht zu YouTube. Videos öffnen sich in YouTube.</p>
      </main>
      <Toaster />
    </>
  );
}

function sharedVideo(): { id: string; short: boolean } | null {
  const p = new URLSearchParams(location.search);
  const parts = [p.get("url"), p.get("text"), p.get("title")];
  const id = findVideoInText(...parts);
  return id ? { id, short: parts.some((x) => x?.includes("/shorts/")) } : null;
}

function Setup() {
  return (
    <section className="card grid narrow">
      <h2>Noch ein Schritt: Datenbank einrichten</h2>
      <p style={{ margin: 0 }}>Die Tabellen für die Videos fehlen noch. In Supabase links <b>SQL Editor</b> → <b>New query</b>, den Inhalt der Datei <code>videos/supabase/migrations/0001_videos.sql</code> einfügen und auf <b>Run</b> klicken. Danach diese Seite neu laden.</p>
      <button className="btn primary" onClick={() => location.reload()}>Neu laden</button>
    </section>
  );
}
