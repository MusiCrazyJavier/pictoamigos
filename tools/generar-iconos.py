#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
SECCIÓN: EMPACADO-TAURI — regenera los iconos de la app (escritorio Y web).

Dos modos:
  1. Con IMAGEN (el oficial): redimensiona el PNG cuadrado a todos los
     tamaños que necesitan Tauri y la PWA.
  2. Sin imagen: dibuja desde cero el logo antiguo (cuadrado azul redondeado,
     cara sonriente y estrella) — se queda por si hay que regenerarlo sin
     fuente.

Genera:
    src-tauri/icons/32x32.png · 128x128.png · 128x128@2x.png · icon.png · icon.ico
    icons/favicon.png · icons/icon-192.png · icons/icon-512.png   (PWA + pestaña)

Uso:
    python3 tools/generar-iconos.py ~/Descargas/icono.png
    python3 tools/generar-iconos.py            # logo antiguo dibujado

OJO: la fuente debe ser CUADRADA (1024x1024 vale). Se respeta la transparencia
(la fuente actual del autor tiene fondo transparente).
"""

import math
import os
import sys

from PIL import Image, ImageDraw

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DESTINO = os.path.join(RAIZ, "src-tauri", "icons")
WEB = os.path.join(RAIZ, "icons")

# Imagen de origen (None = modo dibujo)
FUENTE = None

AZUL = (47, 111, 237, 255)
BLANCO = (255, 255, 255, 255)
TINTA = (31, 42, 55, 255)
AMARILLO = (255, 196, 0, 255)


def crear(size):
    if FUENTE is not None:
        return FUENTE.resize((size, size), Image.LANCZOS)
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # Cuadrado azul con esquinas redondeadas
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * 0.18), fill=AZUL)

    # Círculo blanco (zona segura para iconos "maskable")
    cx = cy = size // 2
    rad = int(size * 0.34)
    d.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=BLANCO)

    # Ojos
    ojo = int(size * 0.035)
    sep = int(size * 0.12)
    for dx in (-sep, sep):
        d.ellipse([cx + dx - ojo, cy - int(size * 0.10) - ojo,
                   cx + dx + ojo, cy - int(size * 0.10) + ojo], fill=TINTA)

    # Sonrisa
    g = int(size * 0.022)
    d.arc([cx - int(size * 0.16), cy - int(size * 0.08),
           cx + int(size * 0.16), cy + int(size * 0.14)],
          start=20, end=160, fill=TINTA, width=g)

    # Estrella
    ex, ey, er = cx + int(size * 0.26), cy - int(size * 0.26), int(size * 0.10)
    puntos = []
    for i in range(10):
        ang = -math.pi / 2 + i * math.pi / 5
        rr = er if i % 2 == 0 else er * 0.45
        puntos.append((ex + rr * math.cos(ang), ey + rr * math.sin(ang)))
    d.polygon(puntos, fill=AMARILLO, outline=TINTA)
    return img


def main():
    global FUENTE
    if len(sys.argv) > 1:
        ruta = os.path.expanduser(sys.argv[1])
        img = Image.open(ruta).convert("RGBA")
        if img.size[0] != img.size[1]:
            lado = min(img.size)
            img = img.crop(((img.size[0] - lado) // 2, (img.size[1] - lado) // 2,
                            (img.size[0] + lado) // 2, (img.size[1] + lado) // 2))
        FUENTE = img
        print("Fuente:", ruta, img.size)

    os.makedirs(DESTINO, exist_ok=True)
    crear(512).save(os.path.join(DESTINO, "icon.png"))
    crear(32).save(os.path.join(DESTINO, "32x32.png"))
    createdor = crear(128)
    createdor.save(os.path.join(DESTINO, "128x128.png"))
    crear(256).save(os.path.join(DESTINO, "128x128@2x.png"))
    crear(256).save(os.path.join(DESTINO, "icon.ico"),
                    sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    print("Iconos de escritorio en", DESTINO)

    # PWA / pestaña (manifest.json + <link rel="icon">): mismas rutas de siempre
    os.makedirs(WEB, exist_ok=True)
    crear(192).save(os.path.join(WEB, "icon-192.png"))
    crear(512).save(os.path.join(WEB, "icon-512.png"))
    crear(64).save(os.path.join(WEB, "favicon.png"))
    print("Iconos web en", WEB)


if __name__ == "__main__":
    main()
