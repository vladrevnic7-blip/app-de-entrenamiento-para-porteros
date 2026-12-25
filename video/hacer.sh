#!/bin/bash
# Vídeo promocional 1080x1920 (28 s): captura la app con datos de ejemplo, sintetiza la música, saca los fotogramas y monta el MP4.
# Necesita Node con Playwright, Python con numpy y scipy, y ffmpeg. Los textos están en video.html
set -e; cd "$(dirname "$0")"
node capturas.js; python3 musica.py; rm -rf fr; node render.js fr; bash montar.sh "${1:-gk-lab-instagram.mp4}"
