export type Status = "neu" | "merken" | "gesehen" | "weg";

export type Channel = {
  owner: string;
  channel_id: string;
  title: string;
  thumb: string | null;
  category: string;
  added_at: string;
  checked_at: string | null;
  updated_at?: string;
};

export type Video = {
  owner: string;
  video_id: string;
  title: string;
  channel_id: string | null;
  channel_title: string;
  published_at: string | null;
  is_short: boolean;
  status: Status;
  source: "abo" | "link";
  note: string;
  added_at: string;
  status_at: string;
  updated_at?: string;
};

export type Tables = { yt_channels: Channel; yt_videos: Video };
export type TableName = keyof Tables;

/** Was die Server-Funktion pro Video aus einem Kanal-Feed liefert. */
export type FeedVideo = { video_id: string; title: string; published_at: string | null; is_short: boolean };
