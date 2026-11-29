import { createClient } from "@supabase/supabase-js";
import { CONFIGURED, SUPABASE_KEY, SUPABASE_URL } from "../config";

export const supabase = createClient(CONFIGURED ? SUPABASE_URL : "https://nicht-eingerichtet.supabase.co", CONFIGURED ? SUPABASE_KEY : "x", {
  // Eigener Speicherplatz für die Anmeldung: Lernapp, Gesundheit und Videos laufen unter derselben Adresse
  // (martschwz.github.io) und demselben Supabase-Projekt und würden sich sonst gegenseitig abmelden.
  auth: { storageKey: "videos-auth", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});
