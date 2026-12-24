# IITB resume maker

Fill in your details and get a resume in the format IIT Bombay students use, as a PDF or LaTeX file. There is nothing to install and no login.

**Open it:** https://nileshranjan404.github.io/iitb-resume-maker/

## What it does

- Builds the resume beside the form as you type
- Shows whether each bullet fits one line, and how many characters are left
- Drag sections, projects and bullets into order, with undo and redo
- Suggests up to four one-line versions of a bullet or rough notes. Each is measured, padding and invented numbers are rejected, and new words are underlined.
- Adjusts spacing and page breaks for one or two pages
- Works for B.Tech., dual degree, M.Tech. and other postgraduate students, with rows for earlier degrees and a thesis section
- Orders sections for software, core, consulting, or first and second years
- Flags weak openings, missing dates and lines that spill over

Your details stay in your own browser. If you ask for suggestions, that one bullet, its heading and the details you add go to an AI service hosted by Cloudflare. Use "Save or open" to keep a copy or move it to another device.

## Files

| File | Purpose |
|---|---|
| `index.html`, `style.css` | Page and styles |
| `guide.html`, `sitemap.xml`, `preview.png` | Guide page, list of pages for search engines, and the picture shown when a link is shared |
| `app.js` | Form, saving and downloads |
| `engine.js` | Page layout, preview and PDF |
| `data.js` | Section presets, example, checks and LaTeX export |
| `suggest.js`, `config.js` | One-line bullet suggestions, and the address of the server that writes them |
| `server/` | The suggestion server, a Cloudflare Worker |
| `fonts.js` | Latin Modern and TeX Gyre Termes subsets (GUST Font License) and the emblem |
| `pdf-lib.min.js`, `fontkit.umd.min.js` | MIT licensed libraries |

It is a static site with no build step. To run it locally, use `python3 -m http.server` and open http://localhost:8000.

This is a student project, not an official IIT Bombay or placement office tool.
