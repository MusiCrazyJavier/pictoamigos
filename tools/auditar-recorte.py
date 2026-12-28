#!/usr/bin/env python3
# ============================================================================
# SECCIÓN: AUDITORIA-DE-RECORTE  (tools/auditar-recorte.py)
# ---------------------------------------------------------------------------
# Qué hace: sintetiza las palabras del vocabulario y mide SI el postproceso de
# la voz (src-tauri/src/voz.rs → `limite_habla`) se come el ARRANQUE del
# habla. Es el problema que hizo que «perro» se oyera como «fero»: el sonido
# empezaba a335 ms pero el umbral del5 % no se disparaba hasta los420 ms, y
# el corte (onset −30 ms) se tragaba55 ms de la explosión de la «p».
#
# Métrica por palabra:
#   inicio_real  primer tramo de 2,5 ms por encima del 0,007 % del pico (aquí
#                empieza lo audible). OJO: tiene que ser MÁS SENSIBLE que el
#                umbral que se evalúa; si se usa el mismo, la auditoría es
#                CIRCULAR y siempre dice «0 pérdidas» (así decía antes).
#                Ancla: el ruido del silencio inicial mide máx 0,0039 % del
#                pico → 0,007 % queda por encima y es más sensible que el umbral
#                vigente 0,01 % (v0.3.26; hasta v0.3.25 era 0,05 %).
#   inicio(u)    lo que detecta el algoritmo con el umbral `u` (umbrales
#                probados: 5 % y 1 % = viejos; 0,05 % = hasta v0.3.25;
#                0,01 % = vigente)
#   pérdida(u)   (inicio(u) −30 ms de margen) − inicio_real: cuántos ms de
#                habla se cortarían. Si sale negativo, el corte empieza ANTES
#                de la habla (sobra colchón) y no se toca nada.
#
# Uso:
#   uv run --with onnxruntime python3 tools/auditar-recorte.py            # vocabulario
#   uv run --with onnxruntime python3 tools/auditar-recorte.py --palabra perro
#   uv run --with onnxruntime python3 tools/auditar-recorte.py --todo      # los13.500 (largo)
#
# Requisitos: modelo en modelos/kitten-tts/ (va en el repo) y onnxruntime.
# ============================================================================
import argparse
import json
import pathlib
import re
import sys

import numpy as np
import onnxruntime as ort

RAIZ = pathlib.Path(__file__).resolve().parent.parent
HZ = 24_000
VENTANA = 60                     #2,5 ms — igual que voz.rs
MARGEN_MS = 30                   # MARGEN de voz.rs
ACTUAL = 0.0001                   # UMBRAL vigente en voz.rs (v0.3.26; antes 0.0005)
VIEJO = 0.05                      # el que se comía la «p»
UMBRALES = (0.05, 0.02, 0.01, 0.005, 0.002, 0.001, 0.0005, 0.0002, 0.0001)


def cargar_fonemas():
    txt = (RAIZ / "js" / "data" / "fonemas.js").read_text(encoding="utf-8")
    # el fichero es `window.FONEMAS = {…};` y delante puede haber comentarios
    i = txt.index("window.FONEMAS")
    cuerpo = txt[txt.index("{", i): txt.rindex("}") + 1]
    return json.loads(cuerpo)


def palabras_de_niveles():
    """Lo que el niño puede tocar: las listas `palabras:` + las frases."""
    out = set()
    for nombre in ("niveles.js", "niveles-medio.js", "cuerpo.js"):
        ruta = RAIZ / "js" / "data" / nombre
        if not ruta.exists():
            continue
        txt = ruta.read_text(encoding="utf-8")
        for bloque in re.finditer(r"palabras:\s*\[([^\]]*)\]", txt):
            out.update(re.findall(r'"((?:[^"\\]|\\.)+)"', bloque.group(1)))
    frases = RAIZ / "js" / "data" / "frases.js"
    if frases.exists():
        txt = frases.read_text(encoding="utf-8")
        out.update(re.findall(r'"((?:[^"\\]|\\.)+)"\s*:\s*\{', txt))
        out.update(re.findall(r'texto:\s*"((?:[^"\\]|\\.)+)"', txt))
    return sorted(out)


class Motor:
    def __init__(self):
        base = RAIZ / "modelos" / "kitten-tts"
        self.sesion = ort.InferenceSession(
            str(base / "kitten_tts_2_nano_es_int4.onnx"),
            providers=["CPUExecutionProvider"])
        self.estilo = np.fromfile(base / "sofia-style.bin",
                                 dtype=np.float32).reshape(510, 256)

    def sintetizar(self, tok, velocidad=0.95):
        r = self.sesion.run(None, {
            "input_ids": np.array([tok], dtype=np.int64),
            "style": self.estilo[min(len(tok) - 1, 509)][None].astype(np.float32),
            "speed": np.array([velocidad], dtype=np.float32)})
        d = dict(zip([o.name for o in self.sesion.get_outputs()], r))
        return np.clip(d["waveform"].astype(np.float32).ravel(), -1, 1)


def envolvente(w):
    n = w.size // VENTANA
    return np.array([np.sqrt(np.mean(w[i * VENTANA:(i + 1) * VENTANA] ** 2))
                     for i in range(n)])


def inicio_real(e):
    """Dónde empieza la habla audible:0,007 % del pico (MÁS sensible que
    el umbral vigente 0,01 %; el ruido del silencio inicial mide máx0,0039 %)."""
    pico = e.max()
    if pico <= 0:
        return None
    u = max(1e-5, pico * 0.00007)
    for i in range(len(e) - 1):
        if e[i] > u and e[i + 1] > u:
            return i * 2.5
    return None


def inicio_con_umbral(e, umbral):
    pico = e.max()
    if pico <= 0:
        return None
    u = pico * umbral
    for i in range(len(e) - 1):
        if e[i] > u and e[i + 1] > u:
            return i * 2.5
    return None


def main():
    ap = argparse.ArgumentParser(description="Audita el recorte de la voz")
    ap.add_argument("--palabra", help="solo esa palabra")
    ap.add_argument("--todo", action="store_true",
                    help="todo fonemas.js (≈13.500; tarda una hora)")
    ap.add_argument("--velocidad", type=float, default=0.95)
    args = ap.parse_args()

    fonemas = cargar_fonemas()
    motor = Motor()

    if args.palabra:
        lista = [args.palabra]
    elif args.todo:
        lista = sorted(fonemas)
    else:
        lista = palabras_de_niveles()

    print(f"Palabras a auditar: {len(lista)} · velocidad {args.velocidad}")
    print("umbrales probados: " + ", ".join(f"{u*100:g} %" for u in UMBRALES))
    print(f"{'palabra':26s} {'real':>6s}  onset por umbral" +
          "".join(f"{'':5s}" for _ in UMBRALES) +
          "  pérdida (ms) por umbral")

    perdidas = {u: [] for u in UMBRALES}
    onsets = {u: [] for u in UMBRALES}
    sin_fonemas = 0
    errores = 0
    for p in lista:
        if p not in fonemas:
            sin_fonemas += 1
            continue
        try:
            w = motor.sintetizar(fonemas[p][0], args.velocidad)
        except Exception:
            errores += 1
            continue
        e = envolvente(w)
        real = inicio_real(e)
        if real is None:
            continue
        fila = [p, real]
        perd = {}
        for u in UMBRALES:
            ini = inicio_con_umbral(e, u)
            if ini is not None:
                onsets[u].append(ini)
            corte = (ini - MARGEN_MS) if ini is not None else 0.0
            # pérdida = lo que se corta DESPUÉS de que empiece el habla
            # (cortar antes del inicio es margen, no pérdida)
            perd[u] = max(0.0, corte - real)
            perdidas[u].append((perd[u], p))
        if args.palabra or perd[ACTUAL] > 5 or perd[0.005] > 5:
            extras = " ".join(f"{(inicio_con_umbral(e,u) or 0):5.0f}" for u in UMBRALES)
            print(f"{p[:26]:26s} real={real:4.0f} onset[{extras}] "
                  + " ".join(f"p{int(u*1000):02d}={perd[u]:3.0f}" for u in UMBRALES))

    n = len(perdidas[ACTUAL]) or 1
    print("\n=== RESUMEN ===")
    for u in UMBRALES:
        ps = sorted(perdidas[u], reverse=True)
        afectadas = sum(1 for v, _ in ps if v > 5)
        marca = " ← VIGENTE" if u == ACTUAL else (" ← viejo" if u == VIEJO else "")
        print(f"  umbral {u*100:4.1f} %{marca}: pierde arranque en "
              f"{afectadas:3d}/{n} palabras ({100*afectadas/n:4.1f} %) · "
              f"media {sum(v for v,_ in ps)/n:4.1f} ms · "
              f"máximo {ps[0][0]:3.0f} ms ({ps[0][1]})")
        if afectadas:
            print("              peores: " +
                  ", ".join(f"{p}({v:.0f})" for v, p in ps[:8] if v > 5))
    print("  onset detectado (ms): " + " · ".join(
        f"{u*100:g}% mediana {int(np.median(onsets[u]))} mín {int(min(onsets[u]))}"
        for u in UMBRALES if onsets[u]))
    if sin_fonemas:
        print(f"  sin fonemas: {sin_fonemas} (no se pueden auditar)")
    if errores:
        print(f"  errores de síntesis: {errores}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
