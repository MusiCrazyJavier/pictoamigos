#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
SECCIÓN: NIVELES-ARASAAC  (tools/niveles-arasaac.py)
---------------------------------------------------------------------------
Qué hace: decide QUÉ pictogramas pertenecen a cada nivel de contenido
(Básico / Medio / Avanzado) y escribe los ficheros que usa la app:

  js/data/niveles-medio.js  -> window.PICTOS_MEDIO (palabra -> ID) y
                               window.NIVELES_MEDIO (niveles nuevos del HOME)
  js/data/catalogo.js       -> window.CATALOGO (palabra -> ID) del resto del
                               catálogo, para el buscador del nivel Avanzado
  tools/audios-nuevos.txt   -> palabras del nivel Medio que aún no tienen MP3
                               (se las come tools/generar-audios.py --desde-fichero)
  tools/relevancia.json     -> auditoría: por qué cada palabra entró o no en Medio

De dónde saca los datos: `pictos/nombres.jsonl` (palabra, categorías y marca CAA
de cada ID, cosechada con tools/catalogo-arasaac.py).

CÓMO ELIGE "LAS MÁS RELEVANTES" (nivel Medio) — suma puntos:
  +8  ARASAAC lo marca dentro de su «core vocabulary» (su vocabulario esencial)
  +4  ARASAAC lo marca como pictograma útil para CAA (campo aac)
  +6..+2  está en la lista de frecuencia del español (más arriba = más puntos)
  +2  su categoría es de las útiles para un niño (familia, comida, ropa, verbos…)
  +1  es una palabra suelta, +1 si es corta
Y resta puntos a lo que estorba en un tablero de comunicación:
  -8  categorías para adults/temas sensibles (armas, drogas, anatomía, sexualidad:
      el cuerpo ya vive en la sección restringida que activa un adulto)
  -5  acrónimos, códigos o texto con números
  -3  frases de más de cuatro palabras
  -2  palabras larguísimas o categorías raras (banderas, piezas de ajedrez…)
Empatares: gana la palabra más frecuente; si sigue empatada, el ID más bajo.

El nivel Básico NO se toca: son los niveles y palabras que ya trae la app
(js/data/pictos.js, cuerpo.js, frases.js). Esas palabras se excluyen de Medio y
de Avanzado para no duplicar.

Uso:
    python3 tools/niveles-arasaac.py                     # lote de 2000 audios
    python3 tools/niveles-arasaac.py --lote 2500 --tableros 16
    python3 tools/niveles-arasaac.py --simulacion        # no escribe nada, solo informa

Después:
    python3 tools/generar-audios.py --motor piper --sin-borrar --desde-fichero tools/audios-nuevos.txt
y subir CACHE_VERSION en sw.js.
"""

import argparse
import json
import os
import re
import unicodedata
import urllib.request

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NOMBRES = os.path.join(RAIZ, "pictos", "nombres.jsonl")
SAL_NIVELES = os.path.join(RAIZ, "js", "data", "niveles-medio.js")
SAL_CATALOGO = os.path.join(RAIZ, "js", "data", "catalogo.js")
SAL_AUDIOS = os.path.join(RAIZ, "tools", "audios-nuevos.txt")
SAL_AUDITORIA = os.path.join(RAIZ, "tools", "relevancia.json")
FREC_URL = ("https://raw.githubusercontent.com/frekwencja/most-common-words-multilingual/"
            "main/data/wordfrequency.info/es.txt")
FREC_CACHE = os.path.join(os.environ.get("TEMP", "/tmp"), "frecuencia-es.txt")

COLORES = ["#FDECEC", "#FFF4E0", "#E9F2FF", "#F0ECFF", "#E7F7F1", "#FFF0E6",
           "#FDF2E9", "#EAF6FF", "#F3EFFA", "#E9F5FF", "#F6F0E4", "#EAFaf1"]

# Categorías de ARASAAC (en inglés) traducidas a un nombre de tablero en español.
# Se prueba en orden: la primera categoría que coincida manda.
GRUPOS = [
    ("Verbos", ["usual verb", "verb", "action verb"]),
    ("Sentimientos", ["feeling", "emotion", "qualifying adjective", "personality trait"]),
    ("Comunicación", ["core vocabulary-communication", "communication", "question word",
                      "conjunction", "preposition", "determiner", "pronoun"]),
    ("Casa", ["furniture", "household", "kitchen", "cleaning", "house", "garden",
              "core vocabulary-object"]),
    ("Comidas y bebidas", ["cookery", "gastronomy", "food", "fruit", "vegetable",
                           "drink", "condiment", "core vocabulary-feeding", "dairy",
                           "meat", "breakfast", "dessert"]),
    ("Ropa y aseo", ["clothes", "fashion", "footwear", "accessory", "cosmetic",
                     "hygiene", "toiletries"]),
    ("Escuela y juegos", ["school", "education", "stationery", "toy", "game", "sport",
                          "musical instrument", "play"]),
    ("Animales", ["animal", "mammal", "bird", "fish", "insect", "reptile", "pet",
                  "farm animal", "wild animal", "sea animal"]),
    ("Transporte y ciudad", ["land transport", "water transport", "air transport",
                             "vehicle", "building", "city", "street", "shop",
                             "professional", "work tool"]),
    ("Naturaleza", ["plant", "tree", "flower", "weather", "geography", "nature",
                    "mineral", "sky", "season", "time unit"]),
    ("Cuerpo y salud", ["health", "medicine", "illness", "symptom", "doctor",
                        "hospital ward", "dental", "first aid", "nursing"]),
    ("Números y medidas", ["number", "quantity", "measure", "weight", "money",
                           "shape", "colour", "color"]),
    ("Cosas del día a día", ["core vocabulary", "object", "tool", "material",
                             "container", "electrical appliance", "electronic device",
                             "communication device"]),
]

# Categorías que NO deben salir en los niveles que ve un niño sin supervisión:
# el cuerpo y la salud íntima ya viven en la sección restringida («Mi cuerpo»),
# y armas/drogas/etc. sencillamente no van en un tablero de comunicación infantil.
PROHIBIDAS = [
    "human anatomy", "part of the body", "anatomy", "skeleton", "organ",
    "sexual", "reproduction", "contraception", "menstruat", "pregnan",
    "weapon", "gun", "knife", "drug", "alcohol", "tobacco", "smok", "gambl",
    "crime", "prison", "death", "funeral", "corpse", "suicide", "war",
    "pornograph", "nude", "underwear", "breast", "genital", "toilet",
]
# Categorías que restan puntos (no son prohibidas, pero raras en AAC infantil).
RARAS = ["flag", "chess", "heraldry", "coat of arms", "currency", "extinct",
         "dinosaur", "mineral", "chemical", "physics", "mathematics", "religion",
         "signaling system", "railway", "machine part", "computer programming"]

ACRONIMO = re.compile(r"^(?:[AÑCGÚÍÓÚÁÉÍÓÚ]{2,6}|\d+[A-Z]?)$")
MALOS_CARS = re.compile(r"[^a-záéíóúüñ¿?¡!'+\-\sàòèâêîôûäëïöüç]", re.I)

# Erratas que ARASAAC tiene en el campo `name` (pictos/nombres.jsonl). Se arreglan
# aquí, por ID, en vez de editar nombres.jsonl: ese fichero se vuelve a bajar con
# tools/catalogo-arasaac.py y los cambios a mano se perderían.
#   3420   se llama ":"  -> nadie lo escribe en el buscador y Piper no lo pronuncia
#   6193   publicado como "`psicomotricidad" (acento grave de más)
#   39365  es la hora 23:15 y aparece como "23:!5h" (la tecla ! por el 1)
# 3113: ARASAAC lo llama «yuyo» (voz rioplatense); en español de México la
# tarjeta dice «hierba» — sinónimo OFICIAL del propio picto. No se renombran
# los ids (regla del AGENTS), solo la palabra que se enseña.
CORREGIDOS = {3420: "dos puntos", 6193: "aula de psicomotricidad", 39365: "23:15h",
              3113: "hierba"}


def norm(t):
    t = unicodedata.normalize("NFD", str(t).lower().strip())
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    return re.sub(r"\s+", " ", t).strip()


def arreglar_nombres(filas):
    """Corrige las erratas de ARASAAC y tira los nombres que no dicen nada.

    Devuelve (corregidas, tiradas). Un nombre sin ni una letra ni un dígito no se
    puede escribir en el buscador ni pronunciar con Piper, así que no tiene
    sentido meterlo en los niveles que ve un niño.
    """
    corregidas = tiradas = 0
    for f in filas:
        if f["id"] in CORREGIDOS and f["palabra"] != CORREGIDOS[f["id"]]:
            f["palabra"] = CORREGIDOS[f["id"]]
            corregidas += 1
        if not any(c.isalnum() for c in str(f["palabra"])):
            f["palabra"] = ""
            tiradas += 1
    return corregidas, tiradas


def leer_claves_js(ruta, variable):
    """Devuelve las claves del objeto JS `window.VARIABLE = { ... }` (sin JSON estricto)."""
    if not os.path.exists(ruta):
        return []
    texto = open(ruta, encoding="utf-8").read()
    try:
        trozo = texto.split(f"window.{variable}", 1)[1]
    except IndexError:
        return []
    return re.findall(r'"((?:[^"\\]|\\.)+)"\s*:', trozo)


def palabras_basicas():
    """Todo lo que la app ya enseña hoy (nivel Básico): no se repite en Medio/Avanzado."""
    claves = []
    claves += leer_claves_js(os.path.join(RAIZ, "js", "data", "pictos.js"), "PICTOS")
    for nombre, ruta in [("cuerpo", os.path.join(RAIZ, "js", "data", "cuerpo.js")),
                         ("niveles", os.path.join(RAIZ, "js", "data", "niveles.js"))]:
        if not os.path.exists(ruta):
            continue
        texto = open(ruta, encoding="utf-8").read()
        claves += re.findall(r't:\s*"([^"]+)"', texto)          # cuerpo.js usa {t: "…"}
        for bloque in re.findall(r'palabras:\s*\[(.*?)\]', texto, re.S):
            claves += re.findall(r'"([^"]+)"', bloque)          # niveles.js: palabras: ["…"]
    frases = os.path.join(RAIZ, "js", "data", "frases.js")
    if os.path.exists(frases):
        texto = open(frases, encoding="utf-8").read()
        for bloque in re.finditer(r'id:\s*"f\d+"[^{}]*?palabras:\s*\[(.*?)\]', texto, re.S):
            for t in re.findall(r't:\s*"([^"]+)"', bloque.group(1)):
                claves.append(t)
                claves += t.split()
    return {c for c in claves if c}


def frecuencia(ruta_forzada=None):
    """Lista de frecuencia del español (una palabra por línea, en orden de uso).

    Fuente: muestra pública de wordfrequency.info (Corpus del Español) replicada en
    github.com/frekwencja/most-common-words-multilingual. Solo se usa aquí, para
    ordenar; no se copia dentro de la app.
    """
    destino = ruta_forzada or FREC_CACHE
    if not os.path.exists(destino):
        try:
            with urllib.request.urlopen(FREC_URL, timeout=30) as r:
                texto = r.read().decode("utf-8", "replace")
            with open(destino, "w", encoding="utf-8") as fh:
                fh.write(texto)
        except Exception as e:
            print(f"  ! no pude bajar la lista de frecuencia ({e}): el orden solo usará "
                  "las marcas de ARASAAC")
            return {}
    orden = {}
    with open(destino, encoding="utf-8", errors="replace") as fh:
        for linea in fh:
            p = norm(linea)
            if p and p not in orden and len(p) > 1:
                orden[p] = len(orden) + 1
    return orden


def coincide(cat, claves):
    """¿Alguna categoría contiene la clave como PALABRA COMPLETE?

    Importa: con búsqueda de trozos, «hospitality industry» encajaba con la clave
    «hospital» y acababas viendo un bar dentro del nivel «Cuerpo y salud».
    """
    for c in cat:
        for k in claves:
            if re.search(r"\b" + re.escape(k) + r"\b", c):
                return True
    return False


def puntuar(fila, frec, basics):
    """(puntos, lista de motivos) para una fila de nombres.jsonl."""
    palabra = fila["palabra"]
    simple = norm(palabra)
    cat = [c.lower() for c in fila["cat"]]
    motivos = []
    puntos = 0

    if any("core vocabulary" in c for c in cat):
        puntos += 8
        motivos.append("core vocabulary ARASAAC")
    if fila["caa"]:
        puntos += 4
        motivos.append("marcado para CAA")
    rank = frec.get(simple)
    if rank:
        extra = 6 if rank <= 250 else 5 if rank <= 700 else 4 if rank <= 1500 \
            else 3 if rank <= 3000 else 2
        puntos += extra
        motivos.append(f"frecuencia #{rank}")

    if simple in basics:
        return -999, ["ya está en el nivel Básico"]

    texto = palabra.lower()
    if any(p in c for c in cat for p in PROHIBIDAS) or "violence" in texto:
        puntos -= 8
        motivos.append("tema sensible")
    if ACRONIMO.match(palabra) or (palabra.isupper() and len(palabra) <= 6):
        puntos -= 5
        motivos.append("acrónimo")
    if any(ch.isdigit() for ch in palabra):
        puntos -= 5
        motivos.append("lleva números")
    if not MALOS_CARS.search(palabra.replace("'", "").replace("-", " ")):
        puntos += 1
    else:
        puntos -= 4
        motivos.append("caracteres raros")
    palabras = len(palabra.split())
    if palabras == 1:
        puntos += 1
    elif palabras > 4:
        puntos -= 3
        motivos.append("frase muy larga")
    if len(palabra) > 15:
        puntos -= 2
    if any(any(r in c for r in RARAS) for c in cat):
        puntos -= 2
        motivos.append("categoría poco útil para AAC")
    # categoría de las útiles para un niño
    for nombre, claves in GRUPOS:
        if coincide(cat, claves):
            puntos += 2
            motivos.append(f"grupo {nombre}")
            break
    if not cat:
        puntos -= 1
        motivos.append("sin categoría")
    return puntos, motivos


def grupo_de(fila):
    cat = [c.lower() for c in fila["cat"]]
    for nombre, claves in GRUPOS:
        if coincide(cat, claves):
            return nombre
    return "Cosas del día a día"


def escribir_niveles_medio(cab, seleccion, tableros, exactas):
    """window.PICTOS_MEDIO + window.NIVELES_MEDIO (los tableros nuevos del HOME)."""
    por_grupo = {}
    for fila in seleccion:
        por_grupo.setdefault(grupo_de(fila), []).append(fila)
    niveles = []
    i = 0
    usados = set()
    for nombre, filas in sorted(por_grupo.items(), key=lambda kv: -len(kv[1])):
        filas = sorted(filas, key=lambda f: (-f["puntos"], f["id"]))[:28]
        if len(filas) < 8:
            continue
        i += 1
        id_slug = norm(nombre).replace(" ", "-")
        # Miniatura: mejor una palabra que ya tenga su WebP dentro de la app, para
        # que la tarjeta del HOME se vea sin depender de descargas.
        icono = next((f["palabra"] for f in filas if f["palabra"] in exactas),
                     filas[0]["palabra"])
        niveles.append({
            "id": f"medio-{i}-{id_slug}",
            "nombre": nombre,
            "icono": icono,
            "color": COLORES[(i - 1) % len(COLORES)],
            "palabras": [f["palabra"] for f in filas],
        })
        usados.update(f["palabra"] for f in filas)
        if i >= tableros:
            break

    mapa = {f["palabra"]: f["id"] for f in seleccion}
    sangrado = "  "
    lineas = [cab, "window.PICTOS_MEDIO = {"]
    for p in sorted(mapa, key=norm):
        lineas.append(f'{sangrado}{json.dumps(p, ensure_ascii=False)}: {mapa[p]},')
    lineas += ["};", "", "window.NIVELES_MEDIO = ["]
    for n in niveles:
        lineas.append("  {")
        lineas.append(f'    id: {json.dumps(n["id"])},')
        lineas.append(f'    nombre: {json.dumps(n["nombre"], ensure_ascii=False)},')
        lineas.append(f'    icono: {json.dumps(n["icono"], ensure_ascii=False)},')
        lineas.append(f'    color: {json.dumps(n["color"])},')
        lineas.append("    palabras: [" + ", ".join(
            json.dumps(p, ensure_ascii=False) for p in n["palabras"]) + "]")
        lineas.append("  },")
    lineas.append("];")
    open(SAL_NIVELES, "w", encoding="utf-8").write("\n".join(lineas) + "\n")
    return niveles


def anadir_sinonimos_al_catalogo():
    """A-TOTAL sin regenerar el ranking.

    El ranking de relevancia depende de la lista de frecuencia que se baja de
    la red (se cachea en /tmp/frecuencia-es.txt): si esa lista cambia, al
    regenerar se mueven palabras entre Básico/Medio/Avanzado y los niveles
    cambian sin querer. Este modo solo toca catalogo.js: lee lo que ya hay,
    añade los sinónimos de ARASAAC que falten y lo vuelve a escribir ordenado.
    """
    if not os.path.exists(NOMBRES):
        raise SystemExit("Falta pictos/nombres.jsonl — ejecuta antes tools/catalogo-arasaac.py")
    if not os.path.exists(SAL_CATALOGO):
        raise SystemExit("Falta js/data/catalogo.js — ejecuta antes tools/niveles-arasaac.py")

    texto = open(SAL_CATALOGO, encoding="utf-8").read()
    cabecera, sep, cuerpo = texto.partition("window.CATALOGO = {")
    if not sep:
        raise SystemExit("No encontré «window.CATALOGO = {» en catalogo.js")
    actuales = dict(re.findall(r'"([^"]+)":\s*(\d+)', cuerpo))

    # lo que ya está en cualquier mapa (para no duplicar)
    en_mapas = set(actuales)
    for ruta in ("js/data/pictos.js", "js/data/niveles-medio.js",
                 "js/data/niveles.js", "js/data/cuerpo.js"):
        completa = os.path.join(RAIZ, ruta)
        if os.path.exists(completa):
            en_mapas.update(re.findall(r'"([^"]+)":\s*\d+',
                                       open(completa, encoding="utf-8").read()))
    ya = {norm(p) for p in en_mapas}

    nuevos, vistos = {}, set(ya)
    for linea in open(NOMBRES, encoding="utf-8"):
        linea = linea.strip()
        if not linea:
            continue
        reg = json.loads(linea)
        for sn in (reg.get("sin") or []):
            sn = (sn or "").strip()
            if not sn or norm(sn) in vistos:
                continue
            vistos.add(norm(sn))
            nuevos[sn] = reg.get("id")

    todo = dict(actuales)
    todo.update(nuevos)
    lineas = [cabecera + sep]
    for palabra in sorted(todo, key=norm):
        lineas.append(f"  {json.dumps(palabra, ensure_ascii=False)}: {todo[palabra]},")
    lineas.append("};")
    open(SAL_CATALOGO, "w", encoding="utf-8").write("\n".join(lineas) + "\n")
    print(f"Sinónimos añadidos al catálogo: {len(nuevos)} "
          f"(catálogo: {len(actuales)} -> {len(todo)} palabras)")
    print("niveles-medio.js y la auditoría NO se tocan.")

    # Lista de MP3 pendientes (mismo patrón que tools/audios-nuevos.txt).
    # Sin MP3 la palabra quedaría muda en un aula sin internet: la voz del
    # dispositivo necesita red. Generarlos con:
    #   python3 tools/generar-audios.py --motor piper --sin-borrar \
    #           --desde-fichero tools/audios-sinonimos.txt
    ruta_snd = os.path.join(RAIZ, "js", "data", "sonidos.js")
    con_audio = set()
    if os.path.exists(ruta_snd):
        con_audio = set(re.findall(r'"([^"]+)":\s*"[^"]+\.mp3"',
                                   open(ruta_snd, encoding="utf-8").read()))
    pendientes = [p for p in sorted(todo, key=norm) if p not in con_audio]
    ruta_aud = os.path.join(RAIZ, "tools", "audios-sinonimos.txt")
    with open(ruta_aud, "w", encoding="utf-8") as fh:
        fh.write("# Palabras del catálogo sin MP3 (tools/niveles-arasaac.py --solo-sinonimos)\n")
        fh.write("# Generarlas: python3 tools/generar-audios.py --motor piper --sin-borrar "
                 "--desde-fichero tools/audios-sinonimos.txt\n")
        fh.write("\n".join(pendientes) + "\n")
    print(f"tools/audios-sinonimos.txt: {len(pendientes)} palabras sin MP3")
    return 0


def main():
    ap = argparse.ArgumentParser(description="Reparte el catálogo de ARASAAC en Básico / Medio / Avanzado")
    ap.add_argument("--lote", type=int, default=2000,
                    help="objetivo de audios entre Básico y Medio (palabras del Medio)")
    ap.add_argument("--tableros", type=int, default=10,
                    help="cuántos niveles nuevos se añaden al HOME (el resto va al buscador)")
    ap.add_argument("--frecuencia", help="fichero local de frecuencia (una palabra por línea)")
    ap.add_argument("--simulacion", action="store_true", help="no escribe ficheros")
    ap.add_argument("--solo-sinonimos", action="store_true",
                    help="NO regenera nada: solo añade los sinónimos de ARASAAC "
                         "al catalogo.js existente (recomendado; ver nota abajo)")
    ap.add_argument("--sin-sinonimos", action="store_true",
                    help="no añade los sinónimos de ARASAAC al catálogo "
                         "(por defecto SÍ se añaden: A-total)")
    ap.add_argument("--marcar-sensibles", action="store_true",
                    help="deja fuera del Avanzado las palabras de temas sensibles "
                         "(por defecto sí se guardan, pero marcadas)")
    args = ap.parse_args()

    if not os.path.exists(NOMBRES):
        raise SystemExit("Falta pictos/nombres.jsonl — ejecuta antes tools/catalogo-arasaac.py")

    if args.solo_sinonimos:
        return anadir_sinonimos_al_catalogo()

    filas = [json.loads(l) for l in open(NOMBRES, encoding="utf-8") if l.strip()]
    filas = [f for f in filas if f.get("palabra")]
    corregidas, tiradas = arreglar_nombres(filas)
    filas = [f for f in filas if f["palabra"]]
    if corregidas or tiradas:
        print(f"  nombres corregidos de ARASAAC: {corregidas} · descartados por no "
              f"decir nada: {tiradas}")
    basicas_crudas = palabras_basicas()
    basics = {norm(c) for c in basicas_crudas}
    frec = frecuencia(args.frecuencia)
    print(f"Catálogo con nombre: {len(filas)} · palabras ya usadas por la app: {len(basics)} "
          f"· lista de frecuencia: {len(frec)} palabras")

    puntuadas = []
    para_filtro = []
    for f in filas:
        puntos, motivos = puntuar(f, frec, basics)
        f["puntos"] = puntos
        f["motivos"] = motivos
        if puntos <= -50:
            continue                     # duplicado del Básico
        if any(m == "tema sensible" for m in motivos):
            para_filtro.append(f)
            if args.marcar_sensibles:
                continue
        puntuadas.append(f)

    puntuadas.sort(key=lambda f: (-f["puntos"], norm(f["palabra"]), f["id"]))

    # Sinónimos y dobles: la misma palabra normalizada solo aparece una vez.
    vistas, seleccion_total = set(), []
    for f in puntuadas:
        clave = norm(f["palabra"])
        if clave in vistas:
            continue
        vistas.add(clave)
        seleccion_total.append(f)

    ya_en_audio = set()
    sonidos = os.path.join(RAIZ, "js", "data", "sonidos.js")
    audio_por_minusculas = {}
    if os.path.exists(sonidos):
        claves = leer_claves_js(sonidos, "SONIDOS")
        ya_en_audio = {norm(p) for p in claves}
        # Si el audio ya está pero con otra mayúscula («Siguiente» vs «siguiente»),
        # usamos la grafía del audio: así la tarjeta del tablero encuentra su MP3.
        audio_por_minusculas = {k.lower(): k for k in claves}
    for f in puntuadas:
        gemela = audio_por_minusculas.get(f["palabra"].lower())
        if gemela and gemela != f["palabra"] and gemela.lower() == f["palabra"].lower():
            f["palabra"] = gemela

    cupo = max(0, args.lote - len(basics))
    seleccion = seleccion_total[:cupo]
    resto = seleccion_total[cupo:]
    print(f"Medio: {len(seleccion)} palabras (lote de audios {args.lote}, "
          f"Básico tiene {len(basics)}) · Avanzado: {len(resto)} palabras "
          f"· filtradas por tema sensible: {len(para_filtro)}")

    # ------------------------------------------------------------------
    # A-TOTAL: SINÓNIMOS DE ARASAAC
    # ------------------------------------------------------------------
    # nombres.jsonl trae, para cada imagen, su palabra principal y sus
    # sinónimos («maestro» -> maestra, profesor, profesora). Los mapas solo
    # guardaban la principal, así que el BUSCADOR no encontraba «profesora»
    # ni «apuntar». Aquí se añaden TODOS los sinónimos que aún no estén en
    # ningún mapa (básico, medio o catálogo).
    #
    # Van al catálogo (Avanzado) porque el buscador solo existe en Avanzado
    # (Contenido.conBuscador()). Cada sinónimo apunta al MISMO id que su
    # palabra principal: misma imagen. Su MP3 se genera aparte con
    # tools/generar-audios.py --desde-fichero: sin MP3 quedaría mudo en un
    # aula sin internet, porque la voz del dispositivo necesita red.
    # ------------------------------------------------------------------
    sinonimos = {}
    if not args.sin_sinonimos:
        ya = {norm(f["palabra"]) for f in seleccion}
        ya |= {norm(f["palabra"]) for f in resto}
        ya |= basics
        for f in filas:
            for sn in (f.get("sin") or []):
                sn = (sn or "").strip()
                if not sn or norm(sn) in ya:
                    continue
                ya.add(norm(sn))
                sinonimos[sn] = f["id"]
        print(f"Sinónimos de ARASAAC: {len(sinonimos)} palabras nuevas para "
              f"el buscador (A-total; sus MP3 se generan aparte)")

    if args.simulacion:
        print("\nMejores 25 (simulación):")
        for f in seleccion[:25]:
            print(f"  {f['puntos']:>3}  {f['palabra']:<26} id {f['id']}  "
                  f"{', '.join(f['cat'][:3])}")
        return

    cab = f"""/* ============================================================================
   SECCIÓN: DATOS-MEDIO  (js/data/niveles-medio.js)
   ---------------------------------------------------------------------------
   Qué controla: el nivel de contenido MEDIO, elegido por relevancia a partir del
   catálogo de ARASAAC (se genera con tools/niveles-arasaac.py — NO editar a mano).
   window.PICTOS_MEDIO: palabra -> ID de pictograma (todas las palabras del nivel).
   window.NIVELES_MEDIO: tableros nuevos que se añaden al HOME.
   Para regenerarlo:  python3 tools/niveles-arasaac.py
   Pictogramas: Sergio Palao · ARASAAC · licencia CC BY-NC-SA (pictos/LEEME.txt).
   ========================================================================== */"""
    niveles = escribir_niveles_medio(cab, seleccion, args.tableros, basicas_crudas)

    mapa_cat = {f["palabra"]: f["id"] for f in resto}
    mapa_cat.update(sinonimos)          # A-total: sinónimos de ARASAAC
    lineas = [f"""/* ============================================================================
   SECCIÓN: DATOS-CATALOGO  (js/data/catalogo.js)
   ---------------------------------------------------------------------------
   Qué controla: el catálogo completo de ARASAAC que usa el nivel de contenido
   AVANZADO para buscar palabras (se genera con tools/niveles-arasaac.py).
   window.CATALOGO: palabra -> ID de pictograma. NO editar a mano.
   El paquete del instalador (--nivel completo) lleva sus MP3 y sus WebP dentro; en
   un paquete más ligero la imagen la pide al CDN de ARASAAC (sw.js) y la voz la
   pone el dispositivo (js/audio.js).
   Pictogramas: Sergio Palao · ARASAAC · licencia CC BY-NC-SA (pictos/LEEME.txt).
   ========================================================================== */
window.CATALOGO = {{"""]
    for p in sorted(mapa_cat, key=norm):
        lineas.append(f'  {json.dumps(p, ensure_ascii=False)}: {mapa_cat[p]},')
    lineas.append("};")
    open(SAL_CATALOGO, "w", encoding="utf-8").write("\n".join(lineas) + "\n")

    nuevas = [f["palabra"] for f in seleccion if norm(f["palabra"]) not in ya_en_audio]
    with open(SAL_AUDIOS, "w", encoding="utf-8") as fh:
        fh.write("# Palabras del nivel Medio que aún no tienen MP3 (tools/niveles-arasaac.py)\n")
        fh.write("# Generarlas: python3 tools/generar-audios.py --motor piper --sin-borrar "
                 "--desde-fichero tools/audios-nuevos.txt\n")
        fh.write("\n".join(nuevas) + "\n")

    json.dump({
        "notas": "Ranking de relevancia del catálogo ARASAAC. Fuentes: pictos/nombres.jsonl "
                 "(API de ARASAAC) y muestra de frecuencia de wordfrequency.info.",
        "lote": args.lote,
        "basicas": len(basics),
        "medio": len(seleccion),
        "avanzado": len(resto),
        "filtradas_sensibles": len(para_filtro),
        "tabla": [{"p": f["palabra"], "id": f["id"], "puntos": f["puntos"],
                   "mot": f["motivos"][:4]} for f in seleccion[:1200]],
    }, open(SAL_AUDITORIA, "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    kb_c = os.path.getsize(SAL_CATALOGO) / 1024
    kb_m = os.path.getsize(SAL_NIVELES) / 1024
    print(f"Escrito {os.path.relpath(SAL_NIVELES, RAIZ)}: {len(niveles)} niveles nuevos "
          f"({kb_m:.0f} KB)")
    for n in niveles:
        print(f"   - {n['nombre']}: {len(n['palabras'])} palabras (icono «{n['icono']}») "
              f"-> {', '.join(n['palabras'][:6])}…")
    print(f"Escrito {os.path.relpath(SAL_CATALOGO, RAIZ)}: {len(mapa_cat)} palabras ({kb_c:.0f} KB)")
    print(f"Escrito {os.path.relpath(SAL_AUDIOS, RAIZ)}: {len(nuevas)} palabras sin MP3")
    print(f"Escrito {os.path.relpath(SAL_AUDITORIA, RAIZ)}: auditoría del ranking")
    print("\nSiguiente paso:")
    print("  python3 tools/generar-audios.py --motor piper --sin-borrar "
          "--desde-fichero tools/audios-nuevos.txt")
    print("Después: añadir los dos ficheros nuevos al precache de sw.js y subir CACHE_VERSION.")


if __name__ == "__main__":
    main()
