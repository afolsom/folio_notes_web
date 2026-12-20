# FolioNotes — Editorial Markdown Notes

A warm, local-first Markdown note-taking web app ported from the Folio Android app.

## Features
- **Notes & Folders**: Nested folders, cards/list layouts, label filtering, full-text search, breadcrumbs, move/rename/delete.
- **Vaults & Sync**: IndexedDB-backed **Device Vault** plus optional **File System Access API** folder linking (Chrome/Edge) and `.md` / JSON vault import & export.
- **Live Reader & Raw Source Editor**: Headings, lists, interactive checklists, fenced code blocks with syntax highlighting, inline GFM table editor, wiki-links (`[[Note]]` / `[[Note|Alias]]`) with autocomplete & backlinks, clickable web links, `@YYYY-MM-DD` dates, `!@YYYY-MM-DD` reminders, and a **Visual LaTeX Math Editor** with 2D equation rendering.
- **Table View**: Sortable, filterable multi-column index across all notes.
- **Calendar View**: Monthly view for daily notes and reminders with quick note creation.
- **MindMap View**: Force-directed interactive graph of linked note clusters with pan, zoom, and filtering.
- **Light & Dark Themes**: Warm Paper & Ink light mode and Obsidian Espresso dark mode.

## Publishing on GitHub Pages
1. Push this repository to GitHub on `main` (or `master`).
2. Go to **Settings → Pages** and set **Source** to **GitHub Actions**.
3. The included `.github/workflows/deploy.yml` builds the static site (`base: './'`) and deploys `dist/` automatically.

## Local Development
```bash
npm install
npm run dev
npm run build
```
