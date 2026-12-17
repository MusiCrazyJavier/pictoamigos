#!/usr/bin/env python3
# ============================================================================
#  SECCIÓN: GENERADOR-DE-PICTOS-IA  (tools/generar-pictos-ia.py)
#  ---------------------------------------------------------------------------
#  Qué hace: genera con ComfyUI + SDXL los PICTOGRAMAS que ARASAAC no tiene,
#  con el mismo estilo que las escenas de "Formar Frases" (plano, trazo negro
#  grueso, fondo blanco puro), y los deja en pictos/{id}_300.webp.
#
#  Por qué hace falta: hay palabras del español de México que ARASAAC (que es
#  de España) no recoge y que sí se usan en un aula: frijoles, agua de sabor,
#  Día de Muertos, colación, tianguis… Sin esto, esas tarjetas saldrían sin
#  imagen (solo texto).
#
#  IDS RESERVADOS: estos pictos NO son de ARASAAC, así que usan el rango
#  990000+ (los ids de ARASAAC van por debajo de40000 hoy). Al estar en ese
#  rango no pueden chocar con ninguno que ARASAAC añada en el futuro, y se
#  reconocen de un vistazo en js/data/pictos.js (están comentados ahí).
#
#  Requisitos:
#    - ComfyUI corriendo con API en http://127.0.0.1:8188 (el mismo de
#      tools/generar-escenas.py; se reutiliza su flujo)
#    - Modelo SDXL base 1.0 (fuera del repo, en ~/ComfyUI-Shared/models)
#    - Pillow
#
#  Uso:
#    python3 tools/generar-pictos-ia.py --lista      # qué falta
#    python3 tools/generar-pictos-ia.py              # solo los que faltan
#    python3 tools/generar-pictos-ia.py --frijoles   # uno concreto
#    python3 tools/generar-pictos-ia.py --todo       # regenera todos
#
#  Después de generar (a mano, ver SECCIÓN: DATOS-PICTOGRAMAS):
#    1. añadir "palabra": 9900xx en js/data/pictos.js;
#    2. añadir la palabra al nivel que le corresponda (js/data/niveles.js…);
#    3. python3 tools/generar-audios.py --motor piper --solo "palabra1,…"
#       y registrar la entrada en js/data/sonidos.js.
#
#  Licencia de las imágenes generadas: Stability AI no reclama derechos sobre
#  las salidas (CreativeML Open RAIL++-M, "Licensor claims no rights in the
#  Output"), igual que las escenas. Se distribuyen con la app GPL-3.0.
#  NO llevan la atribución de ARASAAC porque no son de ARASAAC.
# ============================================================================

import argparse
import importlib.util
import json
import os
import random
import sys
import time
import urllib.parse
import urllib.request

from PIL import Image, ImageFilter

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SALIDA = os.path.join(RAIZ, "pictos")

# Se reutiliza el cliente de ComfyUI de las escenas (mismo servidor, mismo
# modelo, misma comprobación). El fichero tiene guion, así que se carga a mano.
_ruta_escenas = os.path.join(RAIZ, "tools", "generar-escenas.py")
_spec = importlib.util.spec_from_file_location("_escenas", _ruta_escenas)
_esc = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_esc)

ANCHO = ALTO = 1024          # SDXL va muy bien a1024×1024 (cuadrado)
# De30/7.0 a40/7.5: con30 pasos se perdía el detalle fino (los dientes de un
# peine, los trazos de una calavera) al reducir a300 px. Más pasos = más
# definición; CFG más alto = hace más caso al prompt.
PASOS, CFG = 40, 7.5

# Mismo estilo que las escenas, pero CUADRADO y con un solo objeto/personaje.
ESTILO = ("Simple flat vector illustration for children, COLORFUL, solid flat "
          "colors, thick uniform black outlines, clean and minimal: {accion}. "
          "ONLY ONE single subject, no other people anywhere. Plain empty white "
          "background covering the whole image edge to edge, absolutely no "
          "background objects, no scenery, no room, no floor, no frame, no "
          "border, no box, minimal detail, centered composition, friendly and "
          "calm, AAC pictogram style, like a symbol set. CRISP clean vector "
          "lines with a consistent medium-thick outline that stays visible "
          "when the image is shrunk. The subject is LARGE and fills most of "
          "the frame, but leaves a clear white margin all around it, so its "
          "internal details stay clearly visible.")

NEGETIVO = ("pencil sketch, sketchy, line art, ink drawing, hatching, "
            "monochrome, greyscale, photorealistic, 3d render, shading, "
            "gradient, shadow, background objects, background scenery, city, "
            "buildings, street, shelves, furniture, room, window, landscape, "
            "trees, grass, detailed background, busy background, photo frame, "
            "mat, border, box, panel, gray background, clutter, text, letters, "
            "numbers, watermark, logo, dark, scary, lowres, deformed, pattern, "
            "repeating, extra people, crowd, group, multiple subjects, "
            "extra legs, extra tail, big head, cartoon mascot, "
            "toilet brush, plunger, cleaning brush, bottle brush, scrub brush, "
            "broom, mop, toilet, sink, bathroom, beard, mustache, hairy face, "
            "touching the eye, hand near the eye, plucking, pulling eye, "
            "newspaper, halftone dots, print grain, aged yellowed paper, "
            "paper texture, vignette, clouds, smoke, engraving, cross-hatching, "
            "horror, scary, frightening, menacing, cracks, blood, dark shading, "
            "repeated, repeating, multiple skulls, many faces, tiled, tiling, "
            "grid of skulls, collage, wallpaper pattern, mirrored")

# ---------------------------------------------------------------------------
# IDS RESERVADOS (990000+): NO son de ARASAAC. Ver cabecera de este fichero.
# ---------------------------------------------------------------------------
PICTOS_IA = {
    # palabra            id        nivel donde se añade    qué debe verse
    "frijoles":        {"id": 990001, "nivel": "comidas",
                        "accion": "a small heap of exactly five brown beans "
                                  "(frijoles), each bean clearly separated with "
                                  "thick black outlines, unmistakably beans, "
                                  "nothing else, no plate, no bowl, no pot"},
    "agua de sabor":   {"id": 990002, "nivel": "comidas",
                        "accion": "ONE single tall glass filled with bright pink "
                                  "flavored drink, ONE straw, the glass is large "
                                  "and clearly visible"},
    "Día de Muertos":  {"id": 990003, "nivel": "escuela",
                        # Elegida por el autor entre5 pruebas: txt2img puro.
                        # Se probó TAMBIÉN con la Catrina de Posada como
                        # referencia (img2img) y con denoise0.45/0.55/0.70/0.85:
                        # todas salían con aspecto de nota de periódico o con
                        # la calavera repetida, así que se quitó la referencia.
                        # La maquinaria img2img sigue en la herramienta
                        # (basta con poner "ref" en la palabra).
                        "accion": "ONE single cute friendly sugar skull girl "
                                  "(calaverita de Día de Muertos) for children: "
                                  "ONE skull face in the center wearing a HUGE "
                                  "ornate hat full of flowers that fills the top "
                                  "of the image, shoulders and a decorated dress "
                                  "at the bottom, smiling with big round friendly "
                                  "eyes, pink and black colors, flat vector "
                                  "illustration with thick black outlines, "
                                  "isolated on a plain pure white background, "
                                  "exactly ONE single character"},
    "colación":        {"id": 990004, "nivel": "escuela",
                        "accion": "ONE single cookie and ONE single piece of "
                                  "fruit side by side, a small snack"},
    "tianguis":        {"id": 990005, "nivel": "comidas",
                        "accion": "ONE single simple wooden market crate with "
                                  "three fruits inside, small and centered, "
                                  "large empty white margins all around, "
                                  "no stall, no table, no people"},
}


REF_DIR = os.path.join(RAIZ, "tools", "referencias")


def subir_referencia(ruta):
    """Sube una imagen de referencia a ComfyUI (necesario para LoadImage)."""
    nombre = os.path.basename(ruta)
    binario = open(ruta, "rb").read()
    limite = "----pictoamigosReferencia"
    cuerpo = (f"--{limite}\r\n"
              f'Content-Disposition: form-data; name="image"; filename="{nombre}"\r\n'
              f"Content-Type: image/jpeg\r\n\r\n").encode("utf-8") + binario + \
             f"\r\n--{limite}--\r\n".encode("utf-8")
    req = urllib.request.Request(
        _esc.COMFY + "/upload/image", data=cuerpo,
        headers={"Content-Type": f"multipart/form-data; boundary={limite}"})
    r = json.loads(urllib.request.urlopen(req, timeout=180).read())
    return r.get("name") or nombre


def _enviar(flujo, palabra, datos):
    """Manda el flujo a ComfyUI y devuelve (bytes del PNG, segundos)."""
    try:
        r = _esc._post("/prompt", {"prompt": flujo, "client_id": "pictoamigos-ia"})
    except Exception as e:
        # urllib lanza HTTPError SIN cuerpo; lo leemos aquí para saber QUÉ
        # nodo ha fallado (el400 de ComfyUI lo trae dentro).
        cuerpo = ""
        if hasattr(e, "read"):
            try: cuerpo = e.read().decode("utf-8", "replace")[:2000]
            except Exception: pass
        raise RuntimeError(f"{e} -> {cuerpo}")
    pid = r.get("prompt_id")
    if not pid:
        raise RuntimeError(json.dumps(r.get("node_errors") or r)[:400])

    t0 = time.time()
    for _ in range(120):                       # máximo6 min
        time.sleep(3)
        try:
            hist = _esc._get("/history/" + pid)
        except Exception:
            continue
        if pid not in hist:
            continue
        est = hist[pid].get("status", {})
        if est.get("completed") or hist[pid].get("outputs"):
            for salida in hist[pid].get("outputs", {}).values():
                for img in salida.get("images", []):
                    q = urllib.parse.urlencode({
                        "filename": img["filename"],
                        "subfolder": img.get("subfolder", ""),
                        "type": img.get("type", "output")})
                    datos_png = urllib.request.urlopen(
                        _esc.COMFY + "/view?" + q, timeout=120).read()
                    return datos_png, time.time() - t0
        if est.get("status_str") == "error":
            raise RuntimeError(json.dumps(est)[:400])
    raise TimeoutError("sin respuesta en6 min")


def generar_picto(palabra, datos):
    """Genera el PNG del picto y devuelve (bytes, segundos)."""
    texto = ESTILO.format(accion=datos["accion"])

    if datos.get("ref"):
        # --- IMAGEN DE REFERENCIA (img2img) ---
        # La Catrina de Posada (dominio público) aporta la ESTRUCTURA y el
        # mismo número de líneas; el prompt empuja al estilo plano de la app.
        # denoise0.50: conserva el dibujo original y deja que el prompt lo
        # convierta en pictograma. Sin IPAdapter en este ComfyUI, el img2img
        # es la vía (LoadImage -> VAEEncode -> KSampler).
        nombre_ref = subir_referencia(os.path.join(REF_DIR, datos["ref"]))
        flujo = {
            "1": {"class_type": "CheckpointLoaderSimple",
                  "inputs": {"ckpt_name": _esc.MODELO}},
            "10": {"class_type": "LoadImage",
                   "inputs": {"image": nombre_ref}},
            "11": {"class_type": "ImageScale",
                   "inputs": {"width": ANCHO, "height": ALTO,
                              "upscale_method": "lanczos", "crop": "disabled",
                              "image": ["10", 0]}},
            "2": {"class_type": "CLIPTextEncode",
                  "inputs": {"text": texto, "clip": ["1", 1]}},
            "3": {"class_type": "CLIPTextEncode",
                  "inputs": {"text": NEGETIVO, "clip": ["1", 1]}},
            "14": {"class_type": "VAEEncode",
                   "inputs": {"pixels": ["11", 0], "vae": ["1", 2]}},
            "5": {"class_type": "KSampler",
              "inputs": {"seed": random.randint(0, 2 ** 31), "steps": PASOS,
                         "cfg": CFG, "sampler_name": "dpmpp_2m",
                         "scheduler": "karras",
                         "denoise": datos.get("denoise", 1.0),
                         "model": ["1", 0], "positive": ["2", 0],
                         "negative": ["3", 0],
                         "latent_image": ["14", 0]}},
        "6": {"class_type": "VAEDecode",
              "inputs": {"samples": ["5", 0], "vae": ["1", 2]}},
        "7": {"class_type": "SaveImage",
              "inputs": {"filename_prefix": f"picto-ia-{palabra}",
                         "images": ["6", 0]}},
        }
        return _enviar(flujo, palabra, datos)

    flujo = {
        "1": {"class_type": "CheckpointLoaderSimple",
              "inputs": {"ckpt_name": _esc.MODELO}},
        "2": {"class_type": "CLIPTextEncode",
              "inputs": {"text": texto, "clip": ["1", 1]}},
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
              "inputs": {"filename_prefix": f"picto-ia-{palabra}",
                         "images": ["6", 0]}},
    }
    return _enviar(flujo, palabra, datos)



def publicar(palabra, datos_png, id_picto):
    """Fondo blanco puro + recorte a300×300 en pictos/{id}_300.webp."""
    import io
    im = Image.open(io.BytesIO(datos_png)).convert("RGB")
    im = _esc.a_blanco(im, umbral=48)          # blanco puro, como ARASAAC
    # Recorte cuadrado centrado: así no queda la caja apaisada de SDXL
    lado = min(im.size)
    izq = (im.width - lado) // 2
    arr = (im.height - lado) // 2
    im = im.crop((izq, arr, izq + lado, arr + lado)).resize((300, 300), Image.LANCZOS)
    # UnsharpMask: al pasar de1024 a300 px se pierde el detalle fino (dientes
    # del peine, trazos de la calavera). Este filtro lo recupera sin ruido.
    im = im.filter(ImageFilter.UnsharpMask(radius=1.3, percent=120, threshold=3))
    destino = os.path.join(SALIDA, f"{id_picto}_300.webp")
    im.save(destino, "WEBP", quality=90, method=6)
    return destino, os.path.getsize(destino)


def main():
    ap = argparse.ArgumentParser(description="Genera con IA los pictos que ARASAAC no tiene")
    ap.add_argument("--lista", action="store_true", help="solo imprime qué falta")
    ap.add_argument("--todo", action="store_true", help="regenera todos")
    ap.add_argument("--sin-referencia", action="store_true",
                    help="genera con txt2img (sin la imagen de referencia)")
    ap.add_argument("--denoise", type=float, default=None, metavar="0-1",
                    help="fuerza el denoise del img2img (por defecto el de la "
                         "palabra;0 = casi idéntico a la referencia,1 = solo "
                         "el prompt)")
    for palabra in PICTOS_IA:
        ap.add_argument(f"--{palabra.replace(' ', '-')}", action="store_true",
                        help=f"genera solo «{palabra}»")
    args = ap.parse_args()

    _esc.comprobar_comfy()
    _esc.comprobar_modelo()

    # argparse convierte «--agua-de-sabor» en el atributo agua_de_sabor
    elegidas = [p for p in PICTOS_IA
                if getattr(args, p.replace(" ", "_"), False)]
    if not args.todo and not elegidas:
        elegidas = [p for p in PICTOS_IA
                    if not os.path.exists(os.path.join(SALIDA, f"{PICTOS_IA[p]['id']}_300.webp"))]

    if args.lista:
        for p, d in PICTOS_IA.items():
            existe = os.path.exists(os.path.join(SALIDA, f"{d['id']}_300.webp"))
            print(f"  {p:18} id={d['id']}  nivel={d['nivel']:10} "
                  f"{'✓ generado' if existe else '— falta'}")
        return 0

    if not elegidas:
        print("No falta nada: todos los pictos de IA ya están generados.")
        return 0

    for palabra in elegidas:
        datos = dict(PICTOS_IA[palabra])
        if args.denoise is not None:
            datos["denoise"] = args.denoise
        if args.sin_referencia:
            datos.pop("ref", None)
        print(f"→ {palabra} (id {datos['id']}) …", flush=True)
        try:
            png, segs = generar_picto(palabra, datos)
            destino, kb = publicar(palabra, png, datos["id"])
            print(f"   ✓ {os.path.basename(destino)} · {kb/1024:.0f} KB · {segs:.0f} s")
        except Exception as e:
            print(f"   ✗ {type(e).__name__}: {str(e)[:200]}")
            return 1

    print("\nSiguiente paso (a mano):")
    print("  1. js/data/pictos.js  -> añadir  \"palabra\": 9900xx")
    print("  2. el nivel correspondiente -> añadir la palabra a `palabras`")
    print("  3. python3 tools/generar-audios.py --motor piper --solo \"a,b,c\"")
    print("     y registrar cada una en js/data/sonidos.js")
    return 0


if __name__ == "__main__":
    sys.exit(main())
