#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
SECCIÓN: DESCARGA-COMPLETA-ARASAAC  (tools/descargar-pictos-arasaac.py)
---------------------------------------------------------------------------
Qué hace: baja TODOS los pictogramas publicados por ARASAAC y los deja en
`pictos/` como WebP sin pérdida (300 px; 500 px solo para las imágenes grandes
de FRASES), listos para funcionar sin internet.

Cómo sabe cuáles existen: recorre los IDs numéricos del CDN oficial
(static.arasaac.org/pictograms/{ID}/{ID}_300.png). Si responde 200 existe y se
guarda; si responde 404 no existe. El recorrido termina tras `--ventana` IDs
fallidos seguidos (hay huecos asignados, pero no de miles). Se sondea y se
descarga en la MISMA pasada: ningún fichero se pide dos veces.

Por qué no usa la API: api.arasaac.org no tiene paginación ni listado completo
(devuelve 10 resultados por término) y el CDN no permite listar el directorio
(403). Por eso se recorre la numeración.

Cortesía con ARASAAC: límite GLOBAL de peticiones por segundo (18 por defecto),
pocas conexiones HTTPS con keep-alive y User-Agent identificativo. No subir
esos valores sin avisar al equipo de ARASAAC.

Uso:
    python3 tools/descargar-pictos-arasaac.py                  # catálogo completo
    python3 tools/descargar-pictos-arasaac.py --solo-explorar  # solo contar, no guarda
    python3 tools/descargar-pictos-arasaac.py --sin-convertir  # baja PNG y ya
    python3 tools/descargar-pictos-arasaac.py --ids 7202,7114  # solo esos IDs
    python3 tools/descargar-pictos-arasaac.py --log salida.log

Es reanudable: los IDs que ya tienen su WebP en pictos/ no se vuelven a pedir.

Dependencias: ffmpeg con libwebp (ver tools/preparar-pictos.py).
Licencia de las imágenes: CC BY-NC-SA — ver pictos/LEEME.txt (no la borres).
Después de descargar: subir CACHE_VERSION en sw.js y probar la app.
"""

import argparse
import glob
import http.client
import json
import os
import queue
import re
import shutil
import subprocess
import sys
import threading
import time

HOST = "static.arasaac.org"
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PICTOS = os.path.join(RAIZ, "pictos")
RAW = os.path.join(os.environ.get("TEMP", "/tmp"), "pictos_raw")  # PNG temporales (fuera del repo)
IDS_TXT = os.path.join(PICTOS, "ids.txt")  # catálogo local: IDs que ya tenemos
LISTA_JSON = os.path.join(os.environ.get("TEMP", "/tmp"), "arasaac_ids.json")
UA = ("PictoAmigos/0.1 (+https://github.com/MusiCrazyJavier/pictoamigos) "
      "catalogo local, sin animo de lucro")

CONEXIONES = 8       # conexiones HTTPS con keep-alive
PETICIONES_S = 18.0  # límite GLOBAL de peticiones por segundo (cortesía)
VENTANA = 2500       # IDs fallidos seguidos para dar el catálogo por cerrado
LOTE = 1000          # IDs que se piden en cada tanda


# ----------------------------------------------------------------- grifo de red
class Grifo:
    """Reparte permisos: como mucho PETICIONES_S peticiones por segundo."""

    def __init__(self, por_segundo):
        self._semaforo = threading.Semaphore(0)
        threading.Thread(target=self._reponer, args=(por_segundo,), daemon=True).start()

    def _reponer(self, por_segundo):
        """Suelta un permiso cada 1/por_segundo segundos: ese es el límite real."""
        while True:
            self._semaforo.release()
            time.sleep(1.0 / por_segundo)

    def pedir(self):
        self._semaforo.acquire()


# --------------------------------------------------------------------- utileria
def ffmpeg_bin():
    f = shutil.which("ffmpeg")
    if f:
        return f
    pat = os.path.expandvars(
        r"%LOCALAPPDATA%\Microsoft\WinGet\Packages\Gyan.FFmpeg_*\ffmpeg-*\bin\ffmpeg.exe")
    hits = sorted(glob.glob(pat))
    return hits[-1] if hits else None


class Log:
    def __init__(self, ruta=None):
        self.fh = open(ruta, "w", encoding="utf-8") if ruta else None

    def __call__(self, msg):
        print(msg, flush=True)
        if self.fh:
            self.fh.write(msg + "\n")
            self.fh.flush()


def ids_locales():
    """IDs que ya tenemos descargados (WebP o PNG en pictos/, más pictos/ids.txt)."""
    tenidos = set()
    if os.path.exists(IDS_TXT):
        with open(IDS_TXT, encoding="utf-8") as fh:
            tenidos |= {int(l) for l in fh if l.strip().isdigit()}
    for f in os.listdir(PICTOS):
        m = re.match(r"^(\d+)_300\.(webp|png)$", f)
        if m:
            tenidos.add(int(m.group(1)))
    return tenidos


def ids_grandes():
    """IDs que en FRASES se muestran en grande: necesitan también 500 px."""
    with open(os.path.join(RAIZ, "js", "data", "frases.js"), encoding="utf-8") as fh:
        return {int(n) for n in re.findall(r"imagen:\s*(\d+)", fh.read())}


# ------------------------------------------------------------------- descarga
def descargar(idp, tam, guardar):
    """GET de un pictograma del CDN. Devuelve (existe, bytes, codigo)."""
    ruta = f"/pictograms/{idp}/{idp}_{tam}.png"
    for intento in (1, 2):
        try:
            conn = http.client.HTTPSConnection(HOST, timeout=25)
            conn.request("GET", ruta, headers={"User-Agent": UA})
            r = conn.getresponse()
            cuerpo = r.read()
            conn.close()
        except Exception:
            if intento == 1:
                time.sleep(1.0)
                continue
            return (False, 0, 0)
        if r.status == 200 and len(cuerpo) > 400:
            if guardar:
                os.makedirs(RAW, exist_ok=True)
                with open(os.path.join(RAW, f"{idp}_{tam}.png"), "wb") as fh:
                    fh.write(cuerpo)
            return (True, len(cuerpo), r.status)
        return (False, 0, r.status)
    return (False, 0, 0)


def worker(tareas, caja, grifo, stats):
    while True:
        try:
            idp, tam, guardar = tareas.get_nowait()
        except queue.Empty:
            return
        grifo.pedir()
        existe, n, codigo = descargar(idp, tam, guardar)
        if existe:
            stats["encontrados"] += 1
            stats["bytes"] += n
            caja.append(idp)
        else:
            stats["fallidos"] += 1
            if codigo not in (404, 0):
                stats["otros"][codigo] = stats["otros"].get(codigo, 0) + 1
        tareas.task_done()


def pedir(tareas, grifo, stats, conexiones=CONEXIONES):
    hilos = [threading.Thread(target=worker, args=(tareas, stats["ids"], grifo, stats))
             for _ in range(conexiones)]
    for h in hilos:
        h.start()
    for h in hilos:
        h.join()


def nueva_stats():
    return {"encontrados": 0, "fallidos": 0, "bytes": 0, "otros": {}, "ids": []}


def explorar(grifo, ventana, ya_tenidos, solo_explorar, log, conexiones,
             desde=1, hasta=None, rejilla=0):
    """Recorre la numeración del CDN hasta `ventana` IDs fallidos seguidos.
    Con rejilla>0 solo sondea un id cada `rejilla` (para medir densidad y tope)."""
    stats = nueva_stats()
    t0 = time.time()
    if rejilla:
        sondeados = list(range(desde, (hasta or 250000) + 1, rejilla))
        tareas = queue.Queue()
        for i in sondeados:
            tareas.put((i, 300, False))
        pedir(tareas, grifo, stats, conexiones)
        total = len(sondeados)
        aciertos = len(stats["ids"])
        log(f"  rejilla (1 de cada {rejilla}) en {desde}..{sondeados[-1] if sondeados else '-'}: "
            f"{aciertos} aciertos de {total} sondeos "
            f"({100.0 * aciertos / max(1, total):.1f} %) en {time.time() - t0:.0f}s")
        por_banda, exito_banda = {}, {}
        for i in sondeados:
            b = (i // 10000) * 10000
            por_banda[b] = por_banda.get(b, 0) + 1
        for i in stats["ids"]:
            b = (i // 10000) * 10000
            exito_banda[b] = exito_banda.get(b, 0) + 1
        for b in sorted(por_banda):
            if exito_banda.get(b):
                log(f"    banda {b:>7}-{b + 9999}: {exito_banda[b]} de {por_banda[b]} "
                    f"({100.0 * exito_banda[b] / por_banda[b]:.0f} %)")
        log(f"  ultimo id sondeado con pictograma: {max(stats['ids']) if stats['ids'] else '-'}")
        return stats
    id_sig = desde
    ultimo_valido = desde
    while id_sig <= ultimo_valido + ventana:
        if hasta and id_sig > hasta:
            break
        tareas = queue.Queue()
        for i in range(id_sig, id_sig + LOTE):
            if hasta and i > hasta:
                break
            if i in ya_tenidos:
                stats["ids"].append(i)      # ya lo tenemos: no lo volvemos a pedir
                if i > ultimo_valido:
                    ultimo_valido = i
                stats["encontrados"] += 1
            else:
                tareas.put((i, 300, not solo_explorar))
        pedir(tareas, grifo, stats, conexiones)
        id_sig += LOTE
        log(f"  probados {desde}..{id_sig - 1}: {stats['encontrados']} existentes · "
            f"ultimo id valido {ultimo_valido} · {time.time() - t0:.0f}s")
    return stats


# ------------------------------------------------------------------ conversión
def convertir(ids, grandes, ff, jobs, log):
    tareas = queue.Queue()
    for i in ids:
        tareas.put((i, 300))
    for i in grandes:
        tareas.put((i, 500))
    creados = omitidos = 0
    fallidos = []
    candado = threading.Lock()
    hecho = {"n": 0}
    hito = max(1, tareas.qsize() // 20)

    def obrero():
        nonlocal creados, omitidos
        while True:
            try:
                idp, tam = tareas.get_nowait()
            except queue.Empty:
                return
            png = os.path.join(RAW, f"{idp}_{tam}.png")
            webp = os.path.join(PICTOS, f"{idp}_{tam}.webp")
            if os.path.exists(webp):
                if os.path.exists(png):
                    os.remove(png)
                with candado:
                    omitidos += 1
                continue
            if not os.path.exists(png):
                with candado:
                    fallidos.append(f"{idp}_{tam}")
                continue
            r = subprocess.run([ff, "-y", "-loglevel", "error", "-i", png,
                                "-c:v", "libwebp", "-lossless", "1",
                                "-compression_level", "6", webp], capture_output=True)
            if r.returncode == 0 and os.path.exists(webp) and os.path.getsize(webp) > 100:
                os.remove(png)
                with candado:
                    creados += 1
                    hecho["n"] += 1
                    if hecho["n"] % hito == 0:
                        log(f"  convertidos {hecho['n']}…")
            else:
                with candado:
                    fallidos.append(f"{idp}_{tam}")
            tareas.task_done()

    hilos = [threading.Thread(target=obrero) for _ in range(jobs)]
    for h in hilos:
        h.start()
    for h in hilos:
        h.join()
    return creados, omitidos, fallidos


# ----------------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser(
        description="Descarga el catálogo completo de ARASAAC a pictos/ (WebP)")
    ap.add_argument("--ids", help="solo descargar estos IDs (separados por comas)")
    ap.add_argument("--solo-explorar", action="store_true",
                    help="solo contar cuántos hay (no guarda ficheros)")
    ap.add_argument("--sin-convertir", action="store_true",
                    help="dejar los PNG crudos sin convertir a WebP")
    ap.add_argument("--ventana", type=int, default=VENTANA,
                    help="IDs fallidos seguidos para cerrar el recorrido")
    ap.add_argument("--desde", type=int, default=1, help="id donde empezar el recorrido")
    ap.add_argument("--hasta", type=int, help="id máximo del recorrido")
    ap.add_argument("--rejilla", type=int,
                    help="sondear solo un id cada N (medir densidad y tope del catálogo)")
    ap.add_argument("--limite", type=float, default=PETICIONES_S,
                    help="peticiones por segundo (cortesía: no subir sin avisar)")
    ap.add_argument("--conexiones", type=int, default=CONEXIONES, help="conexiones HTTPS")
    ap.add_argument("--jobs", type=int, default=max(1, (os.cpu_count() or 4) - 2),
                    help="procesos ffmpeg en paralelo")
    ap.add_argument("--log", help="escribir también el registro en este fichero")
    args = ap.parse_args()

    conexiones = args.conexiones
    log = Log(args.log)
    grifo = Grifo(args.limite)
    t0 = time.time()
    tenidos = ids_locales()

    if args.rejilla:
        log(f"Midiendo el catálogo con rejilla de {args.rejilla} "
            f"({args.limite:.0f} peticiones/s)…")
        explorar(grifo, args.ventana, tenidos, True, log, conexiones,
                 args.desde, args.hasta, args.rejilla)
        return

    if args.ids:
        ids = sorted({int(x) for x in args.ids.split(",") if x.strip()})
        stats = nueva_stats()
        tareas = queue.Queue()
        for i in ids:
            tareas.put((i, 300, True))
        pedir(tareas, grifo, stats, conexiones)
        log(f"Descargados {stats['encontrados']}/{len(ids)} IDs pedidos")
    else:
        log(f"Recorriendo el catálogo de ARASAAC ({args.limite:.0f} peticiones/s, "
            f"{conexiones} conexiones, ventana {args.ventana})…")
        stats = explorar(grifo, args.ventana, tenidos, args.solo_explorar, log,
                         conexiones, args.desde, args.hasta)
        ids = sorted(set(stats["ids"]))
        json.dump(ids, open(LISTA_JSON, "w"))
        log(f"CATALOGO: {len(ids)} pictogramas · ultimo id {max(ids) if ids else '-'} "
            f"({time.time() - t0:.0f}s de recorrido)")
        log(f"Lista de IDs guardada en {LISTA_JSON}")
        if args.solo_explorar:
            return

    if args.sin_convertir:
        log(f"PNG crudos en {RAW} ({stats['bytes'] / 1024 / 1024:.1f} MB). "
            "Vuelve a lanzarlo sin --sin-convertir para convertirlos.")
        return

    ff = ffmpeg_bin()
    if not ff:
        sys.exit("Falta ffmpeg (con libwebp).\n  Ubuntu/Debian: sudo apt install ffmpeg\n"
                 "  Windows:       winget install Gyan.FFmpeg")

    grandes = ids_grandes()
    faltan500 = [i for i in grandes if not os.path.exists(os.path.join(PICTOS, f"{i}_500.webp"))]
    if faltan500:
        log(f"Descargando {len(faltan500)} imágenes grandes de FRASES (500 px)…")
        st = nueva_stats()
        tareas = queue.Queue()
        for i in faltan500:
            tareas.put((i, 500, True))
        pedir(tareas, grifo, st, conexiones)
        if len(st["ids"]) < len(faltan500):
            log(f"  aviso: {len(faltan500) - len(st['ids'])} no tienen 500 px en el CDN")

    log(f"Convirtiendo a WebP sin pérdida ({args.jobs} ffmpeg en paralelo)…")
    creados, omitidos, fallidos = convertir(ids, grandes, ff, args.jobs, log)
    log(f"WebP nuevos: {creados} · ya estaban: {omitidos} · sin convertir: {len(fallidos)}")
    if fallidos:
        log(f"  fallidos (ejemplo): {fallidos[:12]}")

    todos = sorted(tenidos | set(ids))
    with open(IDS_TXT, "w", encoding="utf-8") as fh:
        fh.write("\n".join(map(str, todos)) + "\n")
    webps = [f for f in os.listdir(PICTOS) if f.endswith(".webp")]
    megas = sum(os.path.getsize(os.path.join(PICTOS, f)) for f in webps)
    log(f"pictos/: {len(webps)} WebP · {megas / 1024 / 1024:.1f} MB · "
        f"pictos/ids.txt: {len(todos)} IDs disponibles sin conexión")
    log(f"Descarga: {stats['bytes'] / 1024 / 1024:.1f} MB en {time.time() - t0:.0f}s")
    if stats["otros"]:
        log(f"  códigos HTTP inesperados: {stats['otros']}")
    log("No olvides: subir CACHE_VERSION en sw.js y probar la app.")


if __name__ == "__main__":
    main()
