#!/usr/bin/env python3
# ============================================================================
#  SECCIÓN: GENERADOR-DE-ESCENAS  (tools/generar-escenas.py)
#  ---------------------------------------------------------------------------
#  Qué hace: genera la imagen GRANDE de cada frase de "Formar Frases"
#  (js/data/frases.js) con ComfyUI + SDXL, y la deja en escenas/fXX.webp.
#
#  Por qué: la pista era un pictograma suelto (un perro de pie para
#  "El perro juega") y no interpretaba la ACCIÓN. Estas escenas sí.
#
#  Requisitos:
#    - ComfyUI corriendo con API en http://127.0.0.1:8188
#    - Modelo SDXL base 1.0 en models/checkpoints/sd_xl_base_1.0.safetensors
#      (NO se versiona: está en ~/ComfyUI-Shared/models, fuera del repo)
#    - Pillow para convertir a WebP y poner el fondo en blanco puro
#
#  Uso:
#    python3 tools/generar-escenas.py              # solo las que faltan
#    python3 tools/generar-escenas.py --f01        # una concreta
#    python3 tools/generar-escenas.py --todo       # regenera todas
#    python3 tools/generar-escenas.py --lista      # imprime las frases
#
#  Licencia de las imágenes generadas: Stability AI no reclama derechos sobre
#  las salidas (CreativeML Open RAIL++-M, "Licensor claims no rights in the
#  Output"). Se distribuyen con la app GPL-3.0. Ver README → Créditos.
# ============================================================================

import io
import json
import os
import random
import sys
import time
import urllib.parse
import urllib.request

from PIL import Image, ImageDraw

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SALIDA = os.path.join(RAIZ, "escenas")
COMFY = os.environ.get("COMFY_URL", "http://127.0.0.1:8188")
MODELO = "sd_xl_base_1.0.safetensors"

# --------------------------------------------------------------- ESTILO ----
# Estilo elegido por el autor (comparando4 muestras): el plano de la v1 con
# la ACCIÓN de la v2 y SIN marco. Cambiar aquí cambia las12.
ESTILO = ("Simple flat vector illustration for children, COLORFUL, solid flat "
          "colors, thick uniform black outlines, clean and minimal: {accion}. "
          "ONLY ONE single character, no other people anywhere. Plain empty white background covering the whole image edge to edge, "
          "absolutely no background objects, no scenery, no room, no furniture, "
          "no window, no ground, no grass, no frame, no border, no box, no mat, "
          "minimal detail, centered composition, friendly and calm, "
          "AAC pictogram style, like a symbol set.")

NEGETIVO = ("pencil sketch, sketchy, sketch, line art, ink drawing, pencil, "
            "hatching, black and white, monochrome, greyscale, colorless, "
            "photorealistic, 3d render, shading, gradient, shadow, "
            "SECOND PERSON, other people, two people, crowd, group, "
            "background objects, background scenery, city, buildings, houses, "
            "street, shelves, cabinets, furniture, kitchen counter, utensils, "
            "room, window, landscape, trees, grass, park, detailed background, "
            "busy background, photo frame, mat, border, box, panel, gray "
            "background, clutter, text, letters, watermark, logo, dark, scary, "
            "lowres, deformed, pattern, repeating, multiple animals, extra "
            "legs, extra tail, big head, cartoon mascot")

# Negativo POR FRASE: si una frase necesita algo que el NEGETIVO global
# prohíbe (p. ej. f03 lleva ESTUFA y el global prohíbe "kitchen"), aquí se
# sustituye el global por uno propio. Si no está, se usa NEGETIVO.
NEG_FRASE = {
    # "La mamá cocina": sí escena de cocina, pero SIN segundo personaje y
    # manteniendo el estilo plano con trazo negro.
    "f03": ("pencil sketch, line art, ink drawing, monochrome, greyscale, "
            "hatching, soft shading, gradient, painterly, watercolor, "
            "SECOND PERSON, other people, two people, child, kid, "
            "kitchen cabinets, cupboard, window, counter, sink, faucet, floor, "
            "wall, tiles, plants, shelves, fridge, range hood, lamp, room, "
            "interior, scenery, background objects, clutter, full body, "
            "distant shot, wide shot, text, watermark, lowres, deformed, "
            "pattern, grid, extra legs, extra heads"),
    # "Yo como pan": primer plano del niño con el pan (no plano general).
    "f12": ("full body, full shot, wide shot, distant shot, whole boy, legs, "
            "feet, TABLE, plate, cutlery, floor, wall, window, background "
            "scenery, room, SECOND PERSON, other people, crowd, closed mouth, "
            "mouth shut, no bread, multiple breads, basket, kitchen, clutter, "
            "pencil sketch, monochrome, photorealistic, text, watermark, "
            "lowres, deformed, extra hands, extra fingers, "
            "bakery, shelf, shelves, cakes, pastries, display, counter, "
            "food around, many foods, basket, border, frame, shadow"),

}

# --------------------------------------------------------------- FRASES ----
# "accion" = lo que debe verse en la escena (en inglés: SDXL lo entiende mejor).
ESCENAS = {
    "f01": "a happy brown dog running and about to touch a big red ball with its front paw, clear playful action, lively pose",
    "f02": "ONE single very simple boy holding ONE BIG colorful lollipop candy close to his mouth, the candy is LARGE and clearly visible, plain solid color shirt with no stripes and no pattern, very simple hair, minimal detail on the child",
    "f03": "MEDIUM SHOT, waist-up view, ONE single woman from the waist up stirring a big pot that sits on a stove, wooden spoon in her hand, ONLY these four elements: woman, pot, stove, spoon. Nothing else at all. Drawn with THICK BLACK OUTLINES and FLAT SOLID COLORS, friendly rounded cartoon style, plain pure white background, no cabinets, no window, no counter, no floor, no wall, no plants, no shelves, no room",
    "f04": "ONE single cute cat curled up sleeping, drawn with THICK BLACK OUTLINES and COLORFUL flat solid fills like a symbol set, plain solid colors, no hatching, no pencil shading, no background at all, white empty background",
    "f05": "MEDIUM SHOT, waist-up view, ONE single boy from the waist up raising his hand with one finger pointing up, and a round thought bubble above his head containing ONE BIG clear drinking glass filled with plain TRANSPARENT COLORLESS water, the glass is LARGE and clearly visible inside the bubble, thick black outlines, plain solid colors, isolated on pure white, no background at all",
    "f06": "a small bird flying with its wings spread, clear action",
    "f07": "a boy sitting and reading an open book, clear action",
    "f08": "a girl jumping in the air with both feet off the ground, joyful, clear action",
    "f09": "a boy running with both feet off the ground, side view, arms and legs in motion, simple and clear",
    "f10": "a boy drinking a glass of water, clear action",
    "f11": "a boy writing with a pencil on a sheet of paper, clear action",
    "f12": "CLOSE-UP PRIMER PLANO of ONE single boy's FACE filling the frame, facing the viewer, his MOUTH WIDE OPEN about to bite, holding a piece of white bread with ONE hand right at his mouth, the bread is partly in his mouth, ONLY the boy and the bread, absolutely NO BACKGROUND, nothing else in the image. Thick black outlines, flat solid colors, friendly rounded cartoon, pure plain white empty background",
}

ANCHO, ALTO = 1216, 832        # resoluciones buenas de SDXL (apaisado)
PASOS, CFG = 30, 7.0


# ------------------------------------------------------------ COMFYUI ------
def _post(ruta, datos):
    req = urllib.request.Request(
        COMFY + ruta, data=json.dumps(datos).encode(),
        headers={"Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(req, timeout=30).read())


def _get(ruta):
    return json.loads(urllib.request.urlopen(COMFY + ruta, timeout=30).read())


def comprobar_comfy():
    try:
        datos = _get("/system_stats")
    except Exception as exc:
        sys.exit(f"  ✗ No responde ComfyUI en {COMFY}: {exc}\n"
                 f"    Arranca ComfyUI Desktop y vuelve a intentarlo.")
    print(f"  ✓ ComfyUI {datos.get('comfyui_version', '?')} en {COMFY}")


def comprobar_modelo():
    try:
        lista = _get("/api/models/checkpoints") or []
    except Exception:
        lista = []
    if MODELO not in lista:
        sys.exit(f"  ✗ Falta el modelo {MODELO} en checkpoints.\n"
                 f"    Hay: {lista or '(ninguno)'}")
    print(f"  ✓ Modelo {MODELO}")


def generar(clave, accion):
    """Genera una escena y devuelve (bytes del PNG, segundos)."""
    flujo = {
        "1": {"class_type": "CheckpointLoaderSimple",
              "inputs": {"ckpt_name": MODELO}},
        "2": {"class_type": "CLIPTextEncode",
              "inputs": {"text": ESTILO.format(accion=accion), "clip": ["1", 1]}},
        "3": {"class_type": "CLIPTextEncode",
              "inputs": {"text": NEGETIVO, "clip": ["1", 1]}},
        "4": {"class_type": "EmptyLatentImage",
              "inputs": {"width": ANCHO, "height": ALTO, "batch_size": 1}},
        "5": {"class_type": "KSampler",
              "inputs": {"seed": random.randint(0, 2 ** 31), "steps": PASOS,
                         "cfg": CFG, "sampler_name": "dpmpp_2m",
                         "scheduler": "karras", "denoise": 1.0,
                         "model": ["1", 0], "positive": ["2", 0],
                         "negative": ["3", 0], "latent_image": ["4", 0]}},
        "6": {"class_type": "VAEDecode",
              "inputs": {"samples": ["5", 0], "vae": ["1", 2]}},
        "7": {"class_type": "SaveImage",
              "inputs": {"filename_prefix": f"escena-{clave}", "images": ["6", 0]}},
    }
    r = _post("/prompt", {"prompt": flujo, "client_id": "pictoamigos"})
    pid = r.get("prompt_id")
    if not pid:
        raise RuntimeError(json.dumps(r.get("node_errors") or r)[:400])

    t0 = time.time()
    for _ in range(120):                     # máximo6 min
        time.sleep(3)
        try:
            hist = _get("/history/" + pid)
        except Exception:
            continue
        if pid not in hist:
            continue
        est = hist[pid].get("status", {})
        if est.get("completed") or hist[pid].get("outputs"):
            for salida in hist[pid].get("outputs", {}).values():
                for img in salida.get("images", []):
                    # Se baja por la API (/view): así no dependemos de saber
                    # dónde tiene ComfyUI la carpeta de salida.
                    q = urllib.parse.urlencode({
                        "filename": img["filename"],
                        "subfolder": img.get("subfolder", ""),
                        "type": img.get("type", "output")})
                    datos = urllib.request.urlopen(
                        COMFY + "/view?" + q, timeout=120).read()
                    return datos, time.time() - t0
        if est.get("status_str") == "error":
            raise RuntimeError(json.dumps(est)[:400])
    raise TimeoutError("sin respuesta en6 min")


# ------------------------------------------------------- POST-PROCESADO ----
def a_blanco(im, umbral=48):
    """Pone en blanco puro la zona de fondo conectada con el borde.

    SDXL no hace el fondo blanco aunque se le pida (se queda en gris claro);
    sin este paso la escena no se funde con las tarjetas de la app. Solo se
    rellena lo conectado con el borde: lo claro DEL INTERIOR del dibujo se
    conserva.
    """
    im = im.convert("RGB")
    w, h = im.size
    puntos = []
    for x in range(0, w, max(1, w // 12)):
        puntos += [(x, 0), (x, h - 1)]
    for y in range(0, h, max(1, h // 12)):
        puntos += [(0, y), (w - 1, y)]
    for p in puntos:
        try:
            ImageDraw.floodfill(im, p, (255, 255, 255), thresh=umbral)
        except Exception:
            pass
    return im


def publicar(clave, datos_png):
    """PNG de ComfyUI -> escenas/fXX.webp (fondo blanco + peso contenido)."""
    im = a_blanco(Image.open(io.BytesIO(datos_png)))
    destino = os.path.join(SALIDA, f"{clave}.webp")
    im.save(destino, "WEBP", quality=88, method=6)
    return destino, os.path.getsize(destino)


# ----------------------------------------------------------------- main -----
def main():
    os.makedirs(SALIDA, exist_ok=True)
    solo = [a for a in sys.argv[1:] if a.startswith("f")]
    todo = "--todo" in sys.argv

    if "--lista" in sys.argv:
        for k, v in ESCENAS.items():
            print(f"  {k}: {v}")
        return

    print("Comprobando entorno…")
    comprobar_comfy()
    comprobar_modelo()

    claves = solo or list(ESCENAS)
    for clave in claves:
        if clave not in ESCENAS:
            print(f"  ? {clave} no está en ESCENAS, se salta")
            continue
        destino = os.path.join(SALIDA, f"{clave}.webp")
        if os.path.exists(destino) and not todo and not solo:
            print(f"  · {clave} ya existe, se salta (usa --todo para repetir)")
            continue
        print(f"  → {clave}: {ESCENAS[clave][:58]}…", flush=True)
        try:
            datos, segs = generar(clave, ESCENAS[clave])
            final, kb = publicar(clave, datos)
            print(f"     ✓ {os.path.basename(final)} · {kb/1024:.0f} KB · {segs:.0f}s",
                  flush=True)
        except Exception as exc:
            print(f"     ✗ fallo: {exc}", flush=True)

    print("Hecho.")


if __name__ == "__main__":
    main()
