# Videos

Persönliche App, um YouTube-Abos und Videos zu organisieren.

- **Neu:** neue Videos deiner Abos erscheinen automatisch. Jedes Video mit einem Tipp einsortieren: **Merken**, **Gesehen** oder **✕ ausblenden** (mit „Rückgängig“).
- **Merkliste:** was du noch sehen willst. Links einfügen, sortieren, suchen, Notizen („ab Minute 12“).
- **Gesehen:** was du schon angeschaut hast, nach Monat gruppiert und durchsuchbar.
- **Abos:** Kanäle per Link oder @Name hinzufügen oder die ganze Abo-Liste aus Google Takeout importieren. Kanäle bekommen Kategorien (z. B. „Kochen“), danach lässt sich filtern.
- **Teilen aus der YouTube-App:** Ist die App auf dem Startbildschirm installiert, steht sie im „Teilen“-Menü von YouTube. Ein geteiltes Video landet direkt auf der Merkliste.
- Shorts lassen sich ausblenden. Funktioniert offline, Änderungen werden nachgereicht.
- Kein Google-Login nötig: Die App liest nur öffentliche Infos (RSS-Feeds der Kanäle). Bei YouTube selbst ändert sich nichts.

**Adresse (vorläufig):** https://martschwz.github.io/gesundheit/videos/

## Einrichtung (einmalig)

Die App nutzt dasselbe Supabase-Projekt wie Lernapp und Gesundheit, aber eigene Tabellen (`yt_…`). Man kann sich mit demselben Konto wie bei der Gesundheits-App anmelden.

1. **Datenbank:** In Supabase links **SQL Editor** → **New query**, den Inhalt von [`supabase/migrations/0001_videos.sql`](supabase/migrations/0001_videos.sql) einfügen und **Run** klicken.
2. **Server-Funktion:** In Supabase links **Edge Functions** → **Deploy a new function** → **Via Editor**. Name: `videos`. Den Inhalt von [`supabase/functions/videos/index.ts`](supabase/functions/videos/index.ts) einfügen und **Deploy** klicken. Ein Schlüssel ist nicht nötig, und es entstehen keine Kosten.
3. **Anmeldung** (nur nötig für ein neues Konto oder „Passwort vergessen“): In Supabase unter **Authentication → URL Configuration → Redirect URLs** `https://martschwz.github.io/gesundheit/videos/` hinzufügen.
4. Die App wird zusammen mit der Gesundheits-App veröffentlicht, sobald die Änderungen auf `main` sind.
5. Auf dem Handy die Adresse in Chrome öffnen → Menü ⋮ → **Zum Startbildschirm hinzufügen** / **App installieren**. Erst danach erscheint „Videos“ im Teilen-Menü der YouTube-App.

## Entwicklung

```bash
cd videos
npm install
npm run dev     # lokal starten
npm test        # Tests
npm run build   # fertige App in dist/
```

Aufbau: siehe [CLAUDE.md](CLAUDE.md).
