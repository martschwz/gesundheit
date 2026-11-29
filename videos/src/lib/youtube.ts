// Reine Hilfsfunktionen rund um YouTube-Links und Listen (ohne Netzwerk, daher gut testbar).
import type { Channel, FeedVideo, Video } from "./types";

const VIDEO_ID = /^[\w-]{11}$/;
export const CHANNEL_ID = /^UC[\w-]{22}$/;

/** Holt die Video-ID aus einem Link (watch, youtu.be, shorts, live, embed) oder nimmt eine nackte ID. */
export function parseVideoId(input: string): string | null {
  const s = input.trim();
  if (VIDEO_ID.test(s)) return s;
  const m = s.match(/(?:youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|live\/|embed\/|v\/)|youtu\.be\/)([\w-]{11})/i);
  return m ? m[1] : null;
}

/** Aus dem Teilen-Text der YouTube-App („Schau dir das an: https://youtu.be/…“) den Link holen. */
export function findVideoInText(...parts: (string | null | undefined)[]): string | null {
  for (const p of parts) {
    if (!p) continue;
    for (const word of p.split(/\s+/)) {
      const id = parseVideoId(word);
      if (id && word.length > 11) return id;
    }
  }
  for (const p of parts) if (p && VIDEO_ID.test(p.trim())) return p.trim();
  return null;
}

export const watchUrl = (v: Pick<Video, "video_id" | "is_short">) =>
  v.is_short ? `https://www.youtube.com/shorts/${v.video_id}` : `https://www.youtube.com/watch?v=${v.video_id}`;
export const thumbUrl = (id: string) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
export const channelUrl = (id: string) => `https://www.youtube.com/channel/${id}`;

/** Ein einfacher CSV-Leser (Anführungszeichen, Kommas und Zeilenumbrüche in Feldern). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}

/** Abo-Liste aus Google Takeout (subscriptions.csv / Abos.csv): Kanal-ID, Kanal-URL, Kanaltitel. */
export function parseTakeout(text: string): { channel_id: string; title: string }[] {
  const seen = new Set<string>();
  const out: { channel_id: string; title: string }[] = [];
  for (const row of parseCsv(text.replace(/^﻿/, ""))) {
    const cells = row.map((c) => c.trim());
    const id = cells.find((c) => CHANNEL_ID.test(c)) ?? cells.map((c) => c.match(/channel\/(UC[\w-]{22})/)?.[1]).find(Boolean);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const title = cells.filter((c) => c && c !== id && !/^https?:\/\//.test(c)).pop() ?? "";
    out.push({ channel_id: id, title });
  }
  return out;
}

const DAY = 86400000;
/** Wie weit zurück neue Abo-Videos übernommen werden. */
export const MAX_AGE_DAYS = 30;
/** Bei einem frisch hinzugefügten Kanal: Videos der letzten Tage vor dem Hinzufügen. */
export const NEW_CHANNEL_DAYS = 7;

/** Welche Videos aus einem Kanal-Feed neu in den Eingang kommen. */
export function pickNew(feed: FeedVideo[], channel: Channel, known: Set<string>, now = new Date()): FeedVideo[] {
  const cutoff = Math.max(now.getTime() - MAX_AGE_DAYS * DAY, new Date(channel.added_at).getTime() - NEW_CHANNEL_DAYS * DAY);
  return feed.filter((v) => {
    if (known.has(v.video_id)) return false;
    const t = v.published_at ? new Date(v.published_at).getTime() : NaN;
    return Number.isFinite(t) && t >= cutoff;
  });
}

/** Ausgeblendete Videos irgendwann löschen, damit die Datenbank nicht endlos wächst.
 *  Sie sind dann älter als MAX_AGE_DAYS und kommen deshalb nicht wieder in den Eingang. */
export function isStale(v: Video, now = new Date()): boolean {
  if (v.status !== "weg") return false;
  const ref = Math.max(new Date(v.status_at).getTime(), v.published_at ? new Date(v.published_at).getTime() : 0);
  return now.getTime() - ref > (MAX_AGE_DAYS + 15) * DAY;
}

/** „vor 3 Std.“, „gestern“, „vor 5 Tagen“, „12.03.2026“ */
export function ago(iso: string | null, now = new Date()): string {
  if (!iso) return "";
  const t = new Date(iso);
  const diff = now.getTime() - t.getTime();
  const min = Math.round(diff / 60000);
  if (min < 1) return "gerade eben";
  if (min < 60) return `vor ${min} Min.`;
  const h = Math.round(min / 60);
  if (h < 24) return `vor ${h} Std.`;
  const d = Math.floor(diff / DAY);
  if (d <= 1) return "gestern";
  if (d < 7) return `vor ${d} Tagen`;
  if (d < 14) return "vor 1 Woche";
  if (d < 35) return `vor ${Math.floor(d / 7)} Wochen`;
  return t.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
}

/** Suche in Titel, Kanal und Notiz, Groß-/Kleinschreibung egal. */
export function matches(v: Video, q: string): boolean {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  return s.split(/\s+/).every((w) => `${v.title} ${v.channel_title} ${v.note}`.toLowerCase().includes(w));
}
