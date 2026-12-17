# Studio

Every video from idea to posted: <https://njiya.github.io/gig-tracker/studio/>

- **Home**: the pipeline board (Ideate, Script, Shoot, Edit, Publish). Drag cards between stages.
- **Video page**: hook and notes, script and shot list, shoot checklist, edit, caption and posting links.
- **Ideas / Idea Bank**: the same ideas and saved inspo as the tracker.
- **Editor**: media bin, 9:16 preview, timeline (text, captions, video, overlay, audio), split, trim,
  undo, auto-captions with Whisper, export to MP4 in the browser (WebCodecs via Mediabunny).
- **B-roll**: clips and photos stored on this computer (IndexedDB), with tags.
- **Thumbs**: covers in the brand style for Reels, feed posts and YouTube.
- **Brand**: the imported brand guide.

Data: titles, scripts, shots and checklists live in the tracker's private `cs_data` row
(same Google sign-in as the tracker). Video and audio files never leave the computer.
`?demo` opens it with sample data and no sign-in.

## PC helper (optional)

`helper/studio-helper.zip` holds a small Node.js server for Windows that adds yt-dlp
(save from link), whisper.cpp (captions), FFmpeg (convert HEVC and other files) and
HyperFrames (animated titles). See `helper/README.txt`. Rebuild the zip after changing
anything in `helper/`.
