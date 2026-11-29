// Verständliche Fehlermeldungen für die Server-Funktion "videos".
type FnErr = { name?: string; message?: string; context?: Response };

export async function functionError(error: unknown): Promise<Error> {
  const e = error as FnErr;
  const res = e?.context instanceof Response ? e.context : undefined;
  const status = res?.status;
  let body: { error?: string } = {};
  try { body = (await res?.clone().json()) ?? {}; } catch { /* keine JSON-Antwort */ }

  if (!res) return new Error(navigator.onLine
    ? "Der Server antwortet nicht. Meist ist die Edge Function „videos“ in Supabase noch nicht angelegt (siehe Anleitung, Schritt 3)."
    : "Dafür braucht es Internet. Prüfe die Verbindung.");
  if (status === 404) return new Error("In Supabase fehlt noch die Edge Function „videos“ (siehe Anleitung, Schritt 3).");
  if (status === 401) return new Error("Du bist nicht mehr angemeldet. Bitte unter „Abos“ ab- und wieder anmelden.");
  if (status === 429) return new Error("Gerade sind zu viele Anfragen unterwegs. Bitte gleich nochmal versuchen.");
  return new Error(`Das hat nicht geklappt. (Technisch: ${[status, body.error].filter(Boolean).join(" · ") || "unbekannt"}) – schick Claude diese Meldung.`);
}
