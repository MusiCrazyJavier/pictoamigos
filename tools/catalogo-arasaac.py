#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
SECCIÓN: CATALOGO-ARASAAC  (tools/catalogo-arasaac.py)
---------------------------------------------------------------------------
Qué hace: descarga los METADATOS de cada pictograma que ya tenemos en `pictos/`
(palabra en español, sinónimos, categorías, si sirve para CAA y nº de descargas)
y los guarda en `pictos/nombres.jsonl`, una línea por pictograma.

Para qué sirve:
  - para saber QUÉ palabra va con cada ID (los audios y el buscador lo necesitan);
  - para ordenar el catálogo por relevancia (descargas + frecuencia de uso) y
    decidir qué pictogramas entran en los niveles Básico y Medio.

Endpoint: https://api.arasaac.org/api/pictograms/es/{ID}
(devuelve JSON con keywords, categories, downloads, aac). No tiene paginación ni
listado completo, así que se pide ID por ID, con límite de peticiones por segundo
y reanudable: los IDs que ya están en nombres.jsonl no se vuelven a pedir.

Uso:
    python3 tools/catalogo-arasaac.py                 # todos los de pictos/ids.txt
    python3 tools/catalogo-arasaac.py --prueba 40     # solo una muestra (ver el formato)
    python3 tools/catalogo-arasaac.py --log salida.log

Después: `python3 tools/niveles-arasaac.py` usa este fichero para construir los
niveles Básico / Medio / Avanzado.
"""

import argparse
import http.client
import json
import os
import re
import threading
import time

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IDS_TXT = os.path.join(RAIZ, "pictos", "ids.txt")
SALIDA = os.path.join(RAIZ, "pictos", "nombres.jsonl")
API = "api.arasaac.org"
UA = ("PictoAmigos/0.1 (+https://github.com/MusiCrazyJavier/pictoamigos) "
      "catalogo local, sin animo de lucro")


def ids_locales():
    if not os.path.exists(IDS_TXT):
        raise SystemExit("Falta pictos/ids.txt: ejecuta antes tools/descargar-pictos-arasaac.py")
    with open(IDS_TXT, encoding="utf-8") as fh:
        return sorted(int(l) for l in fh if l.strip().isdigit())


def ids_hechos():
    if not os.path.exists(SALIDA):
        return set()
    hechos = set()
    with open(SALIDA, encoding="utf-8") as fh:
        for linea in fh:
            try:
                hechos.add(int(json.loads(linea)["id"]))
            except (ValueError, KeyError):
                continue
    return hechos


class Grifo:
    """Reparte permisos: como mucho `por_segundo` peticiones por segundo."""

    def __init__(self, por_segundo):
        self._s = threading.Semaphore(0)
        threading.Thread(target=self._reponer, args=(por_segundo,), daemon=True).start()

    def _reponer(self, por_segundo):
        while True:
            self._s.release()
            time.sleep(1.0 / por_segundo)

    def pedir(self):
        self._s.acquire()


def consultar(idp, reintentos=3):
    """GET de los metadatos de un ID. Devuelve dict o None."""
    ruta = f"/api/pictograms/es/{idp}"
    for intento in range(reintentos):
        try:
            conn = http.client.HTTPSConnection(API, timeout=20)
            conn.request("GET", ruta, headers={"User-Agent": UA, "Accept": "application/json"})
            r = conn.getresponse()
            cuerpo = r.read()
            conn.close()
        except Exception:
            time.sleep(1.0 + intento)
            continue
        if r.status == 200:
            try:
                datos = json.loads(cuerpo.decode("utf-8"))
            except ValueError:
                return None                 # pagina HTML u otra basura
            return datos if isinstance(datos, dict) else None
        if r.status in (404, 410):
            return None
        time.sleep(1.0 + intento * 2)      # 429/5xx: esperar antes de reintentar
    return None


def resumir(idp, d):
    """JSON compacto por pictograma: palabra principal, sinónimos, categorías."""
    if not d:
        return {"id": idp, "palabra": "", "sin": [], "cat": [], "dl": 0, "caa": False}
    keys = [k for k in (d.get("keywords") or []) if isinstance(k, dict)]
    # ARASAAC trae a veces "type": null; hay que convertirlo a numero o el orden
    # revienta (y se lleva el hilo por delante).
    def _tipo(k):
        t = k.get("type")
        return t if isinstance(t, int) else 9
    keys = sorted(keys, key=lambda k: (_tipo(k), len(k.get("keyword") or "")))
    palabra = (keys[0].get("keyword") or "").strip() if keys else ""
    sin = sorted({(k.get("keyword") or "").strip() for k in keys[1:] if k.get("keyword")})
    return {
        "id": idp,
        "palabra": palabra,
        "sin": sin[:6],
        "cat": (d.get("categories") or [])[:8],
        "dl": int(d.get("downloads") or 0),
        "caa": bool(d.get("aac")),
        "plural": bool((keys[0].get("plural") if keys else "")),
    }


def main():
    ap = argparse.ArgumentParser(description="Descarga los nombres de los pictogramas de ARASAAC")
    ap.add_argument("--limite", type=float, default=8.0, help="peticiones por segundo")
    ap.add_argument("--conexiones", type=int, default=6)
    ap.add_argument("--prueba", type=int, help="solo los N primeros (para ver el formato)")
    ap.add_argument("--log", help="escribir también el registro en este fichero")
    args = ap.parse_args()

    def log(msg):
        print(msg, flush=True)
        if args.log:
            with open(args.log, "a", encoding="utf-8") as fh:
                fh.write(msg + "\n")

    ids = ids_locales()
    if args.prueba:
        ids = ids[:args.prueba]
    hechos = ids_hechos()
    faltan = [i for i in ids if i not in hechos]
    log(f"Metadatos: {len(ids)} IDs en pictos/ids.txt · ya hay {len(hechos)} · "
        f"faltan {len(faltan)} · {args.limite:.0f} peticiones/s")
    if not faltan:
        log("No falta ninguno. Fichero:", SALIDA)
        return

    grifo = Grifo(args.limite)
    cola = [iter(faltan)]
    candado = threading.Lock()
    progreso = {"n": 0, "sin_nombre": 0, "errores": 0, "t0": time.time()}
    fh = open(SALIDA, "a", encoding="utf-8")

    def obrero():
        while True:
            with candado:
                try:
                    idp = next(cola[0])
                except StopIteration:
                    return
            grifo.pedir()
            # Todo lo del turno va protegido: si la API contesta algo raro (una
            # pagina HTML, un listado en vez de un objeto) no debe matar al hilo,
            # porque entonces el recorrido se queda a medias.
            try:
                registro = resumir(idp, consultar(idp))
            except Exception as e:                       # noqa: BLE001
                with candado:
                    progreso["errores"] += 1
                    if progreso["errores"] <= 5:
                        log(f"  ! id {idp}: {type(e).__name__} {str(e)[:90]}")
                continue
            try:
                with candado:
                    fh.write(json.dumps(registro, ensure_ascii=False) + "\n")
                    fh.flush()
                    progreso["n"] += 1
                    if not registro["palabra"]:
                        progreso["sin_nombre"] += 1
                    if progreso["n"] % 200 == 0:
                        t = time.time() - progreso["t0"]
                        quedan = len(faltan) - progreso["n"]
                        log(f"  {progreso['n']}/{len(faltan)} ({t:.0f}s, "
                            f"quedan ~{quedan * t / max(1, progreso['n']):.0f}s, "
                            f"sin nombre: {progreso['sin_nombre']})")
            except Exception as e:                       # noqa: BLE001
                with candado:
                    progreso["errores"] += 1
                log(f"  ! escribiendo id {idp}: {str(e)[:90]}")

    hilos = [threading.Thread(target=obrero) for _ in range(args.conexiones)]
    for h in hilos:
        h.start()
    for h in hilos:
        h.join()
    fh.close()

    total = sum(1 for _ in open(SALIDA, encoding="utf-8"))
    con_nombre = sum(1 for l in open(SALIDA, encoding="utf-8")
                     if json.loads(l)["palabra"])
    log(f"Hechos esta pasada: {progreso['n']} ({progreso['errores']} con problema) · "
        f"{con_nombre} de {total} líneas tienen palabra ({time.time() - progreso['t0']:.0f}s)")
    if total < len(ids):
        log(f"AVISO: faltan {len(ids) - total} IDs por cosechar. El script es "
            "reanudable: vuelve a lanzarlo (tarda poco porque solo pide los que faltan).")
    else:
        log("Metadatos completos. Siguiente paso: python3 tools/niveles-arasaac.py")


if __name__ == "__main__":
    main()
