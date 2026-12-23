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

from PIL import Image, ImageDraw, ImageOps

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DESTINO = os.path.join(RAIZ, "src-tauri", "icons")
WEB = os.path.join(RAIZ, "icons")

# Imagen de origen (None = modo dibujo)
FUENTE = None


def recortar(img, margen=0.04):
    """Recorta los bordes TRANSPARENTES para que el icono ocupe lo máximo
    posible (petición del autor). `margen` deja un4 % de aire alrededor."""
    alfa = img.getchannel("A")
    caja = alfa.getbbox()
    if not caja:
        return img
    ancho, alto = caja[2] - caja[0], caja[3] - caja[1]
    pad = int(max(ancho, alto) * margen)
    caja = (max(0, caja[0] - pad), max(0, caja[1] - pad),
            min(img.size[0], caja[2] + pad), min(img.size[1], caja[3] + pad))
    rec = img.crop(caja)
    # se vuelve a cuadrar sobre lienzo transparente (los iconos son cuadrados)
    lado = max(rec.size)
    lienzo = Image.new("RGBA", (lado, lado), (0, 0, 0, 0))
    lienzo.paste(rec, ((lado - rec.size[0]) // 2, (lado - rec.size[1]) // 2))
    return lienzo


def azulizar(img):
    """Versión AZUL de la misma imagen (para la PWA/pestaña, petición del
    autor): se pasa a escala de grises y se tiñe con una rampa azul. La
    transparencia se conserva tal cual."""
    gris = ImageOps.grayscale(img)
    tiñido = ImageOps.colorize(gris, black=(8, 26, 74),
                               mid=(47, 111, 237), white=(226, 238, 255))
    tiñido = tiñido.convert("RGBA")
    tiñido.putalpha(img.getchannel("A"))
    return tiñido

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


ANDROID = os.path.join(RAIZ, "src-tauri", "gen", "android", "app",
                       "src", "main", "res")


def generar_android(img):
    """Regenera los mipmaps de Android con la imagen dada.

    Tauri los crea UNA VEZ al generar el proyecto (`tauri android init`) y NO
    los vuelve a tocar: se quedaban con el icono VIEJO (el del medio círculo
    azul y naranja), que es lo que el autor veía en el móvil. Se respetan los
    tamaños EXACTOS que ya hay en el proyecto.

      ic_launcher.png          → a sangre (icono clásico)
      ic_launcher_round.png    → con aire (el sistema lo recorta en círculo)
      ic_launcher_foreground.png → dentro de la zona segura (66 %)
    """
    if not os.path.isdir(ANDROID):
        return 0
    escalas = {"ic_launcher.png": 1.0,
               "ic_launcher_round.png": 0.86,
               "ic_launcher_foreground.png": 0.66}
    hechos = 0
    for carpeta in sorted(os.listdir(ANDROID)):
        if not carpeta.startswith("mipmap-"):
            continue
        destino = os.path.join(ANDROID, carpeta)
        if not os.path.isdir(destino):
            continue
        for nombre, escala in escalas.items():
            ruta = os.path.join(destino, nombre)
            if not os.path.exists(ruta):
                continue
            tam = Image.open(ruta).size
            lienzo = Image.new("RGBA", tam, (0, 0, 0, 0))
            lado = max(1, int(min(tam) * escala))
            lienzo.paste(img.resize((lado, lado), Image.LANCZOS),
                         ((tam[0] - lado) // 2, (tam[1] - lado) // 2))
            lienzo.save(ruta)
            hechos += 1
    return hechos


def main():
    global FUENTE
    if len(sys.argv) > 1:
        ruta = os.path.expanduser(sys.argv[1])
        img = Image.open(ruta).convert("RGBA")
        if img.size[0] != img.size[1]:
            lado = min(img.size)
            img = img.crop(((img.size[0] - lado) // 2, (img.size[1] - lado) // 2,
                            (img.size[0] + lado) // 2, (img.size[1] + lado) // 2))
        img = recortar(img)
        FUENTE = img
        print("Fuente (recortada):", ruta, img.size)

    os.makedirs(DESTINO, exist_ok=True)
    crear(512).save(os.path.join(DESTINO, "icon.png"))
    crear(32).save(os.path.join(DESTINO, "32x32.png"))
    createdor = crear(128)
    createdor.save(os.path.join(DESTINO, "128x128.png"))
    crear(256).save(os.path.join(DESTINO, "128x128@2x.png"))
    crear(256).save(os.path.join(DESTINO, "icon.ico"),
                    sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    print("Iconos de escritorio en", DESTINO)

    # PWA / pestaña (manifest.json + <link rel="icon">): mismas rutas de
    # siempre pero en AZUL (petición del autor: el de escritorio conserva el
    # arcoíris; el de la web, azulado)
    os.makedirs(WEB, exist_ok=True)
    for tam, nombre in ((192, "icon-192.png"), (512, "icon-512.png"),
                        (64, "favicon.png")):
        azulizar(crear(tam)).save(os.path.join(WEB, nombre))
        # y la copia EN COLORES: es la que usa el PAQUETO de escritorio
        # (preparar-dist la pone encima de la azul al empaquetar; la web se
        # queda con la azul porque Pages sirve el repo tal cual).
        crear(tam).save(os.path.join(WEB, nombre.replace(".png", "-arcoiris.png")))
    print("Iconos web (azules) + copia en colores en", WEB)

    n = generar_android(crear(192))
    if n:
        print(f"Iconos de Android regenerados: {n} PNG (src-tauri/gen/android)")


if __name__ == "__main__":
    main()
