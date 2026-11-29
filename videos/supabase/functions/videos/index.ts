// Supabase Edge Function "videos": holt Informationen von YouTube, ohne Google-Login und ohne API-Schlüssel.
// Der Browser darf YouTube-Seiten nicht direkt abfragen, deshalb geht das über diese Funktion.
//   action "feeds":   neueste Videos (je ca. 15) von bis zu 50 Kanälen über die öffentlichen RSS-Feeds
//   action "resolve": Kanal-Link, @Name oder Kanal-ID → Kanal-ID, Name, Bild
//   action "video":   Video-ID → Titel, Kanal, Datum
// Nur für angemeldete Nutzer.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

// Browser-ähnliche Anfrage; die Cookies überspringen die Einwilligungsseite für Server in der EU.
const YT_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
  "Accept-Language": "de-DE,de;q=0.9,en;q=0.8",
  Cookie: "SOCS=CAI; CONSENT=YES+1",
};
const CHANNEL_ID = /^UC[\w-]{22}$/;
const VIDEO_ID = /^[\w-]{11}$/;

function decode(s: string) {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
    .trim();
}
const pick = (s: string, re: RegExp) => s.match(re)?.[1];

async function get(url: string, ms = 10000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { headers: YT_HEADERS, signal: ctrl.signal, redirect: "follow" });
  } finally {
    clearTimeout(timer);
  }
}

type FeedVideo = { video_id: string; title: string; published_at: string | null; is_short: boolean };
type Feed = { channel_id: string; title?: string; videos: FeedVideo[]; error?: string };

async function feed(channelId: string): Promise<Feed> {
  try {
    const r = await get(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`);
    if (!r.ok) return { channel_id: channelId, videos: [], error: r.status === 404 ? "not_found" : `http_${r.status}` };
    const xml = await r.text();
    const head = xml.split("<entry>")[0];
    const videos: FeedVideo[] = [];
    for (const e of xml.split("<entry>").slice(1)) {
      const id = pick(e, /<yt:videoId>([^<]+)<\/yt:videoId>/);
      if (!id) continue;
      const link = pick(e, /<link rel="alternate" href="([^"]+)"/) ?? "";
      videos.push({
        video_id: id,
        title: decode(pick(e, /<title>([\s\S]*?)<\/title>/) ?? ""),
        published_at: pick(e, /<published>([^<]+)<\/published>/) ?? null,
        is_short: link.includes("/shorts/"),
      });
    }
    return { channel_id: channelId, title: decode(pick(head, /<title>([\s\S]*?)<\/title>/) ?? ""), videos };
  } catch (e) {
    return { channel_id: channelId, videos: [], error: (e as Error).name === "AbortError" ? "timeout" : "network" };
  }
}

/** Mehrere Aufgaben gleichzeitig, aber höchstens `n` auf einmal. */
async function pool<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) {
      const k = i++;
      out[k] = await fn(items[k]);
    }
  }));
  return out;
}

function pageUrl(input: string): string | null {
  const s = input.trim();
  if (/^https?:\/\//i.test(s)) {
    try {
      const u = new URL(s);
      if (!/(^|\.)youtube\.com$|(^|\.)youtu\.be$/i.test(u.hostname)) return null;
      if (/youtu\.be$/i.test(u.hostname)) return `https://www.youtube.com/watch?v=${u.pathname.slice(1)}`;
      return `https://www.youtube.com${u.pathname}${u.search}`;
    } catch {
      return null;
    }
  }
  if (/^(www\.|m\.)?youtube\.com\//i.test(s)) return pageUrl("https://" + s);
  const handle = s.replace(/^@/, "");
  if (/^[\w.\-·]{2,100}$/u.test(handle)) return `https://www.youtube.com/@${encodeURIComponent(handle)}`;
  return null;
}

async function channelPage(channelId: string) {
  try {
    const r = await get(`https://www.youtube.com/channel/${channelId}`);
    if (!r.ok) return {};
    const html = await r.text();
    return {
      title: decode(pick(html, /<meta property="og:title" content="([^"]*)"/) ?? ""),
      thumb: pick(html, /<meta property="og:image" content="([^"]*)"/) ?? null,
    };
  } catch {
    return {};
  }
}

async function resolve(input: string) {
  const s = input.trim();
  let channelId = s.match(/(UC[\w-]{22})/)?.[1] ?? null;
  if (!channelId) {
    const url = pageUrl(s);
    if (!url) return { input, error: "bad_input" };
    try {
      const r = await get(url);
      if (r.status === 404) return { input, error: "not_found" };
      if (!r.ok) return { input, error: `http_${r.status}` };
      const html = await r.text();
      channelId =
        pick(html, /<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})"/) ??
        pick(html, /<meta itemprop="identifier" content="(UC[\w-]{22})"/) ??
        pick(html, /"externalId":"(UC[\w-]{22})"/) ??
        pick(html, /"channelId":"(UC[\w-]{22})"/) ??
        null;
    } catch {
      return { input, error: "network" };
    }
  }
  if (!channelId || !CHANNEL_ID.test(channelId)) return { input, error: "not_found" };
  const [page, f] = await Promise.all([channelPage(channelId), feed(channelId)]);
  const title = page.title || f.title || "";
  if (!title && f.error) return { input, error: "not_found" };
  return { input, channel_id: channelId, title, thumb: page.thumb ?? null };
}

async function video(id: string) {
  if (!VIDEO_ID.test(id)) return { error: "bad_input" };
  const watch = `https://www.youtube.com/watch?v=${id}`;
  const [oembed, page] = await Promise.all([
    get(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(watch)}`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    get(watch).then((r) => (r.ok ? r.text() : "")).catch(() => ""),
  ]);
  if (!oembed && !page) return { error: "not_found" };
  const title = oembed?.title ?? decode(pick(page, /<meta property="og:title" content="([^"]*)"/) ?? "");
  if (!title) return { error: "not_found" };
  return {
    video_id: id,
    title,
    channel_title: oembed?.author_name ?? "",
    channel_id: pick(page, /"channelId":"(UC[\w-]{22})"/) ?? null,
    published_at: pick(page, /<meta itemprop="(?:datePublished|uploadDate)" content="([^"]+)"/) ?? null,
    is_short: false,
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: user } = await sb.auth.getUser();
  if (!user?.user) return json({ error: "not_signed_in" }, 401);

  let body: { action?: string; channels?: string[]; inputs?: string[]; id?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "bad_request" }, 400);
  }

  if (body.action === "feeds") {
    const ids = [...new Set((body.channels ?? []).filter((c) => CHANNEL_ID.test(c)))].slice(0, 50);
    return json({ feeds: await pool(ids, 10, feed) });
  }
  if (body.action === "resolve") {
    const inputs = (body.inputs ?? []).map(String).filter((s) => s.trim()).slice(0, 30);
    return json({ channels: await pool(inputs, 5, resolve) });
  }
  if (body.action === "video") return json(await video(String(body.id ?? "")));
  return json({ error: "bad_request" }, 400);
});
