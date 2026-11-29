# Videos – Hinweise für die Weiterentwicklung

Persönliche App zum Verwalten von YouTube-Abos und Videos (Neu → Merkliste → Gesehen) für eine Person. Der Nutzer pflegt den Code ausschließlich über Claude; Erklärungen auf Deutsch, einfach und ohne Fachjargon. Technik und Aufbau wie Gesundheit/Lernapp.

**Vorläufig** im Unterordner `videos/` des Repos `martschwz/gesundheit` (Wunsch des Nutzers: erst testen). Der Ordner ist komplett eigenständig (eigenes package.json, eigene Tests). Umzug in ein eigenes Repo: Ordnerinhalt kopieren, `BASE` in `vite.config.ts` und die Pfade in `index.html` anpassen, Deploy-Workflow wie in Gesundheit anlegen, den Videos-Schritt und `navigateFallbackDenylist` im Gesundheits-Repo entfernen, Redirect-URL in Supabase ergänzen.

## Technik
- React 18 + TypeScript + Vite 6, PWA (`vite-plugin-pwa`) mit `share_target` (Teilen aus der YouTube-App → Merkliste; ausgewertet in `App.tsx` → `sharedVideo()`). Kein Router: `view`-State in `src/App.tsx`.
- Supabase-Projekt der Lernapp mitbenutzt, Tabellen mit Vorsatz `yt_`, Auth-`storageKey` `videos-auth`. Das Login-Konto kann dasselbe wie bei Gesundheit sein (gleiche Auth-Nutzer).
- Hosting: GitHub Pages unter `/gesundheit/videos/` – der Workflow des Gesundheits-Repos baut `videos/` mit und kopiert es nach `dist/videos`. Die Gesundheits-App schließt den Pfad per `navigateFallbackDenylist` aus ihrem Service Worker aus.
- Kein YouTube-API-Schlüssel, kein Google-Login: Edge Function `supabase/functions/videos` (Verify JWT an, prüft den Login) liest öffentliche RSS-Feeds (`feeds/videos.xml?channel_id=`, je ca. 15 neueste Videos, Shorts an `/shorts/` im Link erkennbar), löst Kanal-Links/@Namen über die Kanalseite auf (`resolve`) und holt Video-Infos über oEmbed + Videoseite (`video`). Cookie `SOCS=CAI` gegen die EU-Einwilligungsseite.

## Daten (`supabase/migrations/`)
`yt_channels` (owner+channel_id: title, thumb, category, added_at, checked_at), `yt_videos` (owner+video_id: title, channel_id, channel_title, published_at, is_short, status `neu`/`merken`/`gesehen`/`weg`, source `abo`/`link`, note, added_at, status_at). Kategorien hängen am Kanal, Videos erben sie.
Schemaänderungen als neue Datei `000N_….sql` (idempotent) und dem Nutzer sagen, dass er sie im SQL Editor ausführen muss.

## Wichtige Dateien
- `src/lib/store.ts` – Laden, localStorage-Cache, Outbox (wie Gesundheit). `owner` per `ownerId()`.
- `src/lib/sync.ts` – Abgleich: `refresh()` (alle 30 Min. automatisch beim Öffnen, 40 Kanäle pro Aufruf), Kanäle hinzufügen/importieren, Link-Videos, Status ändern, Aufräumen.
- `src/lib/youtube.ts` – reine Hilfen: Link → Video-ID, Takeout-CSV, `pickNew` (neuer Kanal: 7 Tage zurück, sonst max. 30 Tage), `isStale` (ausgeblendete Videos nach 45 Tagen löschen), Zeitangaben. Tests in `src/lib/__tests__`.
- `src/views/Inbox.tsx` (Neu), `Watchlist.tsx` (Merkliste + Link einfügen), `Watched.tsx` (Gesehen), `Channels.tsx` (Abos, Takeout-Import, Konto).

## Regeln
- Vor jedem Commit (im Ordner `videos/`): `npx tsc --noEmit`, `npm test`, `npm run build`.
- Texte auf Deutsch, kurz und freundlich. Kein YouTube-Logo oder -Design nachbauen; Hinweis „gehört nicht zu YouTube“ bleibt.
