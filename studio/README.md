# Studio

Every video from idea to posted: <https://njiya.github.io/gig-tracker/studio/>

- **Home**: the pipeline board (Ideate, Script, Shoot, Edit, Publish). Drag cards between stages.
- **Video page**: hook and notes, script and shot list, shoot checklist, edit, caption and posting links.
- **Ideas / Idea Bank**: a notebook with one tab per topic (`TOPICS` in `js/app.js`; an idea without a `topic` sits under Mine). Picking an idea opens a sticky note. `js/idea-pack.js` holds the ready-made ideas, added to the account once (`studio.ideaPack`).
- **Editor**: media bin, 9:16 preview, timeline (text, captions, video, overlay, audio), split, trim,
  undo, auto-captions with Whisper, export to MP4 in the browser (WebCodecs via Mediabunny).
- **B-roll**: clips and photos stored on this computer (IndexedDB), with tags.
- **Thumbs**: covers in the brand style for Reels, feed posts and YouTube.
- **Food posts**: a place photo, a cut-out of the food and a few words become a 3:4 post with stickers (`js/foodpost.js`, templates in
  `js/food-draw.js`). The cut-out runs in the browser (`js/cutout.js`, model in `vendor/cutout/`); photos are never uploaded.
- **Brand**: the imported brand guide.

Data: titles, scripts, shots and checklists live in the tracker's private `cs_data` row
(same Google sign-in as the tracker). Video and audio files never leave the computer.
`?demo` opens it with sample data and no sign-in.

## Assets (fonts, sound effects, elements)

The Assets page reads one folder, in Google Drive or on this computer (Chrome or Edge), with
`Fonts`, `Sounds` and `Elements` inside. Subfolders become groups. Studio copies each file into
IndexedDB on the device, so edits keep working offline. Fonts appear in the editor's font lists and
the thumbnail maker; sounds in the editor's Audio tab; elements in the editor's Elements tab (placed on
the Overlay track) and as stickers in the thumbnail maker.

## B-roll auto organizer

B-roll → Auto organize sorts a Drive or local folder into `Topic`, `Topic/Shape`, `Month/Topic` or
`Shape` folders, optionally renaming to `2026-12-03 cafe 01.mp4`. Topics come from words in file and
folder names, or optionally from a small image AI (CLIP via transformers.js, runs in the browser).
Every move is listed first; the last run can be undone. Organized clips can be linked into Studio's
B-roll without copies (local files are read in place; Drive files download on first use).

## Google Drive

Uses the Google Cloud project Mail already uses: enable the Google Drive API, add the
`https://www.googleapis.com/auth/drive` scope, and paste the Web client ID on the Assets page
(stored in `cs_data.studio.gClientId`). Sign-in is a pop-up token that lasts about an hour.

## PC helper (optional)

`helper/studio-helper.zip` holds a small Node.js server for Windows that adds yt-dlp
(save from link), whisper.cpp (captions), FFmpeg (convert HEVC and other files) and
HyperFrames (animated titles). See `helper/README.txt`. Rebuild the zip after changing
anything in `helper/`.
