#!/usr/bin/env python3
"""Genera js/data/fonemas.js — los tokens de fonemas de KittenTTS2 para cada
texto que la app sabe hablar.

SECCIÓN: GENERADOR-DE-FONEMAS  (Fase E1a de la Fase E «Voz sin189 MB de MP3»)
----------------------------------------------------------------------------
Por qué existe: KittenTTS2 Nano int4 · Sofia (Apache-2.0) va a ser el motor de
voz LOCAL de la app (~10,4 MB en vez de189 MB de MP3). El modelo NO fonetiza
en el dispositivo: el español lo hace espeak-ng (es-419) y esa librería C no
queremos cargarla ni en WebKit ni en Android. Así que los fonemas se
PRECALCULAN aquí, una sola vez, y en la app solo quedan estos tokens.

Qué escribe:  window.FONEMAS = { "<texto>": [[ids…], …], … }   (un array de
chunks por texto; los textos largos (>350 fonemas) los parte el frontend en
varios, igual que al generar). La FUENTE son los vocabularios (pictos,
   cuerpo, niveles, medio, catálogo), NOMBRES_ABECEDARIO + fonemas.js + los literales de js/ —
   NO sonidos.js: desde la E3 ese mapa está vacío y usarlo como fuente
   borraría los fonemas (ver textos_de_vocabulario).

PORTADORES (v0.3.27): las letras y palabras de UNA sílaba se sintetizan mal
aisladas (el modelo alucina una consonante: «a» → «ma», «ka» → «ja»…) pero
bien dentro de una frase corta con pausa. Para ellas se guardan los tokens de
una frase portadora — «la letra... X» (letras) o «dime... X» (palabras) — y se
añade su texto a `window.PORTADORES`. La app (voz.rs::recorte_portador) y la
web (voz-worker.js::recortePortador) recortan el último bloque de habla tras
la pausa y reproducen solo X. Las de DOS sílabas (efe, erre, casa…) suenan
bien aisladas y NO se portan. Ver es_portador()/texto_portador().

CONTRATO EXACTO con el modelo (para quien porte esto a Rust/WASM — leído de
kittenml/kittentts2_tiny/model.py, hay que reproducirlo AL PIE DE LA LETRA):
  1. Fonemas: frontend v1 con ESPEAK_VOICE["es"] = "es-419" (español de
     México; el valor por defecto es "es", España — NO usarlo).
  2. Tokens por chunk:  [0] + [vocab[c] for c en fonemas] + [10, 0]
     (10 = END_TOKEN; "(" y ")" se mapean a ","; lo que no esté en vocab ya
     lo ha eliminado el frontend).
  3. ONNX (kitten_tts_2_nano_es_int4.onnx, opset21 → onnxruntime ≥1.20):
       entradas: input_ids int64 [1,L] · style float32 [1,256] · speed [1]
       salidas:  wav float32 · dur int64
  4. style = voices_es.npz["sofia"] (float32 (510,256)) → fila
     min(len(tokens)-1, 509)  [si solo se empaqueta Sofia, extraer esa
     matriz a un .bin crudo de510*256*4 = 522 KB].
  5. Post: clip a [-1,1]; recortar lead/trail usando dur
     (muestras-por-frame = len(wav)/sum(dur)); fades de ~5 ms (min(120,
     len//8)); GAP_S = 0.15 s entre chunks.
     ⚠ DESVIACIÓN NUESTRA (a propósito y medida): la app NO recorta por `dur`.
     En «azul» `dur[0]` =475 ms de silencio pero la «a» empieza a338 ms → ese
     recorte se comía la primera letra (el94 % de138 palabras salía recortado).
     El postproceso real mide la ENERGÍA (`limite_habla` en src-tauri/src/voz.rs
     y en js/voz-worker.js, espejo exacto), corta solo silencio con30 ms de margen
     y además normaliza el nivel al de Piper (−15,5 dB). Ver DOCUMENTACION.
  6. Sample rate: 24000 Hz.

Uso:
    uv run --with kittenml python tools/fonemas.py            # escribe el fichero
    uv run --with kittenml python tools/fonemas.py --solo "hola, ¿cómo estás?"
    uv run --with kittenml python tools/fonemas.py --salida /tmp/fonemas.js

Requisitos: `uv` (o un venv con `pip install kittenml`); kittenml trae
onnxruntime, phonemizer y espeakng-loader (espeak-ng con datos, sin instalar
nada en el sistema). La primera ejecución baja los ~60 MB del modelo desde
HuggingFace; después usa la caché (~/.cache/huggingface).
"""

import argparse
import glob
import json
import os
import re
import sys
import time

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SONIDOS = os.path.join(RAIZ, "js", "data", "sonidos.js")
SALIDA = os.path.join(RAIZ, "js", "data", "fonemas.js")

# Nombres que habla la pantalla ABECEDARIO (js/screens.js). No están en los
# niveles/catálogo (o solo algunos por casualidad: «de», «jota», «ese»…) →
# sin esta lista, letras como «be», «efe», «hache»… se quedaban SIN VOZ.
NOMBRES_ABECEDARIO = (
    "a", "be", "ce", "de", "e", "efe", "ge", "hache", "i", "jota", "ka",
    "ele", "eme", "ene", "eñe", "o", "pe", "cu", "erre", "ese", "te", "u",
    "uve", "uve doble", "equis", "ye", "zeta",
)

# Letras que usan PORTADOR (ver cabecera). Las 15 de una sílaba que se
# probaron: sin portador el modelo alucina consonante inicial; con «la letra... X»
# y el recorte del último bloque suenan bien. Las demás (efe, hache, erre…) ya
# suenan bien aisladas.
LETRAS_PORTADOR = (
    "a", "be", "ce", "de", "e", "ge", "i", "ka", "pe", "cu", "te", "u",
    "uve", "ye", "o",
)

# Palabras de una sílaba que suenan MEJOR sin portador (validado de oído en
# v0.3.27): «dar» y «diez» ya se dicen bien aisladas y el portador las empeoraba.
SIN_PORTADOR = {"dar", "diez"}

# Ajustes de fonemas por palabra validados de oído (v0.3.27) — se aplican a la
# cola de la palabra dentro de "dime... X" (la lista sustituye los fonemas de
# la palabra; el portador sigue siendo "dime... X"):
#   · cruz: la vibrante simple /ɾ/ (125) se perdía y sonaba «cuz» → r múltiple
#     doble [60, 60] → [k, r, r, ˈ, u, s].
#   · tres: /tɾ/ salía «te-res» (con acento entre la t y la r) → vibrante
#     múltiple (60) en vez de /ɾ/ (125) → [t, r, ˈ, e, s].
#   · no: el acento inicial en n+o hacía que sonara «eno» → sin acento (156)
#     → [n, o].
PALABRAS_AJUSTE = {
    "cruz": [53, 60, 60, 156, 63, 61],
    "tres": [62, 60, 156, 47, 61],
    "no": [56, 57],
}

REPO = "KittenML/kitten-tts-2-nano"
ESPEAK_MX = "es-419"          # español de México (el default de kittenml es "es")
END_TOKEN = 10                # kittenml/kittentts2_tiny/model.py: END_TOKEN = 10


def cargar_frontend():
    """Frontend v1 con la voz es-419 de espeak-ng, como en la batería de la
    otra sesión (así los MP3 ya generados y estos tokens coinciden)."""
    from huggingface_hub import snapshot_download
    from kittenml.kittentts2_tiny.frontend import Frontend, phonemize_v1

    # ANTES de la primera llamada: get_g2p memoriza el g2p con su voz.
    phonemize_v1.ESPEAK_VOICE["es"] = ESPEAK_MX
    phonemize_v1._CACHE.clear()

    snap = snapshot_download(REPO)
    with open(os.path.join(snap, "vocab.json"), encoding="utf-8") as f:
        vocab = json.load(f)
    return Frontend("v1", vocab, os.path.join(snap, "g2p")), vocab


def tokens_de(fonemas, vocab):
    """model.py::_tokens — el contrato exacto de la app."""
    ids = []
    for c in fonemas:
        if c in vocab:
            ids.append(vocab[c])
        elif c in "()":
            ids.append(vocab[","])
    return [0] + ids + [END_TOKEN, 0]


_FUERTES = set("aeoáéó")
_DEBILES = set("iuüíú")


def silabas(texto):
    """Nº de sílabas ESTIMADO (heurística): grupos de vocales; dentro de un
    grupo es diptongo si una es débil (i/u/ü) y ninguna lleva tilde (í/ú).
    No es un silabeo exacto; sirve para detectar las palabras de UNA sílaba
    (las que el modelo pronuncia mal aisladas). Si una bisílaba dudosa entra
    en la lista, el portador no la empeora (la dice igual y se recorta)."""
    n = 0
    for g in re.findall(r"[aeiouáéíóúü]+", texto.lower()):
        i = 0
        while i < len(g):
            n += 1
            if i + 1 < len(g):
                a, b = g[i], g[i + 1]
                if (a in _DEBILES or b in _DEBILES) and a not in "íú" and b not in "íú":
                    i += 2
                    if i < len(g) and g[i] in _DEBILES:      # triptongo
                        i += 1
                    continue
            i += 1
    return n


def es_portador(texto):
    """¿El texto se sintetiza con frase portadora + recorte?
    · letras de una sílaba (LETRAS_PORTADOR) → «la letra... X»;
    · palabras de una sílaba del vocabulario → «dime... X».
    Se excluyen las letras de dos sílabas (ya suenan bien), las siglas (2+
    mayúsculas: espeak las deletrea), lo que no sea solo letras españolas
    (signos, dígitos, diacríticos extranjeros) y la «y» conjunción (sin
    vocal: se porta igual, suena «i»)."""
    if texto in LETRAS_PORTADOR:
        return True
    if texto in NOMBRES_ABECEDARIO:
        return False
    if texto.lower() in SIN_PORTADOR:
        return False
    if texto == "y":
        return True
    if not re.fullmatch(r"[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+", texto):
        return False
    if sum(1 for c in texto if c.isupper()) > 1:
        return False
    return silabas(texto) == 1


def texto_portador(texto):
    """La frase que se sintetiza para un texto portador.
    Las letras también llevan PUNTOS SUSPENSIVOS (v0.3.27/0.3.28): con coma la
    pausa de «la letra, ce» era de solo 30 ms (el preludio de la /s/ se la
    comía) y el corte se remontaba hasta «tra» → sonaba «tra ce»; con «...» la
    pausa es de ~240 ms y separa la letra a cualquier velocidad (comprobado
    0,8–1,2×; con coma fallaban ce/ge/be)."""
    return f"la letra... {texto}" if texto in LETRAS_PORTADOR else f"dime... {texto}"


def textos_de_vocabulario():
    """TODO lo que la app puede hablar: la unión de todas las fuentes.

    OJO (E3): ya NO se usa sonidos.js como fuente — está vacío a propósito
    (sin MP3) y regenerar desde él BORRARÍA los fonemas y dejaría la app
    muda. Fuentes: los mapas con id (pictos, cuerpo, medio, catálogo), las
    listas `palabras:` de los niveles, las claves de sonidos.js (excepciones
    E2), los textos que ya traía fonemas.js (nunca se pierde ninguno) y los
    literales que la app habla desde js/*.js.
    """
    textos = set()

    def mapa_ids(ruta):
        if not os.path.exists(ruta):
            return
        txt = open(ruta, encoding="utf-8").read()
        for m in re.finditer(r'"((?:[^"\\]|\\.)+)"\s*:\s*\d+', txt):
            textos.add(m.group(1))

    def listas_palabras(ruta):
        if not os.path.exists(ruta):
            return
        txt = open(ruta, encoding="utf-8").read()
        for bloque in re.finditer(r'palabras:\s*\[([^\]]*)\]', txt):
            for m in re.finditer(r'"((?:[^"\\]|\\.)+)"', bloque.group(1)):
                textos.add(m.group(1))

    base = os.path.join(RAIZ, "js", "data")
    for fich in ("pictos.js", "cuerpo.js", "catalogo.js", "niveles-medio.js"):
        mapa_ids(os.path.join(base, fich))
    for fich in ("niveles.js", "niveles-medio.js", "cuerpo.js"):
        listas_palabras(os.path.join(base, fich))

    # claves de sonidos.js (hoy vacío; en E2, las excepciones)
    if os.path.exists(SONIDOS):
        txt = open(SONIDOS, encoding="utf-8").read()
        for m in re.finditer(r'"((?:[^"\\]|\\.)+)"\s*:\s*"[^"]+\.mp3"', txt):
            textos.add(m.group(1))

    # lo que ya tiene fonemas: NUNCA se pierde un texto
    if os.path.exists(SALIDA):
        txt = open(SALIDA, encoding="utf-8").read()
        for m in re.finditer(r'"((?:[^"\\]|\\.)+)"\s*:\s*\[\[', txt):
            textos.add(m.group(1))

    # literales que la app habla (Voz.hablar("…"))
    for fich in glob.glob(os.path.join(RAIZ, "js", "*.js")):
        if os.path.abspath(fich) == os.path.abspath(SALIDA):
            continue
        txt = open(fich, encoding="utf-8").read()
        for m in re.finditer(r'Voz\.hablar\("([^"]{1,80})"\)', txt):
            textos.add(m.group(1))
        for m in re.finditer(r'Voz\.hablarSecuencia\(\[([^\]]{1,400})\]', txt):
            for w in re.findall(r'"([^"]{1,80})"', m.group(1)):
                textos.add(w)
        # SECCIÓN: BIENVENIDA — el listado COMPLETO de frases de arranque, que
        # en el código se eligen con un índice aleatorio (así que no aparecen
        # como literal de hablar()). Fuente: js/audio.js → FRASES_BIENVENIDA.
        for m in re.finditer(r'FRASES_BIENVENIDA\s*=\s*\[([^\]]*)\]', txt, re.S):
            for w in re.findall(r'"([^"]{1,80})"', m.group(1)):
                textos.add(w)

    # Nombres de las letras del Abecedario (se hablan al tocar cada letra).
    textos.update(NOMBRES_ABECEDARIO)

    # Basura de los regex de escapado (p. ej. una clave "\"" que se cuela
    # desde el catálogo): una palabra NUNCA lleva barra invertida y nadie va
    # a hablarla. Sin este filtro, cada regeneración añade una entrada-ruido.
    return sorted(t for t in textos if "\\" not in t)


def main():
    ap = argparse.ArgumentParser(description="Genera js/data/fonemas.js (Fase E1a)")
    ap.add_argument("--solo", metavar="TEXTOS",
                    help="no escribe nada: muestra fonemas y tokens de estos textos "
                         "(separados por comas)")
    ap.add_argument("--salida", default=SALIDA, help="ruta de salida")
    args = ap.parse_args()

    t0 = time.time()
    print("Cargando frontend (espeak-ng " + ESPEAK_MX + ")…")
    frontend, vocab = cargar_frontend()

    if args.solo:
        for texto in [t.strip() for t in args.solo.split(",") if t.strip()]:
            chunks, rep = frontend(texto, "es")
            print(f"\n  texto:    {texto!r}")
            print(f"  fonemas:  {rep.phonemes}")
            print(f"  chunks:   {len(chunks)}")
            for i, c in enumerate(chunks):
                print(f"    [{i}] {c!r} -> {tokens_de(c, vocab)}")
        return 0

    textos = textos_de_vocabulario()
    print(f"Textos a fonematizar: {len(textos)}")

    # Guardián: lo que YA tenía fonemas no puede perderlos (regresión = error).
    anteriores = set()
    if os.path.exists(SALIDA):
        anteriores = set(re.findall(
            r'"((?:[^"\\]|\\.)+)"\s*:\s*\[\[',
            open(SALIDA, encoding="utf-8").read()))

    fonemas = {}
    vacios = []
    portadores = []
    por_chunk = 0
    total_tokens = 0
    for i, texto in enumerate(textos, 1):
        try:
            portador = es_portador(texto)
            trad = texto_portador(texto) if portador else texto
            chunks, _rep = frontend(trad, "es")
        except Exception as e:                      # espeak no debería fallar
            vacios.append((texto, str(e)[:80]))
            continue
        lista = [tokens_de(c, vocab) for c in chunks if c]
        if not lista:
            vacios.append((texto, "sin fonemas"))
            continue
        if portador:
            portadores.append(texto)
            if len(lista) != 1:
                print(f"  ⚠ portador en {len(lista)} chunks: {texto!r} ({trad!r})",
                      file=sys.stderr)
            clave = texto.lower()
            cola_aj = PALABRAS_AJUSTE.get(clave)
            if cola_aj is not None and len(lista) == 1:
                # sustituir la cola de la palabra por la validada de oído
                cp, _ = frontend(clave, "es")
                cols = [tokens_de(c, vocab)[1:-2] for c in cp if c]
                if len(cols) == 1:
                    k = len(cols[0])
                    lista[0] = lista[0][:len(lista[0]) - 2 - k] + list(cola_aj) + [10, 0]
                else:
                    print(f"  ⚠ no se pudo aplicar el ajuste a {texto!r}",
                          file=sys.stderr)
        fonemas[texto] = lista
        por_chunk += len(lista)
        total_tokens += sum(len(t) for t in lista)
        if i % 3000 == 0:
            print(f"  {i}/{len(textos)}… ({time.time()-t0:.0f}s)")

    if vacios:
        perdidos = [(t, m) for t, m in vacios if t in anteriores]
        if perdidos:
            print(f"\n✗ {len(perdidos)} textos QUE ANTES SÍ tenían fonemas "
                  "y ahora no (regresión):", file=sys.stderr)
            for t, motivo in perdidos[:20]:
                print(f"   · {t!r}: {motivo}", file=sys.stderr)
            return 1
        # Textos nuevos que espeak no puede fonematizar (símbolos sueltos…):
        # no son pronunciables y nunca tuvieron fonemas → se omiten.
        print(f"\n⚠ {len(vacios)} textos nuevos sin fonemas "
              "(se omiten, no eran pronunciables):", file=sys.stderr)
        for t, motivo in vacios[:20]:
            print(f"   · {t!r}: {motivo}", file=sys.stderr)

    cuerpo = json.dumps(fonemas, ensure_ascii=False, separators=(",", ":"))
    cabecera = (
        "/* ============================================================================\n"
        "   SECCIÓN: GENERADOR-DE-FONEMAS  (js/data/fonemas.js — GENERADO, NO EDITAR)\n"
        "   ---------------------------------------------------------------------------\n"
        "   Tokens de fonemas de KittenTTS2 Nano es int4 · Sofia para cada texto de\n"
        "   sonidos.js. Lo escribe tools/fonemas.py (Fase E1a); regenerar con:\n"
        "       uv run --with kittenml python tools/fonemas.py\n"
        "   Fonemas con espeak-ng es-419 (español de México). El contrato completo\n"
        "   con el modelo (tokens, estilo, recortes, pausa entre chunks) está en la\n"
        "   cabecera de esa herramienta. NO va en index.html: la app lo carga bajo\n"
        "   demanda cuando el origen de la voz es «Voz local».\n"
        "   Licencia de los pesos: Apache-2.0 (KittenML) — ver Créditos.\n"
        "   ========================================================================== */\n"
        "window.FONEMAS = " + cuerpo + ";\n"
    )
    portadores.sort()
    cuerpo_port = json.dumps(portadores, ensure_ascii=False, separators=(",", ":"))
    cola = (
        "\n/* v0.3.27: textos con PORTADOR (ver la cabecera y tools/fonemas.py).\n"
        "   La app y el worker les aplican recorte_portador/recortePortador:\n"
        "   reproducen solo el ultimo bloque de habla tras la pausa. */\n"
        "window.PORTADORES = " + cuerpo_port + ";\n"
    )
    with open(args.salida, "w", encoding="utf-8") as f:
        f.write(cabecera + cola)

    kb = len(cabecera.encode("utf-8")) / 1024
    print(f"\nListo: {len(fonemas)} textos ({len(portadores)} con portador) · "
          f"{por_chunk} chunks · {total_tokens} tokens · {kb:.0f} KB · "
          f"{time.time()-t0:.0f}s")
    print(f"Fichero: {args.salida}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
