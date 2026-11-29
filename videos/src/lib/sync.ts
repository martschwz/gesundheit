// Abgleich mit YouTube über die Edge Function "videos" und alle Änderungen an Videos/Kanälen.
import { supabase } from "./supabase";
import { functionError } from "./fnError";
import { getState, ownerId, readLS, remove, upsert, writeLS } from "./store";
import { isStale, pickNew } from "./youtube";
import type { Channel, FeedVideo, Status, Video } from "./types";

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("videos", { body });
  if (error) throw await functionError(error);
  return data as T;
}

const nowIso = () => new Date().toISOString();

/* ---------- Status ändern ---------- */
export function setStatus(videos: Video[], status: Status) {
  const at = nowIso();
  upsert("yt_videos", videos.map((v) => ({ ...v, status, status_at: at })));
}
/** Für „Rückgängig“: alten Stand wiederherstellen. */
export function restore(videos: Video[]) {
  upsert("yt_videos", videos);
}
export function setNote(v: Video, note: string) {
  upsert("yt_videos", [{ ...v, note }]);
}
export function deleteVideos(videos: Video[]) {
  remove("yt_videos", videos);
}

/* ---------- Neue Videos aus den Abos ---------- */
const LAST_KEY = () => `videos:lastRefresh:${ownerId()}`;
export const lastRefresh = () => readLS<number>(LAST_KEY(), 0);
let running: Promise<RefreshResult> | null = null;
export type RefreshResult = { added: number; failed: string[] };

export function refresh(): Promise<RefreshResult> {
  running ??= doRefresh().finally(() => (running = null));
  return running;
}
export const isRefreshing = () => running !== null;

/** Beim Öffnen der App: höchstens alle 30 Minuten automatisch nachsehen. */
export function refreshIfDue() {
  const s = getState();
  if (!s.session || !s.online || s.missingTables || !s.data.yt_channels.length) return;
  if (Date.now() - lastRefresh() < 30 * 60000) return;
  refresh().catch((e) => console.warn(e));
}

async function doRefresh(): Promise<RefreshResult> {
  const channels = getState().data.yt_channels;
  const failed: string[] = [];
  let added = 0;
  for (let i = 0; i < channels.length; i += 40) {
    const batch = channels.slice(i, i + 40);
    const { feeds } = await call<{ feeds: { channel_id: string; title?: string; videos: FeedVideo[]; error?: string }[] }>({
      action: "feeds",
      channels: batch.map((c) => c.channel_id),
    });
    const s = getState();
    const known = new Set(s.data.yt_videos.map((v) => v.video_id));
    const byId = new Map(s.data.yt_channels.map((c) => [c.channel_id, c]));
    const rows: Video[] = [];
    const chRows: Channel[] = [];
    const at = nowIso();
    for (const f of feeds) {
      const ch = byId.get(f.channel_id);
      if (!ch) continue;
      if (f.error) { failed.push(ch.title || ch.channel_id); continue; }
      for (const v of pickNew(f.videos, ch, known)) {
        known.add(v.video_id);
        rows.push({
          owner: ownerId(), video_id: v.video_id, title: v.title, channel_id: ch.channel_id, channel_title: ch.title || f.title || "",
          published_at: v.published_at, is_short: v.is_short, status: "neu", source: "abo", note: "", added_at: at, status_at: at,
        });
      }
      chRows.push({ ...ch, title: ch.title || f.title || "", checked_at: at });
    }
    upsert("yt_videos", rows);
    upsert("yt_channels", chRows);
    added += rows.length;
  }
  writeLS(LAST_KEY(), Date.now());
  // Aufräumen: lange ausgeblendete Videos löschen
  remove("yt_videos", getState().data.yt_videos.filter((v) => isStale(v)));
  return { added, failed };
}

/* ---------- Kanäle ---------- */
export type ResolveResult = { input: string; channel_id?: string; title?: string; thumb?: string | null; error?: string };

/** Kanäle aus Links, @Namen oder Kanal-IDs hinzufügen. Gibt zurück, was nicht gefunden wurde. */
export async function addChannels(inputs: string[], category = ""): Promise<{ added: Channel[]; notFound: string[] }> {
  const added: Channel[] = [];
  const notFound: string[] = [];
  for (let i = 0; i < inputs.length; i += 30) {
    const { channels } = await call<{ channels: ResolveResult[] }>({ action: "resolve", inputs: inputs.slice(i, i + 30) });
    for (const r of channels) {
      if (!r.channel_id) { notFound.push(r.input); continue; }
      added.push(makeChannel(r.channel_id, r.title ?? "", r.thumb ?? null, category));
    }
  }
  saveChannels(added);
  return { added, notFound };
}

/** Abo-Liste aus Google Takeout: Kanal-IDs und Namen sind schon bekannt, nur speichern. */
export function importChannels(list: { channel_id: string; title: string }[], category = ""): number {
  const have = new Set(getState().data.yt_channels.map((c) => c.channel_id));
  const fresh = list.filter((c) => !have.has(c.channel_id)).map((c) => makeChannel(c.channel_id, c.title, null, category));
  saveChannels(fresh);
  return fresh.length;
}

function makeChannel(channel_id: string, title: string, thumb: string | null, category: string): Channel {
  return { owner: ownerId(), channel_id, title, thumb, category, added_at: nowIso(), checked_at: null };
}

function saveChannels(list: Channel[]) {
  const existing = new Map(getState().data.yt_channels.map((c) => [c.channel_id, c]));
  // Schon vorhandene Kanäle behalten ihre Kategorie und ihr Datum, bekommen aber Name/Bild aufgefrischt
  upsert("yt_channels", list.map((c) => {
    const old = existing.get(c.channel_id);
    return old ? { ...old, title: c.title || old.title, thumb: c.thumb ?? old.thumb } : c;
  }));
}

export function updateChannel(c: Channel, patch: Partial<Channel>) {
  upsert("yt_channels", [{ ...c, ...patch }]);
}

/** Kanal entfernen. Neue, noch nicht einsortierte Videos des Kanals verschwinden mit; Merkliste und Gesehen bleiben. */
export function removeChannel(c: Channel) {
  remove("yt_videos", getState().data.yt_videos.filter((v) => v.channel_id === c.channel_id && (v.status === "neu" || v.status === "weg")));
  remove("yt_channels", [c]);
}

/* ---------- Einzelne Videos per Link ---------- */
export async function addVideo(id: string, status: Status = "merken", isShort = false): Promise<{ video: Video; existed: boolean }> {
  const old = getState().data.yt_videos.find((v) => v.video_id === id);
  if (old) {
    const video = { ...old, status, status_at: nowIso() };
    upsert("yt_videos", [video]);
    return { video, existed: true };
  }
  const info = await call<{ error?: string; title?: string; channel_title?: string; channel_id?: string | null; published_at?: string | null }>({ action: "video", id });
  if (info.error) throw new Error(info.error === "not_found" ? "Dieses Video wurde nicht gefunden. Ist es privat oder gelöscht?" : "Das Video konnte nicht geladen werden.");
  const at = nowIso();
  const video: Video = {
    owner: ownerId(), video_id: id, title: info.title ?? "", channel_id: info.channel_id ?? null, channel_title: info.channel_title ?? "",
    published_at: info.published_at ?? null, is_short: isShort, status, source: "link", note: "", added_at: at, status_at: at,
  };
  upsert("yt_videos", [video]);
  return { video, existed: false };
}
