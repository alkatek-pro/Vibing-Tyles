# Magic Tiles Studio

Juego de ritmo inspirado en **Magic Tiles 3** con 4 modos automáticos (**Fácil**, **Medio**, **Difícil** y **Extremo**), 6 canciones integradas de piano/estudio, soporte para **cualquier enlace de YouTube** y analizador DSP para **archivos de audio locales** (`MP3`, `WAV`, `OGG`, `M4A`, `FLAC`).

## Cómo ejecutarlo en tu Antigravity local

1. Abre esta carpeta (`magic-tiles-3`) en **Antigravity** (`File → Open Folder`).
2. Abre la terminal integrada y ejecuta:

```bash
node server.js
```

*(Si prefieres Python en lugar de Node.js: `python -m http.server 3000` o `py -m http.server 3000`)*

3. Abre en tu navegador:
   - `http://localhost:3000`

> Nota: al servirlo con `node server.js` por HTTP local en tu PC, los vídeos de YouTube cargan y suenan con normalidad (sin el Error 153 de `file://` ni bloqueos de sandbox).

## Estructura del proyecto

- `index.html` — Interfaz principal
- `styles.css` — Estilos y diseño responsivo
- `js/` — Código fuente modular:
  - `app.js` — Controlador de interfaz, biblioteca y modales
  - `game-engine.js` — Motor Canvas 2D estilo Magic Tiles 3
  - `youtube-player.js` — Parser de YouTube, API IFrame + respaldo directo y generador de mapas en 4 modos
  - `audio-analyzer.js` — Analizador DSP Web Audio (onsets, BPM, forma de onda y 4 modos)
  - `builtin-songs.js` — 6 canciones integradas con melodías MIDI y acompañamiento
  - `piano-synth.js` — Sintetizador de piano, bajo y batería en Web Audio
  - `storage.js` — Persistencia con IndexedDB y localStorage
- `bundle.js` — Paquete JS compilado desde `js/`
- `magic-tiles-studio.html` — Versión autocontenida en un solo archivo HTML
- `server.js` — Servidor HTTP local sin dependencias externas
