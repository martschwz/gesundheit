import { useMemo, useState } from "react";
import { useStore, readLS, writeLS } from "./store";
import type { Channel, Video } from "./types";

/** Kategorie eines Videos = Kategorie seines Kanals ("" = ohne). */
export function useChannelMap() {
  const channels = useStore((s) => s.data.yt_channels);
  return useMemo(() => new Map(channels.map((c) => [c.channel_id, c])), [channels]);
}
export function useCategories() {
  const channels = useStore((s) => s.data.yt_channels);
  return useMemo(() => categoriesOf(channels), [channels]);
}
export const categoriesOf = (channels: Channel[]) =>
  [...new Set(channels.map((c) => c.category.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "de"));

export const categoryOf = (v: Video, map: Map<string, Channel>) => (v.channel_id ? map.get(v.channel_id)?.category.trim() ?? "" : "");

/** Filter "" = alle, "-" = ohne Kategorie, sonst genau diese Kategorie. */
export const inCategory = (v: Video, map: Map<string, Channel>, cat: string) =>
  cat === "" ? true : cat === "-" ? !categoryOf(v, map) : categoryOf(v, map) === cat;

export function countByCategory(list: Video[], map: Map<string, Channel>) {
  const m = new Map<string, number>([["", list.length]]);
  for (const v of list) {
    const k = categoryOf(v, map) || "-";
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return m;
}

/** Kleine Einstellung, die nur auf diesem Gerät gemerkt wird. */
export function useLocal<T>(key: string, initial: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(() => readLS(`videos:pref:${key}`, initial));
  return [v, (x: T) => { setV(x); writeLS(`videos:pref:${key}`, x); }];
}
