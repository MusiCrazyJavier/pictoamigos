#!/usr/bin/env python3
# ============================================================================
# SECCIÓN: GENERAR-DEDOS  (tools/generar-dedos.py)
# ---------------------------------------------------------------------------
# Qué hace: dibuja los pictogramas de CONTAR CON LOS DEDOS (1..10) que usa la
# pestaña «Dedos» del nivel Números (petición del autor: «muestra 10 con dedos
# no con número»). ARASAAC no tiene una serie de manos contando, así que se
# dibujan aquí: palma + dedos extendidos (1 = índice, 2 = índice+medio…
# 5 = los cinco; 6..10 = una mano entera + la otra).
# Salida: pictos/dedos-N_300.webp (300×300, fondo transparente). Se generan
# una vez y se commitean; NO hace falta volver a ejecutarlo.
# Uso: python3 tools/generar-dedos.py
# ============================================================================
import pathlib
from PIL import Image, ImageDraw

RAIZ = pathlib.Path(__file__).resolve().parent.parent
SALIDA = RAIZ / "pictos"
PIEL = (246, 201, 160, 255)
BORDE = (58, 42, 30, 255)
GRUESO = 6


def mano(d, x, y, w, h, n):
    """Una mano con n dedos extendidos (0..5): orden índice→meñique→pulgar."""
    fw = w * 0.19           # ancho de un dedo
    hueco = w * 0.015
    # palma
    d.rounded_rectangle([x + w * 0.14, y + h * 0.46, x + w * 0.98, y + h],
                        radius=w * 0.16, fill=PIEL, outline=BORDE, width=GRUESO)
    # cuatro dedos (índice, medio, anular, meñique)
    for i in range(4):
        fx = x + w * 0.17 + i * (fw + hueco)
        extendido = i < min(n, 4)
        if extendido:
            alto = h * 0.44 if i in (1, 2) else h * 0.40
            d.rounded_rectangle([fx, y + h * 0.50 - alto, fx + fw, y + h * 0.56],
                                radius=fw * 0.5, fill=PIEL, outline=BORDE, width=GRUESO)
        else:
            d.rounded_rectangle([fx, y + h * 0.40, fx + fw, y + h * 0.56],
                                radius=fw * 0.5, fill=PIEL, outline=BORDE, width=GRUESO)
    # pulgar (a la izquierda, más bajo y más corto)
    tx = x + w * 0.01
    if n >= 5:
        d.rounded_rectangle([tx, y + h * 0.30, tx + fw * 1.15, y + h * 0.66],
                            radius=fw * 0.55, fill=PIEL, outline=BORDE, width=GRUESO)
    else:
        d.rounded_rectangle([tx, y + h * 0.50, tx + fw * 1.15, y + h * 0.66],
                            radius=fw * 0.55, fill=PIEL, outline=BORDE, width=GRUESO)
    # el pulgar va DELANTE de la palma: se repinta su contorno
    if n >= 5:
        d.rounded_rectangle([tx, y + h * 0.30, tx + fw * 1.15, y + h * 0.66],
                            radius=fw * 0.55, fill=PIEL, outline=BORDE, width=GRUESO)


def generar(n):
    im = Image.new("RGBA", (300, 300), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if n <= 5:
        mano(d, 42, 24, 216, 252, n)
    else:
        mano(d, 8, 60, 140, 200, 5)
        mano(d, 154, 60, 140, 200, n - 5)
    return im


def main():
    SALIDA.mkdir(exist_ok=True)
    for n in range(1, 11):
        ruta = SALIDA / f"dedos-{n}_300.webp"
        generar(n).save(ruta, "WEBP", lossless=True)
        print(f"  {ruta.name} ✓")
    print("  10 pictogramas de dedos generados")


if __name__ == "__main__":
    main()
