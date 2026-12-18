# Companion Chat — plan

**Doel:** lokale desktop-app (Tauri v2 → Windows `.exe`) met een chatbot op Mistral Large,
incl. NSFW binnen legale grenzen, én scoped PC-toegang (bestanden lezen in een
in-app aangewezen map, bureaubladachtergrond wijzigen).

## Werking
1. Chat UI roept rechstreeks de Mistral API aan (`mistral-large-latest`); de API-sleutel staat lokaal in `settings.json`.
2. De AI kan tools aanroepen: `list_files`, `read_file`, `set_wallpaper`.
3. Pad-validatie in Rust: een pad moet binnen een `allowed_folders`-map liggen (canonicalize + prefix-check).
4. Pre-goedkeuring per categorie in de instellingen; zonder pre-goedkeuring toont de UI een goedkeuringskaart.
5. Chatgeschiedenis wordt lokaal bewaard in `history.json` (app-data-dir).

## Contentgrenzen (harde prompt-regels)
- NSFW mag: 18+, consensueel, legaal.
- Altijd geweigerd: illegale content, minderjarigen, non-consensueel — ook bij aandringen.

## Build
- Lokaal: `npm install` && `npx tauri build` → `.exe` in `src-tauri/target/release/bundle/`.
- CI: `.github/workflows/build-exe.yml` buildt de exe op `windows-latest` en uploadt een artifact.
