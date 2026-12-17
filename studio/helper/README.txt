Studio helper
=============

Studio (https://njiya.github.io/gig-tracker/studio/) works in the browser on its own.
This small helper runs on your PC and adds the heavy tools:

  yt-dlp       save a video from a link into B-roll
  whisper.cpp  fast, accurate auto-captions
  FFmpeg       convert iPhone HEVC and other files the browser can't open
  HyperFrames  animated title cards rendered from HTML

Set up once
  1. Unzip this folder anywhere, for example Documents\studio-helper.
  2. Double-click setup.bat. It installs Node.js, FFmpeg and yt-dlp with winget,
     and downloads whisper.cpp plus a speech model (about 500 MB in total).

Every time you edit
  Double-click start-studio-helper.bat and keep its window open.
  In Studio the Helper dot turns green. If the browser asks to let the site
  reach devices on your network, allow it: that is how the page talks to this helper.

Good to know
  - The helper listens on 127.0.0.1:7417 only and answers only the Studio page.
  - Downloads and renders are kept in your user folder under StudioHelper\jobs
    and cleaned up after two days.
  - A bigger speech model is more accurate but slower: put ggml-medium.bin or
    ggml-large-v3-turbo.bin from huggingface.co/ggerganov/whisper.cpp into
    whisper\models and the helper picks it up.
  - Use yt-dlp for your own posts and clips you have the right to reuse.
