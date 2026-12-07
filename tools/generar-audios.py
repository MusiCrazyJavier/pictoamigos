#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
SECCIÓN: GENERADOR-DE-AUDIOS  (tools/generar-audios.py)
---------------------------------------------------------------------------
Qué hace: genera los MP3 de la app (los que se oyen cuando el dispositivo no
tiene voces instaladas, o cuando el usuario elige «Voz de la app»).

Tres motores, por este orden de preferencia (--motor auto):
  1. kokoro  -> Kokoro-82M (neuronal, natural). LA VOZ ELEGIDA PARA LA APP.
                Instalación fuera de la app (una sola vez):
                  python3 -m pip install sherpa-onnx          # usar 1.13.8:
                                                             # la 2.x quita espeak-ng y rompe el español
                  mkdir -p ~/.local/share/kokoro
                  cd ~/.local/share/kokoro
                  wget -O kokoro-multi-lang-v1_0.tar.bz2 \\
                    "https://huggingface.co/csukuangfj/kokoro-multi-lang-v1_0/resolve/main/model.tar.bz2"
                  tar xjf kokoro-multi-lang-v1_0.tar.bz2
                Voces en español (sid): 28 ef_dora (femenina, la elegida),
                29 em_alex, 53 em_santa. Licencia del modelo: Apache-2.0.
  2. piper   -> Piper TTS (voz neuronal; es lo que llevaba la app antes).
  3. espeak  -> espeak-ng (voz robótica; respaldo de emergencia).

Uso:
    python3 tools/generar-audios.py                      # todos los audios
    python3 tools/generar-audios.py --listar-voces       # voces instaladas
    python3 tools/generar-audios.py --muestra            # página para comparar voces
    python3 tools/generar-audios.py --motor kokoro --voz ef_dora
    python3 tools/generar-audios.py --verificar          # comprueba con Vosk lo que se oyó
    python3 tools/generar-audios.py --solo "jabón,rojo,El perro juega"

Correcciones de pronunciación (tools/pronunciacion.json):
  Hay palabras que el motor pronuncia mal (p. ej. Kokoro dice «japón» por
  «jabón»). Aquí se pone una grafía alternativa para esa palabra: se escribe
  como suena para que el conversor texto->sonido acierte. La clave es la
  palabra EXACTA que usa la app; el valor es una lista de alternativas, y la
  primera que supera la verificación con Vosk es la que se guarda.
  Al regenerar con --verificar se comprueba una a una y se informa de las que
  siguen sin arreglarse (para cambiar de voz o aceptarlas).

Verificación (--verificar): transcribe los MP3 con Vosk, el MISMO reconocedor
que la app usa para escuchar al niño. Si Vosk entiende la palabra, la voz la
pronuncia bien. Necesita: python3 -m pip install vosk y el modelo de la app
(modelos/vosk-model-small-es-0.3, ya descomprimido).

Instalar Piper (opcional, una sola vez, queda FUERA de la carpeta de la app):
    python3 -m venv ~/.local/share/piper/venv
    ~/.local/share/piper/venv/bin/pip install piper-tts
    mkdir -p ~/.local/share/piper/voices && cd ~/.local/share/piper/voices
    curl -sL -o es_MX-claude-high.onnx      "https://huggingface.co/rhasspy/piper-voices/resolve/main/es/es_MX/claude/high/es_MX-claude-high.onnx"
    curl -sL -o es_MX-claude-high.onnx.json "https://huggingface.co/rhasspy/piper-voices/resolve/main/es/es_MX/claude/high/es_MX-claude-high.onnx.json"
    (otras voces en https://huggingface.co/rhasspy/piper-voices/tree/main/es)

Dependencias de respaldo: espeak-ng + ffmpeg (o lame).
    Ubuntu/Debian: sudo apt install espeak-ng ffmpeg
    Windows:       winget install Gyan.FFmpeg

Cuándo regenerarlo:
    - Cuando añadas palabras o frases nuevas.
    - Cuando quieras cambiar de voz (--motor / --voz).
    Después: sube CACHE_VERSION en sw.js (SECCIÓN: PWA-OFFLINE).
"""

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import unicodedata
import wave

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CARPETA_AUDIO = os.path.join(RAIZ, "audio")
CARPETA_MUESTRAS = os.path.join(RAIZ, "tools", "voces-ejemplo")
SALIDA_JS = os.path.join(RAIZ, "js", "data", "sonidos.js")
CORRECCIONES = os.path.join(RAIZ, "tools", "pronunciacion.json")
NOTAS_CORRECCIONES = (
    "Correcciones de pronunciación por motor. La clave es la palabra EXACTA que usa la "
    "app; el valor es una grafía alternativa (lista) o un objeto "
    "{\"grafia\": ..., \"velocidad\": ...}. La grafía alternativa se escribe como suena "
    "para que el conversor texto->sonido acierte. Se comprueba y se guarda con: "
    "python3 tools/generar-audios.py --probar \"palabra\" --aplicar")

# Nombres de dispositivo reservados en Windows: no se pueden usar como fichero
# (afecta a Git al hacer checkout en Windows y a la CI).
RESERVADO_WINDOWS = ({"con", "prn", "aux", "nul"}
                     | {f"com{i}" for i in range(10)}
                     | {f"lpt{i}" for i in range(10)})

# ----------------------------------------------------------------- motores
# Piper es LA VOZ DE LA APP: se oyó natural y pronuncia bien el español.
# Kokoro suena más "humano" pero se le escapan pronunciaciones raras en español
# («jabón»→«japón», «rojo»→«logía», «ropa»→«europa»), así que quedó descartado.
MOTOR_DEFECTO = "piper"

# Kokoro (voz elegida: femenina ef_dora)
VOCES_KOKORO = {"ef_dora": 28, "em_alex": 29, "em_santa": 53}
VOZ_KOKORO_DEFECTO = "ef_dora"
SILENCIO_ANTES = 0.12    # segundos de respeto: evita que la palabra arranque cortada
SILENCIO_DESPUES = 0.30  # y que el reconocedor de la app pierda el final
CARPETAS_KOKORO = [
    os.environ.get("KOKORO_DIR", ""),
    os.path.expandvars(r"%LOCALAPPDATA%\kokoro\kokoro-multi-lang-v1_0"),   # Windows
    os.path.expanduser("~/.local/share/kokoro/kokoro-multi-lang-v1_0"),    # Linux/macOS
]

# Piper (la voz de la app). Binario autocontenido o venv de Python.
PIPER_CANDIDATOS = [
    os.environ.get("PIPER_BIN", ""),
    os.path.expanduser("~/.local/share/piper/venv/bin/piper"),        # Linux/macOS
    os.path.expandvars(r"%LOCALAPPDATA%\piper\piper.exe"),            # Windows
    os.path.expanduser("~/.local/share/piper/venv/bin/piper"),
]
DIR_VOZES_POR_BLOQUE = [
    os.environ.get("PIPER_VOICES", ""),
    os.path.expandvars(r"%LOCALAPPDATA%\piper\voices"),               # Windows
    os.path.expanduser("~/.local/share/piper/voices"),                # Linux/macOS
]
DIR_VOZES = next((d for d in DIR_VOZES_POR_BLOQUE if d and os.path.isdir(d)),
                 DIR_VOZES_POR_BLOQUE[-1])
VOZ_DEFECTO = "es_MX-claude-high"
SILENCIO_FRASE = 0.0   # 0 = como los MP3 incluidos en la app (sin pausa final larga)

# espeak-ng (respaldo robótico)
VELOCIDAD = 140     # palabras por minuto
TONO = 45
AMPLITUD = 180
VOZ_ESPEAK = "es+f3"

# Modelos de Vosk para verificar (el mismo que usa la app para escuchar al niño)
CARPETAS_VOSK = [
    os.path.join(RAIZ, "modelos", "vosk-model-small-es-0.3"),
    os.path.expandvars(r"%LOCALAPPDATA%\kokoro\vosk-model-small-es-0.3"),
    os.path.expanduser("~/.local/share/vosk/vosk-model-small-es-0.3"),
]

# Textos de la interfaz que se pronuncian
UI = [
    "Hola, soy tu voz", "Voz activada", "Voz de la app",
    "Elige una opción para empezar", "¡Muy bien!", "Muy bien",
    "Formar Frases", "Ajustes", "Anterior", "Siguiente",
    "Borrar", "Repetir frase", "Volver", "Familia", "Necesidades",
    "Colores", "Formas", "Números", "Animales", "Comidas",
    "Emociones", "Ropa", "Escuela",
]

# Textos para comparar voces (con --muestra). Incluyen las palabras que han
# dado problemas de pronunciación para poder comparar voz por voz.
TEXTOS_MUESTRA = [
    "rojo", "rosa", "mamá", "tío", "bebé", "baño", "ayuda", "rectángulo", "cruz",
    "uno", "seis", "ocho", "pez", "ratón", "pollo", "pantalón", "sombrero",
    "gafas", "El perro juega", "¡Muy bien!",
    # palabras señaladas por la auditoría fonética
    "jabón", "ropa", "hijo", "gato", "agua", "zumo", "silla", "ocho",
]

# Carpeta extra: voz por defecto a velocidad más lenta (más claridad)
CARPETA_LENTA = VOZ_DEFECTO + "-lento"
ESCALA_LENTA = 1.25


# ------------------------------------------------------------------ lectura
def leer_claves(ruta):
    texto = open(ruta, encoding="utf-8").read()
    return re.findall(r'"([^"]+)":\s*\d+,', texto)


def leer_frases(ruta):
    """Frases de js/data/frases.js: solo los objetos con id, no los ejemplos
    de los comentarios de cabecera."""
    texto = open(ruta, encoding="utf-8").read()
    frases = []
    for bloque in re.finditer(r'id:\s*"f\d+"[^{}]*?palabras:\s*\[(.*?)\]', texto, re.S):
        palabras = re.findall(r't:\s*"([^"]+)"', bloque.group(1))
        if palabras:
            frases.append(" ".join(palabras))
    return frases


def nombre_fichero(texto):
    """Nombre seguro de fichero: '¡Muy bien!' -> 'muy-bien'.
    También evita los nombres reservados de Windows (CON, AUX, NUL, PRN,
    COM1…, LPT1…): si no, Git no puede hacer checkout en Windows."""
    t = unicodedata.normalize("NFD", texto.lower())
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    t = re.sub(r"[^a-z0-9]+", "-", t).strip("-")
    if not t:
        return "audio"
    if t in RESERVADO_WINDOWS:
        t = "palabra-" + t
    return t


# ------------------------------------------------------- herramientas de SO
def hay(cmd):
    return shutil.which(cmd) is not None


def ffmpeg_bin():
    """ffmpeg en el PATH o el paquete de winget (ruta con hash variable)."""
    f = shutil.which("ffmpeg")
    if f:
        return f
    pat = os.path.expandvars(
        r"%LOCALAPPDATA%\Microsoft\WinGet\Packages\Gyan.FFmpeg_*\ffmpeg-*\bin\ffmpeg.exe")
    hits = sorted(glob_pat(pat))
    return hits[-1] if hits else None


def glob_pat(patron):
    import glob
    return glob.glob(patron)


# --------------------------------------------------- correcciones de voz
def cargar_correcciones():
    """tools/pronunciacion.json -> {"motor": {"palabra": ["grafía alternativa"]}}"""
    if not os.path.exists(CORRECCIONES):
        return {}
    try:
        datos = json.load(open(CORRECCIONES, encoding="utf-8"))
    except (ValueError, OSError) as e:
        print("  ! no puedo leer tools/pronunciacion.json:", e)
        return {}
    return {k: v for k, v in datos.items() if not k.startswith("_")}


def plan(texto, motor, correcciones):
    """Qué se le manda al motor: (grafía, velocidad).

    En tools/pronunciacion.json cada palabra admite dos formas:
        "jabón": ["javón"]                              solo otra grafía
        "ropa":  {"grafia": "hropa", "velocidad": 1.06}  grafía y/o velocidad
    """
    v = correcciones.get(motor, {}).get(texto)
    if v is None:
        return texto, 1.0
    if isinstance(v, list):
        return (str(v[0]) if v else texto), 1.0
    if isinstance(v, dict):
        return str(v.get("grafia", texto)), float(v.get("velocidad", 1.0))
    return str(v), 1.0


def alternativas_de(palabra, correcciones, motor):
    v = correcciones.get(motor, {}).get(palabra)
    if isinstance(v, list):
        return [str(x) for x in v]
    if isinstance(v, dict):
        return [str(v["grafia"])] if v.get("grafia") else []
    return [str(v)] if v else []


# --------------------------------------------------------------- localizar
def piper_binario():
    """piper.exe (Windows) o el binario del venv de Python / del sistema."""
    for ruta in PIPER_CANDIDATOS:
        if ruta and os.path.exists(ruta) and os.access(ruta, os.X_OK):
            return ruta
    return "piper" if hay("piper") else None


def voces_piper():
    if not os.path.isdir(DIR_VOZES):
        return []
    return sorted(f[:-5] for f in os.listdir(DIR_VOZES) if f.endswith(".onnx"))


def ruta_voz(nombre):
    """Devuelve la ruta .onnx de una voz (admite coincidencia parcial)."""
    for v in voces_piper():
        if v == nombre or v.startswith(nombre):
            return os.path.join(DIR_VOZES, v + ".onnx")
    return None


def carpeta_kokoro():
    for c in CARPETAS_KOKORO:
        if c and os.path.exists(os.path.join(c, "model.onnx")):
            return c
    return None


def carpeta_vosk():
    for c in CARPETAS_VOSK:
        if c and os.path.exists(os.path.join(c, "final.mdl")):
            return c
    return None


def hay_ffmpeg():
    return bool(ffmpeg_bin()) or hay("lame")


# --------------------------------------------------------------- sintetizar
def a_mp3(wav, destino_mp3):
    # 96 kbps mono: calidad clara para consonantes (r, s, p…) sin apenas pesar
    ff = ffmpeg_bin()
    if ff:
        cmd = [ff, "-y", "-loglevel", "error", "-i", wav,
               "-codec:a", "libmp3lame", "-b:a", "96k", "-ac", "1", destino_mp3]
    elif hay("lame"):
        cmd = ["lame", "--quiet", "-b", "96", "--mono", wav, destino_mp3]
    else:
        nuevo = destino_mp3[:-4] + ".wav"
        os.replace(wav, nuevo)
        return nuevo
    r = subprocess.run(cmd, capture_output=True)
    if os.path.exists(wav):
        os.remove(wav)
    if r.returncode != 0:
        print("  ! fallo al convertir:", r.stderr.decode()[:120])
        return False
    return destino_mp3


def wav_desde_samples(samples, tasa, ruta, silencio_antes=0.0, silencio_despues=0.0):
    """Graba en WAV lo que devuelve sherpa-onnx (enteros o flotantes).

    El silencio de respeto importa: sin él, las palabras cortas empiezan cortadas
    y ni el reconocedor de la app (Vosk) ni el oído del niño las captan bien.
    """
    import numpy as np
    s = np.asarray(samples)
    if s.dtype != np.int16:
        s = (np.clip(s, -1, 1) * 32767).astype(np.int16) if s.dtype.kind == "f" \
            else s.astype(np.int16)
    if silencio_antes or silencio_despues:
        antes = np.zeros(int(round(silencio_antes * tasa)), dtype=np.int16)
        despues = np.zeros(int(round(silencio_despues * tasa)), dtype=np.int16)
        s = np.concatenate([antes, s, despues])
    with wave.open(ruta, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(tasa)
        w.writeframes(s.tobytes())


class MotorKokoro:
    """Kokoro-82M con sherpa-onnx (modelo multi-idioma v1.0, español con espeak-ng)."""

    nombre = "kokoro"

    def __init__(self, voz):
        if voz not in VOCES_KOKORO:
            raise SystemExit(
                f"Voz de Kokoro desconocida: {voz}. "
                f"Disponibles: {', '.join(f'{k} (sid {v})' for k, v in VOCES_KOKORO.items())}")
        carp = carpeta_kokoro()
        if not carp:
            raise SystemExit(
                "No encuentro el modelo de Kokoro (kokoro-multi-lang-v1_0).\n"
                "Instálalo como se explica arriba, o indica su carpeta con la variable\n"
                "de entorno KOKORO_DIR.")
        try:
            import sherpa_onnx
        except ImportError:
            raise SystemExit("Falta sherpa-onnx:  python3 -m pip install sherpa-onnx==1.13.8\n"
                             "(la versión 2.x quita espeak-ng y deja de funcionar el español)")
        if sys.version_info >= (3, 14):
            pass    # probado con sherpa-onnx 1.13.8
        cfg = sherpa_onnx.OfflineTtsConfig(
            model=sherpa_onnx.OfflineTtsModelConfig(
                kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(
                    model=os.path.join(carp, "model.onnx"),
                    voices=os.path.join(carp, "voices.bin"),
                    tokens=os.path.join(carp, "tokens.txt"),
                    data_dir=os.path.join(carp, "espeak-ng-data"),
                    lang="es"),
                num_threads=6),
            max_num_sentences=1)
        self.tts = sherpa_onnx.OfflineTts(cfg)
        self.sid = VOCES_KOKORO[voz]
        self.etiqueta = f"Kokoro · {voz} (sid {self.sid}) · {os.path.basename(carp)}"

    def generar(self, texto, destino_mp3, longitud=1.0):
        wav = destino_mp3 + ".tmp.wav"
        try:
            audio = self.tts.generate(texto, sid=self.sid, speed=1.0 / longitud)
        except Exception as e:                      # noqa: BLE001
            print("  ! kokoro falló con:", texto, str(e)[:120])
            return False
        if not audio or not getattr(audio, "samples", None):
            print("  ! kokoro no devolvió audio para:", texto)
            return False
        wav_desde_samples(audio.samples, audio.sample_rate, wav,
                          SILENCIO_ANTES, SILENCIO_DESPUES)
        return a_mp3(wav, destino_mp3)


class MotorPiper:
    """Piper TTS envuelto igual que MotorKokoro, para poder usar --probar con él."""

    nombre = "piper"

    def __init__(self, voz_ruta):
        self.binario = piper_binario()
        if not (self.binario and voz_ruta):
            raise SystemExit("Piper no está instalado (binario + voz en las carpetas "
                             "indicadas arriba). Usa --motor kokoro o instala Piper.")
        self.voz = voz_ruta
        self.etiqueta = f"Piper · {os.path.basename(voz_ruta)}"

    def generar(self, texto, destino_mp3, longitud=1.0):
        return generar_piper(texto, destino_mp3, self.binario, self.voz, longitud)


def generar_piper(texto, destino_mp3, binario, voz, longitud=1.0):
    wav = destino_mp3 + ".tmp.wav"
    # piper-tts recibe el texto por la entrada estándar
    cmd = [binario, "--model", voz, "--output_file", wav,
           "--length_scale", str(longitud), "--sentence_silence", str(SILENCIO_FRASE)]
    r = subprocess.run(cmd, input=texto.encode("utf-8"), capture_output=True)
    if r.returncode != 0 or not os.path.exists(wav) or os.path.getsize(wav) < 200:
        if os.path.exists(wav):
            os.remove(wav)
        print("  ! piper falló con:", texto, r.stderr.decode()[:120])
        return False
    return a_mp3(wav, destino_mp3)


def generar_espeak(texto, destino_mp3):
    wav = destino_mp3 + ".tmp.wav"
    r = subprocess.run(
        ["espeak-ng", "-v", VOZ_ESPEAK, "-s", str(VELOCIDAD), "-p", str(TONO),
         "-a", str(AMPLITUD), "-w", wav, texto], capture_output=True)
    if r.returncode != 0 or not os.path.exists(wav) or os.path.getsize(wav) < 100:
        if os.path.exists(wav):
            os.remove(wav)
        print("  ! espeak falló con:", texto, r.stderr.decode()[:120])
        return False
    return a_mp3(wav, destino_mp3)


# ------------------------------------------------------------- verificación
def normalizar(t):
    t = unicodedata.normalize("NFD", str(t).lower())
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    t = re.sub(r"[^a-z0-9\s]", " ", t)
    return re.sub(r"\s+", " ", t).strip()


def similitud(a, b):
    """0..1: cuánto se parece lo que el ASR oyó con lo que queríamos decir."""
    x, y = normalizar(a), normalizar(b)
    if not x and not y:
        return 1.0
    if not x or not y:
        return 0.0
    m, n = len(x), len(y)
    prev = list(range(n + 1))
    for i in range(1, m + 1):
        fila = [i]
        for j in range(1, n + 1):
            fila.append(min(prev[j] + 1, fila[j - 1] + 1,
                            prev[j - 1] + (x[i - 1] != y[j - 1])))
        prev = fila
    return 1 - prev[n] / max(m, n)


class Verificador:
    """Transcribe los MP3 con Vosk (el mismo reconocedor de la app)."""

    def __init__(self, umbral=0.70):
        self.umbral = umbral
        modelo = carpeta_vosk()
        if not modelo:
            raise SystemExit(
                "--verificar necesita el modelo de Vosk descomprimido.\n"
                "  En la app viene comprimido: modelos/vosk-model-small-es-0.3.tar.gz\n"
                "  Descomprímelo (o usa una copia) y colócalo en modelos/vosk-model-small-es-0.3")
        try:
            from vosk import Model, KaldiRecognizer, SetLogLevel
        except ImportError:
            raise SystemExit("Falta vosk:  python3 -m pip install vosk")
        SetLogLevel(-1)
        self.model = Model(modelo)
        self.KaldiRecognizer = KaldiRecognizer
        if not ffmpeg_bin():
            raise SystemExit("--verificar necesita ffmpeg (para pasar el MP3 a 16 kHz).")

    def oir(self, mp3):
        ff = ffmpeg_bin()
        wav16 = mp3 + ".16k.wav"
        r = subprocess.run([ff, "-y", "-loglevel", "error", "-i", mp3,
                            "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", wav16],
                           capture_output=True)
        if r.returncode != 0 or not os.path.exists(wav16):
            return ""
        texto = ""
        try:
            with wave.open(wav16, "rb") as w:
                rec = self.KaldiRecognizer(self.model, w.getframerate())
                rec.SetWords(False)
                while True:
                    datos = w.readframes(4000)
                    if not datos:
                        break
                    rec.AcceptWaveform(datos)
                texto = json.loads(rec.FinalResult()).get("text", "")
        finally:
            if os.path.exists(wav16):
                os.remove(wav16)
        return texto

    def comprobar(self, textos_generados, correcciones, motor):
        """textos_generados: [(palabra, mp3)]. Devuelve [(palabra, oyido, sim, grafía)]."""
        avisos = []
        for i, (palabra, mp3) in enumerate(textos_generados, 1):
            oido = self.oir(mp3)
            s = similitud(palabra, oido)
            if s < self.umbral:
                g, _l = plan(palabra, motor, correcciones)
                avisos.append((palabra, oido, s, g))
            if i % 25 == 0:
                print(f"  verificado {i}/{len(textos_generados)}")
        return avisos


def refinar_tomas(palabra, mp3, verif, generador, intentos=3):
    """Kokoro (y cualquier red neuronal) no da siempre el mismo resultado: cambia
    la entonación y a veces añade un golpe sordo. Se generan varias tomas y se
    guarda la que mejor se entiende. Devuelve la mejor similitud conseguida."""
    mejor = similitud(palabra, verif.oir(mp3))
    try:
        mejor_audio = open(mp3, "rb").read()
    except OSError:
        return mejor
    tmp = mp3 + ".intento.mp3"     # la extensión importa: ffmpeg mira el sufijo
    for _n in range(intentos):
        if os.path.exists(tmp):
            os.remove(tmp)
        if not generador(palabra, tmp) or not os.path.exists(tmp):
            continue
        s = similitud(palabra, verif.oir(tmp))
        if s > mejor:
            mejor, mejor_audio = s, open(tmp, "rb").read()
        os.remove(tmp)
    with open(mp3, "wb") as fh:
        fh.write(mejor_audio)
    return mejor


def verificar_audios(verif, generado, correcciones, motor, generador, intentos, umbral):
    """Comprueba los MP3 con Vosk y, si algo no se entiende, re-genera esa
    palabra varias veces y se queda con la mejor toma. Devuelve las que siguen
    sin entenderse: [(palabra, oído, similitud, grafía usada)]."""
    avisos = verif.comprobar(generado, correcciones, motor)
    if avisos and intentos:
        print(f"El motor neuronal no da siempre el mismo audio: reintento {intentos} "
              "veces las palabras dudosas y me quedo con la mejor toma…")
        restantes = []
        for palabra, oido, s, g in avisos:
            mp3 = dict(generado)[palabra]
            s2 = refinar_tomas(palabra, mp3, verif, generador, intentos)
            if s2 < umbral:
                restantes.append((palabra, verif.oir(mp3), s2, g))
        avisos = restantes
    return avisos


# --------------------------------------------------------------------- main
def main():
    global SILENCIO_FRASE
    ap = argparse.ArgumentParser(description="Genera los MP3 de voz de la app")
    ap.add_argument("--motor", default="auto",
                    choices=["auto", "kokoro", "piper", "espeak"],
                    help="motor de voz (por defecto: auto, prefiere kokoro)")
    ap.add_argument("--voz", default=None,
                    help="nombre de la voz: ef_dora/em_alex/em_santa (kokoro) "
                         "o nombre de Piper (ver --listar-voces)")
    ap.add_argument("--listar-voces", action="store_true",
                    help="Muestra las voces instaladas de cada motor")
    ap.add_argument("--muestra", action="store_true",
                    help="Genera muestras de cada voz para compararlas")
    ap.add_argument("--verificar", action="store_true",
                    help="tras generar, comprueba con Vosk qué se entiende")
    ap.add_argument("--solo-verificar", action="store_true",
                    help="no genera nada: escucha los MP3 que hay en audio/ y mejora los dudosos")
    ap.add_argument("--probar", metavar="PALABRAS",
                    help="busca la grafía y velocidad que mejor se entienden para estas "
                         "palabras (separadas por comas); usa tools/pronunciacion.json")
    ap.add_argument("--velocidades", default="1.0,0.94,1.06,1.12",
                    help="con --probar: velocidades a intentar (separadas por comas)")
    ap.add_argument("--aplicar", action="store_true",
                    help="con --probar: guarda la mejora encontrada en tools/pronunciacion.json")
    ap.add_argument("--umbral", type=float, default=0.70,
                    help="similitud mínima para considerar correcta la pronunciación")
    ap.add_argument("--intentos", type=int, default=3,
                    help="con --verificar: cuántas veces se vuelve a generar una palabra "
                         "dudosa para quedarse con la mejor toma (0 = no reintentar)")
    ap.add_argument("--solo", help="generar solo estos textos (separados por comas)")
    ap.add_argument("--desde-fichero", metavar="TXT",
                    help="lista de palabras a generar (una por línea; p. ej. "
                         "tools/audios-nuevos.txt, la que crea tools/niveles-arasaac.py)")
    ap.add_argument("--silencio-frase", type=float, default=SILENCIO_FRASE,
                    help="pausa final en segundos que añade Piper (0 = como los MP3 de la app)")
    ap.add_argument("--sin-borrar", action="store_true",
                    help="no borrar los MP3 existentes (añadir/actualizar solo)")
    args = ap.parse_args()

    correcciones = cargar_correcciones()

    if args.listar_voces:
        print("Kokoro (recomendado, neuronal y natural):")
        carp = carpeta_kokoro()
        if carp:
            print("  modelo:", carp)
            for k, v in VOCES_KOKORO.items():
                print(f"  - {k}  (sid {v})")
        else:
            print("  (modelo no instalado: mira las instrucciones de arriba)")
        print("\nPiper:")
        voces = voces_piper()
        for v in voces:
            print("  -", v)
        if not voces:
            print("  (ninguna en", DIR_VOZES, ")")
        motor = elegir_motor(args.motor, avisar=False)
        print("\nMotor que se usaría:", motor)
        return

    motor = elegir_motor(args.motor)

    # --------- PROBAR grafías/velocidades hasta que Vosk entienda la palabra ---------
    if args.probar:
        if motor == "kokoro":
            mk = MotorKokoro(args.voz or VOZ_KOKORO_DEFECTO)
        elif motor == "piper":
            mk = MotorPiper(ruta_voz(args.voz or VOZ_DEFECTO))
        else:
            sys.exit("--probar sirve con los motores piper y kokoro.")
        verif = Verificador(args.umbral)
        print("Buscando la mejor forma de decir cada palabra con", mk.etiqueta)
        for p in [x.strip() for x in args.probar.split(",") if x.strip()]:
            print(f"\n{p}:")
            vel = tuple(float(x) for x in args.velocidades.split(",") if x.strip())
            res = probar_palabra(mk, verif, p, correcciones, motor, vel)
            for s, g, v, o in res[:8]:
                vel = "" if v == 1.0 else f" vel={v}"
                ok = "OK" if s >= args.umbral else "mal"
                print(f"   {ok}  {s:>4.2f}  grafía {g!r}{vel}  -> se oyó {o!r}")
            if res and res[0][0] >= args.umbral and (res[0][1] != p or res[0][2] != 1.0):
                mejor = res[0]
                if args.aplicar:
                    guardar_mejor(p, mejor[1], mejor[2], motor, correcciones)
                    print(f"   guardado en tools/pronunciacion.json: {p} -> "
                          f"{mejor[1]!r} (vel {mejor[2]})")
                else:
                    print(f"   propuesta: {p} -> {mejor[1]!r} (vel {mejor[2]}) "
                          "— repite con --aplicar para guardarlo")
            elif res and res[0][0] >= args.umbral:
                print("   suena bien tal cual: no hace falta corregir nada")
            else:
                print("   SIN MEJORA: ninguna grafía/velocidad se entiende bien "
                      "(cambiar de voz o aceptar así)")
        return

    # --------- MUESTRAS: una carpeta por voz + página para escuchar ---------
    if args.muestra:
        os.makedirs(CARPETA_MUESTRAS, exist_ok=True)
        generadas = []
        if motor == "kokoro":
            mk = MotorKokoro(args.voz or VOZ_KOKORO_DEFECTO)
            print("  muestras de", mk.etiqueta)
            carp = os.path.join(CARPETA_MUESTRAS, "kokoro-" + (args.voz or VOZ_KOKORO_DEFECTO))
            os.makedirs(carp, exist_ok=True)
            for t in TEXTOS_MUESTRA:
                if generar_kokoro_texto(mk, t, os.path.join(carp, nombre_fichero(t) + ".mp3"),
                                        correcciones):
                    generadas.append("kokoro-" + (args.voz or VOZ_KOKORO_DEFECTO))
        binario = piper_binario()
        for v in voces_piper():
            ruta_voz_ = os.path.join(DIR_VOZES, v + ".onnx")
            carp = os.path.join(CARPETA_MUESTRAS, v)
            os.makedirs(carp, exist_ok=True)
            for t in TEXTOS_MUESTRA:
                generar_piper(t, os.path.join(carp, nombre_fichero(t) + ".mp3"),
                              binario, ruta_voz_)
            generadas.append(v)
        html_pagina(generadas)
        return

    # ------------------------- MOTOR Y GENERADOR ----------------------------
    if motor == "kokoro":
        voz = args.voz or VOZ_KOKORO_DEFECTO
        mk = MotorKokoro(voz)
        generador = lambda t, d, l=1.0: generar_kokoro_texto(mk, t, d, correcciones)
        etiqueta = mk.etiqueta
    elif motor == "piper":
        binario = piper_binario()
        voces = voces_piper()
        if not (binario and voces):
            sys.exit("Piper no está instalado (venv en ~/.local/share/piper). "
                     "Usa --motor kokoro o instala Piper.")
        voz = ruta_voz(args.voz or VOZ_DEFECTO)
        if not voz:
            sys.exit("No encuentro la voz «%s». Disponibles: %s"
                     % (args.voz, ", ".join(voces)))
        generador = lambda t, d, l=1.0: generar_piper(t, d, binario, voz, l)
        etiqueta = f"Piper · {os.path.basename(voz)}"
        if not args.sin_borrar:
            os.makedirs(CARPETA_MUESTRAS, exist_ok=True)
            _ = CARPETA_LENTA      # la variante lenta solo aplica a Piper
    else:
        if not hay("espeak-ng"):
            sys.exit("Falta Kokoro (recomendado), Piper o espeak-ng.\n"
                     "  Kokoro: python3 -m pip install sherpa-onnx==1.13.8 + el modelo (ver arriba)\n"
                     "  espeak: sudo apt install espeak-ng ffmpeg")
        generador = lambda t, d, l=1.0: generar_espeak(t, d)
        etiqueta = "espeak-ng (voz robótica)"

    print("Motor:", etiqueta)
    if correcciones.get(motor):
        print(f"Correcciones de pronunciación aplicadas: {len(correcciones[motor])} "
              f"(tools/pronunciacion.json)")

    if args.solo_verificar:
        with open(SALIDA_JS, encoding="utf-8") as fh:
            js = fh.read()
        mapa_previo = json.loads(js.split("window.SONIDOS =", 1)[1].rsplit(";", 1)[0])
        generado = [(p, os.path.join(CARPETA_AUDIO, f)) for p, f in mapa_previo.items()
                    if os.path.exists(os.path.join(CARPETA_AUDIO, f))]
        v = Verificador(args.umbral)
        print(f"\nEscuchando los {len(generado)} MP3 que ya están en audio/ "
              f"(umbral {args.umbral})…")
        avisos = verificar_audios(v, generado, correcciones, motor, generador,
                                  args.intentos, args.umbral)
        print(f"Entendidas: {len(generado) - len(avisos)}/{len(generado)}")
        if avisos:
            print("\nPalabras que siguen sin entenderse:")
            for p, o, s, g in sorted(avisos, key=lambda x: x[2]):
                print(f"  {s:>4.2f}  {p:<24} se oyó {o!r}")
        return

    os.makedirs(CARPETA_AUDIO, exist_ok=True)
    if not args.sin_borrar and not args.solo:
        for f in os.listdir(CARPETA_AUDIO):
            if f.endswith((".mp3", ".wav")):
                os.remove(os.path.join(CARPETA_AUDIO, f))

    pictos = leer_claves(os.path.join(RAIZ, "js", "data", "pictos.js"))
    # Sección restringida (opcional): sus palabras también necesitan MP3
    ruta_cuerpo = os.path.join(RAIZ, "js", "data", "cuerpo.js")
    if os.path.exists(ruta_cuerpo):
        pictos += leer_claves(ruta_cuerpo)
    frases = leer_frases(os.path.join(RAIZ, "js", "data", "frases.js"))
    sueltas = set()
    for f in frases:
        sueltas.update(f.split())

    textos = []
    if args.desde_fichero:
        with open(args.desde_fichero, encoding="utf-8") as fh:
            for linea in fh:
                t = linea.strip()
                if t and not t.startswith("#") and t not in textos:
                    textos.append(t)
    else:
        for t in list(pictos) + frases + UI + sorted(sueltas):
            if t not in textos:
                textos.append(t)
    if args.solo:
        queridos = [x.strip() for x in args.solo.split(",") if x.strip()]
        textos = [t for t in textos if t in queridos] or queridos

    # Con --sin-borrar se respeta lo que ya estaba: los MP3 que siguen en audio/
    # mantienen su entrada en js/data/sonidos.js (así el contenido Básico no cambia
    # cuando solo se quieren añadir las palabras del nivel Medio).
    mapa, base_usada = {}, {}
    if args.sin_borrar and os.path.exists(SALIDA_JS):
        try:
            previo = json.loads(open(SALIDA_JS, encoding="utf-8").read()
                                .split("window.SONIDOS =", 1)[1].rsplit(";", 1)[0])
        except (ValueError, IndexError):
            previo = {}
        for palabra, fich in previo.items():
            if os.path.exists(os.path.join(CARPETA_AUDIO, fich)):
                mapa[palabra] = fich
                base_usada.setdefault(fich[:-4], 1)
        textos = [t for t in textos if t not in mapa]
        print(f"Se conservan {len(mapa)} audios que ya estaban y se añaden "
              f"{len(textos)} nuevos.")
    for i, t in enumerate(textos, 1):
        base = nombre_fichero(t)
        n = base_usada.get(base, 0) + 1
        base_usada[base] = n
        nombre = base if n == 1 else f"{base}-{n}"
        destino = os.path.join(CARPETA_AUDIO, nombre + ".mp3")

        res = generador(t, destino)
        if res:
            mapa[t] = os.path.basename(res)
        if i % 25 == 0:
            print(f"  ... {i}/{len(textos)}")

    if args.solo:
        print("\n(--solo: no reescribo js/data/sonidos.js para no perder el resto)")
    else:
        contenido = '''/* ============================================================================
   SECCIÓN: SONIDOS-LOCALES  (js/data/sonidos.js)
   ---------------------------------------------------------------------------
   Qué controla: los MP3 de voz incluidos en la app (respaldo cuando el
   dispositivo no tiene voces instaladas o el usuario elige "Voz de la app").
   Se genera automáticamente con tools/generar-audios.py — NO editar a mano.
   Para regenerar o cambiar de voz:
       python3 tools/generar-audios.py --motor kokoro --voz ef_dora
   y después sube CACHE_VERSION en sw.js (SECCIÓN: PWA-OFFLINE).
   ========================================================================== */
window.SONIDOS = '''
        contenido += json.dumps(mapa, ensure_ascii=False, indent=2, sort_keys=True)
        contenido += ";\n"
        open(SALIDA_JS, "w", encoding="utf-8").write(contenido)
        print("Fichero:", SALIDA_JS)

    total = sum(os.path.getsize(os.path.join(CARPETA_AUDIO, f))
                for f in os.listdir(CARPETA_AUDIO) if f.endswith(".mp3"))
    print(f"\nListo: {len(mapa)} audios nuevos, {total/1024/1024:.1f} MB en audio/")

    if args.verificar:
        v = Verificador(args.umbral)
        print(f"\nVerificando con Vosk (umbral {args.umbral})…")
        generado = [(t, os.path.join(CARPETA_AUDIO, mapa[t]))
                    for t in textos if t in mapa]
        avisos = verificar_audios(v, generado, correcciones, motor, generador,
                                  args.intentos, args.umbral)
        print(f"Entendidas: {len(generado) - len(avisos)}/{len(generado)}")
        if avisos:
            print("\nPalabras con pronunciación dudosa:")
            for p, o, s, g in sorted(avisos, key=lambda x: x[2]):
                extra = f"   (grafía usada: {g!r})" if g != p else ""
                print(f"  {s:>4.2f}  {p:<24} se oyó {o!r}{extra}")
            print("\nAñade una grafía alternativa en tools/pronunciacion.json y vuelve a")
            print("ejecutar con --solo \"PALABRA\" --verificar hasta que se entienda.")
    else:
        print("Consejo: añade --verificar para comprobar con Vosk que se entienden todo.")


def generar_kokoro_texto(mk, texto, destino, correcciones):
    g, l = plan(texto, "kokoro", correcciones)
    return mk.generar(g, destino, l)


def probar_palabra(mk, verif, palabra, correcciones, motor="kokoro",
                   velocidades=(1.0, 0.94, 1.06, 1.12)):
    """Prueba grafías (la normal y las alternativas) y velocidades, y ordena por
    lo que Vosk entiende mejor. Devuelve [(sim, grafía, velocidad, oyido)]."""
    grafias = [palabra] + [g for g in alternativas_de(palabra, correcciones, motor)
                           if g != palabra]
    # La prosodia tambien cambia el resultado: un punto final hace que la voz
    # cierre la palabra en vez de arrastrarla (o de anadirle un golpe extra).
    variantes = []
    for g in grafias:
        variantes.append(g)
        if not g.rstrip().endswith((".", "!", "?")):
            variantes.append(g.rstrip() + ".")
    prueba = os.path.join(os.environ.get("TEMP", "/tmp"), "_prueba_picto.mp3")
    resultados = []
    for g in variantes:
        for v in velocidades:
            if os.path.exists(prueba):
                os.remove(prueba)
            if not mk.generar(g, prueba, v):
                continue
            oido = verif.oir(prueba)
            resultados.append((similitud(palabra, oido), g, v, oido))
    if os.path.exists(prueba):
        os.remove(prueba)
    resultados.sort(key=lambda r: (-r[0], r[2] != 1.0))
    return resultados


def guardar_mejor(palabra, grafia, velocidad, motor, correcciones):
    """Escribe la corrección ganadora en tools/pronunciacion.json."""
    if not os.path.exists(CORRECCIONES):
        datos = {"_notas": NOTAS_CORRECCIONES}
    else:
        datos = json.load(open(CORRECCIONES, encoding="utf-8"))
    bloque = datos.setdefault(motor, {})
    if velocidad == 1.0:
        bloque[palabra] = [grafia]
    else:
        bloque[palabra] = {"grafia": grafia, "velocidad": velocidad}
    with open(CORRECCIONES, "w", encoding="utf-8") as fh:
        json.dump(datos, fh, ensure_ascii=False, indent=2, sort_keys=True)
        fh.write("\n")
    correcciones.setdefault(motor, {})[palabra] = bloque[palabra]


def elegir_motor(pedido, avisar=True):
    if pedido != "auto":
        return pedido
    if piper_binario() and voces_piper():
        return "piper"
    if carpeta_kokoro():
        return "kokoro"
    if avisar:
        print("No hay Piper ni Kokoro: usaré espeak-ng (voz robótica).")
    return "espeak"


def html_pagina(generadas):
    voces_html = sorted(set(generadas))
    filas = []
    for voz in voces_html:
        celdas = "".join(
            f'<div><p>{t}</p><audio controls preload="none" src="{voz}/{nombre_fichero(t)}.mp3"></audio></div>'
            for t in TEXTOS_MUESTRA if os.path.exists(
                os.path.join(CARPETA_MUESTRAS, voz, nombre_fichero(t) + ".mp3")))
        filas.append(f"<section><h2>{voz}</h2>{celdas}</section>")
    html = ("<!doctype html><meta charset='utf-8'><title>Comparar voces</title>"
            "<style>body{font-family:sans-serif;max-width:900px;margin:24px auto;padding:0 16px}"
            "section{border:1px solid #ddd;border-radius:14px;padding:14px;margin:14px 0}"
            "div{display:flex;gap:12px;align-items:center;justify-content:space-between}"
            "p{margin:4px 0;flex:1}</style>"
            "<h1>Compara las voces</h1><p>Elige la que te guste y ejecuta:<br>"
            "<code>python3 tools/generar-audios.py --motor kokoro --voz ef_dora</code></p>"
            + "".join(filas))
    open(os.path.join(CARPETA_MUESTRAS, "index.html"), "w", encoding="utf-8").write(html)
    print("\nAbre tools/voces-ejemplo/index.html en el navegador para escucharlas.")


if __name__ == "__main__":
    main()
