#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
SECCIÓN: GENERADOR-DE-PICTOGRAMAS  (tools/preparar-pictos.py)
---------------------------------------------------------------------------
Qué hace: convierte los PNG de pictos/ a **WebP sin pérdida** (misma imagen,
~45 % menos peso) y deja UN SOLO tamaño por pictograma:
  - 300 px para todas las tarjetas (rejillas, huecos, opciones, HOME)
  - 500 px SOLO para las imágenes grandes de FRASES (frase.imagen en js/data/frases.js)
Por qué: con 2.000 pictogramas, PNG a dos tamaños pesaría ~50 MB; WebP a un
tamaño necessário ronda los 10-15 MB. La nitidez no se pierde: WebP sin
pérdida es idéntico píxel a píxel al PNG.

Uso:
    python3 tools/preparar-pictos.py            # convierte y borra los PNG
    python3 tools/preparar-pictos.py --dry-run  # informa sin tocar nada
    python3 tools/preparar-pictos.py --keep-png # WebP sin borrar los PNG

Dependencia: ffmpeg con libwebp (Ubuntu: sudo apt install ffmpeg;
Windows: winget install Gyan.FFmpeg).

Después de convertir:
    - sube CACHE_VERSION en sw.js (SECCIÓN: PWA-OFFLINE)
    - la app usa ya pictos/{id}_{tam}.webp (ver SECCIÓN: COMPONENTES-UI)
    - si falta un WebP, la app cae al PNG del CDN de ARASAAC y, en último
      caso, muestra el texto (imagenPicto)
"""

import argparse
import glob
import os
import re
import shutil
import subprocess
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PICTOS = os.path.join(RAIZ, "pictos")


def ffmpeg_bin():
    f = shutil.which("ffmpeg")
    if f:
        return f
    # Windows: paquete de winget (ruta con hash variable)
    pat = os.path.expandvars(
        r"%LOCALAPPDATA%\Microsoft\WinGet\Packages\Gyan.FFmpeg_*\ffmpeg-*\bin\ffmpeg.exe")
    hits = sorted(glob.glob(pat))
    return hits[-1] if hits else None


def ids_y_tamanos():
    """ids descargados + qué tamaños hacen falta realmente."""
    ids = set()
    for f in os.listdir(PICTOS):
        m = re.match(r"^(\d+)_\d+\.(png|webp)$", f)
        if m:
            ids.add(int(m.group(1)))
    texto = open(os.path.join(RAIZ, "js", "data", "frases.js"), encoding="utf-8").read()
    grandes = {int(n) for n in re.findall(r"imagen:\s*(\d+)", texto)}
    return ids, grandes


def medir(rutas):
    return sum(os.path.getsize(r) for r in rutas if os.path.exists(r))


def main():
    ap = argparse.ArgumentParser(description="PNG -> WebP sin pérdida en pictos/")
    ap.add_argument("--dry-run", action="store_true", help="solo informa")
    ap.add_argument("--keep-png", action="store_true", help="no borrar los PNG")
    args = ap.parse_args()

    ff = ffmpeg_bin()
    if not ff:
        sys.exit("Falta ffmpeg (con libwebp).\n"
                 "  Ubuntu/Debian: sudo apt install ffmpeg\n"
                 "  Windows:       winget install Gyan.FFmpeg")

    ids, grandes = ids_y_tamanos()
    pngs = glob.glob(os.path.join(PICTOS, "*.png"))
    antes = medir(pngs)
    print(f"PNG actuales: {len(pngs)} ({antes/1024/1024:.1f} MB) · "
          f"pictogramas: {len(ids)} · imágenes grandes (frases): {len(grandes)}")

    if args.dry_run:
        for i in sorted(ids):
            tama = "300 + 500" if i in grandes else "300"
            print(f"  {i}: {tama}")
        print("(dry-run: no se ha tocado nada)")
        return

    hechos = errores = 0
    webps_rutas, png_a_borrar = [], []
    for i in sorted(ids):
        for tam in (300, 500):
            png = os.path.join(PICTOS, f"{i}_{tam}.png")
            webp = os.path.join(PICTOS, f"{i}_{tam}.webp")
            if tam == 500 and i not in grandes:
                # tamaño que la app ya no usa: se elimina
                if os.path.exists(png) and not args.keep_png:
                    png_a_borrar.append(png)
                continue
            if os.path.exists(webp) and not os.path.exists(png):
                hechos += 1          # ya convertido en una pasada anterior
                continue
            if not os.path.exists(png):
                errores += 1
                print(f"  ! falta {os.path.basename(png)} (no se puede convertir)")
                continue
            r = subprocess.run([ff, "-y", "-loglevel", "error", "-i", png,
                                "-c:v", "libwebp", "-lossless", "1", webp],
                               capture_output=True)
            if r.returncode != 0 or not os.path.exists(webp) or os.path.getsize(webp) < 100:
                errores += 1
                print(f"  ! ffmpeg falló con {i}_{tam}:",
                      r.stderr.decode(errors="ignore")[:120])
                continue
            webps_rutas.append(webp)
            if not args.keep_png:
                png_a_borrar.append(png)
            hechos += 1

    if not args.keep_png:
        for p in png_a_borrar:
            os.remove(p)

    despues = medir(glob.glob(os.path.join(PICTOS, "*.webp")))
    print(f"\nListo: {hechos} WebP creados, {errores} errores")
    print(f"Peso pictos/: {antes/1024/1024:.1f} MB (PNG) -> {despues/1024/1024:.1f} MB (WebP)")
    print("No olvides: subir CACHE_VERSION en sw.js y comprobar la app.")


if __name__ == "__main__":
    main()
