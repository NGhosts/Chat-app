# Companion Chat

Lokale desktop-app (Tauri v2, Windows `.exe`) met een chatbot op Mistral Large.
De AI kan — binnen door jou ingestelde grenzen — bestanden lezen in een
in de app aangewezen map en je bureaubladachtergrond wijzigen.

- Gesprekken en instellingen worden **lokaal** op je PC bewaard (app-data-dir), niet in de cloud.
- NSFW-chat is mogelijk binnen legale, consensuele 18+ grenzen; illegale content wordt altijd geweigerd.

## Installeren

Download de `.exe` uit de GitHub Actions-artifacts van deze repo (workflow `Build Windows exe`),
of bouw zelf:

```bash
npm install
npx tauri build
# .exe staat in src-tauri/target/release/bundle/
```

## Eerste gebruik
1. Open de app, klik op ⚙ en vul je Mistral API-sleutel in (staat alleen lokaal opgeslagen).
2. Voeg onder "Toegestane mappen" de map toe die de AI mag lezen.
3. Vink eventueel pre-goedkeuring aan; zonder vinkje vraagt de app per actie om bevestiging.

Zie `docs/PLAN.md` voor het volledige ontwerp.
