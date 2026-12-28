#!/usr/bin/env python3
# ============================================================================
# SECCIÓN: GENERAR-PICTO-ABECEDARIO  (tools/generar-picto-abecedario.py)
# ---------------------------------------------------------------------------
# Qué hace: dibuja el pictograma de la tarjeta «Abecedario» del HOME
# (pictos/990010_300.webp): tres bloques/letras A · B · C en colores vivos,
# contorno oscuro y fondo transparente. ARASAAC no tiene un picto «ABC»
# característico (la tarjeta usaba «leer», una niña con un libro).
# Se genera una vez y se commitea; el id 990010 es propio (reservado 990000+).
# Uso: python3 tools/generar-picto-abecedario.py
# ============================================================================
import pathlib
from PIL import Image, ImageDraw, ImageFont

RAIZ = pathlib.Path(__file__).resolve().parent.parent
SALIDA = RAIZ / "pictos" / "990010_300.webp"
FUENTE = "/usr/share/fonts/TTF/DejaVuSans-Bold.ttf"
BORDE = (45, 58, 75, 255)
COLORES = [
    ("A", (255, 107, 107, 255), -8, 150, 432),   # rojo coral
    ("B", (255, 212, 59, 255), 5, 450, 486),     # amarillo
    ("C", (77, 171, 247, 255), -6, 750, 450),    # azul
]


def bloque(letra, color, giro):
    """Un bloque cuadrado redondeado (en un lienzo de 900 = 3×300) con su letra."""
    capa = Image.new("RGBA", (290, 290), (0, 0, 0, 0))
    d = ImageDraw.Draw(capa)
    d.rounded_rectangle([25, 25, 265, 265], radius=46, fill=color,
                        outline=BORDE, width=16)
    # Brillo suave arriba a la izquierda (sin degradado: un arco claro)
    d.arc([43, 42, 246, 245], start=205, end=275,
          fill=(255, 255, 255, 95), width=10)
    fuente = ImageFont.truetype(FUENTE, 152)
    caja = d.textbbox((0, 0), letra, font=fuente)
    x = (capa.width - (caja[2] - caja[0])) / 2 - caja[0]
    y = (capa.height - (caja[3] - caja[1])) / 2 - caja[1] - 4
    d.text((x, y), letra, font=fuente, fill=(255, 255, 255, 255))
    return capa.rotate(giro, resample=Image.Resampling.BICUBIC, expand=True)


def generar():
    escala = 3
    lienzo = Image.new("RGBA", (300 * escala, 300 * escala), (0, 0, 0, 0))
    for letra, color, giro, cx, cy in COLORES:
        b = bloque(letra, color, giro)
        lienzo.alpha_composite(b, (cx - b.width // 2, cy - b.height // 2))
    return lienzo.resize((300, 300), Image.Resampling.LANCZOS)


def main():
    SALIDA.parent.mkdir(exist_ok=True)
    generar().save(SALIDA, "WEBP", lossless=True)
    print(f"  {SALIDA.name} ✓")


if __name__ == "__main__":
    main()
