import { describe, expect, it } from "vitest";
import { ago, findVideoInText, isStale, matches, parseTakeout, parseVideoId, pickNew } from "../youtube";
import type { Channel, Video } from "../types";

describe("parseVideoId", () => {
  it("erkennt alle üblichen Link-Formen", () => {
    expect(parseVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(parseVideoId("https://m.youtube.com/watch?feature=share&v=dQw4w9WgXcQ&t=10")).toBe("dQw4w9WgXcQ");
    expect(parseVideoId("https://youtu.be/dQw4w9WgXcQ?si=abc")).toBe("dQw4w9WgXcQ");
    expect(parseVideoId("https://youtube.com/shorts/abcdefghijk")).toBe("abcdefghijk");
    expect(parseVideoId("https://www.youtube.com/live/abcdefghijk?si=x")).toBe("abcdefghijk");
    expect(parseVideoId("dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(parseVideoId("https://www.youtube.com/@kanal")).toBeNull();
    expect(parseVideoId("hallo")).toBeNull();
  });
  it("findet den Link im Teilen-Text", () => {
    expect(findVideoInText(null, "Schau mal: https://youtu.be/dQw4w9WgXcQ?si=x", undefined)).toBe("dQw4w9WgXcQ");
    expect(findVideoInText("Titel", "", "https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(findVideoInText("nichts hier")).toBeNull();
  });
});

describe("parseTakeout", () => {
  it("liest die Abo-Liste aus Google Takeout", () => {
    const csv = "﻿Kanal-ID,Kanal-URL,Kanaltitel\r\nUCsXVk37bltHxD1rDPwtNM8Q,http://www.youtube.com/channel/UCsXVk37bltHxD1rDPwtNM8Q,Kurzgesagt\r\n" +
      'UCaaaaaaaaaaaaaaaaaaaaaa,http://www.youtube.com/channel/UCaaaaaaaaaaaaaaaaaaaaaa,"Kochen, einfach"\r\n\r\n' +
      "UCsXVk37bltHxD1rDPwtNM8Q,http://www.youtube.com/channel/UCsXVk37bltHxD1rDPwtNM8Q,Doppelt\r\n";
    expect(parseTakeout(csv)).toEqual([
      { channel_id: "UCsXVk37bltHxD1rDPwtNM8Q", title: "Kurzgesagt" },
      { channel_id: "UCaaaaaaaaaaaaaaaaaaaaaa", title: "Kochen, einfach" },
    ]);
  });
});

const now = new Date("2026-11-29T12:00:00Z");
const ch = (added: string): Channel => ({ owner: "o", channel_id: "UCsXVk37bltHxD1rDPwtNM8Q", title: "K", thumb: null, category: "", added_at: added, checked_at: null });
const fv = (id: string, published: string) => ({ video_id: id, title: id, published_at: published, is_short: false });

describe("pickNew", () => {
  const feed = [fv("aaaaaaaaaaa", "2026-11-28T10:00:00Z"), fv("bbbbbbbbbbb", "2026-11-20T10:00:00Z"), fv("ccccccccccc", "2026-10-01T10:00:00Z")];
  it("nimmt bei einem neuen Kanal nur die letzte Woche", () => {
    expect(pickNew(feed, ch("2026-11-29T11:00:00Z"), new Set(), now).map((v) => v.video_id)).toEqual(["aaaaaaaaaaa"]);
  });
  it("nimmt bei älteren Abos bis 30 Tage zurück, ohne bekannte Videos", () => {
    expect(pickNew(feed, ch("2025-01-01T00:00:00Z"), new Set(["aaaaaaaaaaa"]), now).map((v) => v.video_id)).toEqual(["bbbbbbbbbbb"]);
  });
});

const vid = (p: Partial<Video>): Video => ({ owner: "o", video_id: "aaaaaaaaaaa", title: "Brot backen", channel_id: null, channel_title: "Bäckerei Max", published_at: null, is_short: false, status: "neu", source: "abo", note: "", added_at: now.toISOString(), status_at: now.toISOString(), ...p });

describe("Hilfen", () => {
  it("räumt nur alte ausgeblendete Videos auf", () => {
    expect(isStale(vid({ status: "weg", status_at: "2026-09-01T00:00:00Z", published_at: "2026-08-30T00:00:00Z" }), now)).toBe(true);
    expect(isStale(vid({ status: "weg", status_at: "2026-11-20T00:00:00Z" }), now)).toBe(false);
    expect(isStale(vid({ status: "gesehen", status_at: "2020-01-01T00:00:00Z" }), now)).toBe(false);
  });
  it("sucht in Titel und Kanal", () => {
    expect(matches(vid({}), "brot max")).toBe(true);
    expect(matches(vid({}), "kuchen")).toBe(false);
  });
  it("zeigt die Zeit freundlich an", () => {
    expect(ago("2026-11-29T09:00:00Z", now)).toBe("vor 3 Std.");
    expect(ago("2026-11-26T09:00:00Z", now)).toBe("vor 3 Tagen");
    expect(ago("2026-11-08T09:00:00Z", now)).toBe("vor 3 Wochen");
  });
});
