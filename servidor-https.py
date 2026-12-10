#!/usr/bin/env python3
# ============================================================================
# SECCIÓN: SERVIDOR-LOCAL-HTTPS  (servidor-https.py)
# ---------------------------------------------------------------------------
# Qué hace: sirve la app por HTTPS en local, para poder usarla en la RED
#   (por ejemplo desde el móvil apuntando a la IP del ordenador) con el
#   MICRÓFONO funcionando: los navegadores solo dejan usar getUserMedia en
#   contextos seguros (https:// o localhost). En http://192.168.x.x el
#   micrófono está bloqueado; con este servidor deja de estarlo.
#
# Uso:
#   python3 servidor-https.py                # https://localhost:8143
#   python3 servidor-https.py --puerto 8443  # otro puerto
#   python3 servidor-https.py --carpeta dist # servir otra carpeta
#
# Windows y Linux (necesita Python3; el certificado se genera solo la primera
# vez en .certificado/ y se reutiliza después).
#
# El certificado es AUTOGENERADO (autosignado): el navegador mostrará un
# aviso la primera vez. Hay que entrar por «Avanzado → Continuar/aceptar».
# Una vez dentro, la página ya es un contexto seguro y el micrófono funciona.
# ============================================================================
import argparse
import ipaddress
import os
import shutil
import socket
import ssl
import subprocess
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

RAIZ = Path(__file__).resolve().parent
CARPETA_CERT = RAIZ / ".certificado"
CERT = CARPETA_CERT / "cert.pem"
CLAVE = CARPETA_CERT / "clave.pem"


def ip_local():
    """IP por la que este equipo se ve en la red local (la que usará el móvil)."""
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))          # no se envía nada: solo para saber la ruta
        ip = s.getsockname()[0]
        s.close()
        return ip if not ip.startswith("127.") else None
    except Exception:
        return None


def generar_certificado(ip):
    """Crea certificado y clave la primera vez. Prefiere openssl; si no está,
    usa la librería `cryptography` (pip install cryptography)."""
    if CERT.exists() and CLAVE.exists():
        return

    CARPETA_CERT.mkdir(exist_ok=True)
    alt = "DNS:localhost,IP:127.0.0.1"
    if ip:
        alt += ",IP:" + ip

    openssl = shutil.which("openssl")
    if openssl:
        cmd = [
            openssl, "req", "-x509", "-newkey", "rsa:2048", "-nodes",
            "-keyout", str(CLAVE), "-out", str(CERT),
            "-days", "3650", "-subj", "/CN=pictoamigos.local",
            "-addext", "subjectAltName=" + alt,
        ]
        try:
            subprocess.run(cmd, check=True, capture_output=True)
            print("  certificado generado con openssl")
            return
        except Exception as e:
            print("  openssl no pudo generarlo:", getattr(e, "stderr", e))

    try:
        from datetime import datetime, timedelta, timezone
        from cryptography import x509
        from cryptography.hazmat.primitives import hashes, serialization
        from cryptography.hazmat.primitives.asymmetric import rsa

        clave = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        ahora = datetime.now(timezone.utc)
        cert = (
            x509.CertificateBuilder()
            .subject_name(x509.Name([x509.NameAttribute(x509.oid.NameOID.COMMON_NAME, "pictoamigos.local")]))
            .issuer_name(x509.Name([x509.NameAttribute(x509.oid.NameOID.COMMON_NAME, "pictoamigos.local")]))
            .public_key(clave.public_key())
            .serial_number(x509.random_serial_number())
            .not_valid_before(ahora - timedelta(days=1))
            .not_valid_after(ahora + timedelta(days=3650))
            .add_extension(x509.SubjectAlternativeName([
                x509.DNSName("localhost"),
                x509.IPAddress(ipaddress.ip_address("127.0.0.1")),
            ] + ([x509.IPAddress(ipaddress.ip_address(ip))] if ip else [])),
                critical=False,
            )
            .sign(clave, hashes.SHA256())
        )
        CLAVE.write_bytes(
            clave.private_bytes(serialization.Encoding.PEM,
                                serialization.PrivateFormat.TraditionalOpenSSL,
                                serialization.NoEncryption()))
        CERT.write_bytes(cert.public_bytes(serialization.Encoding.PEM))
        print("  certificado generado con la librería cryptography")
        return
    except ImportError:
        pass

    raise SystemExit(
        "\nNo se pudo crear el certificado HTTPS.\n"
        "Instala openssl (Linux: sudo apt install openssl / ya viene en macOS)\n"
        "o la librería de Python:  pip install cryptography\n"
    )


class Manejador(SimpleHTTPRequestHandler):
    """Sirve los ficheros con tipos MIME correctos (el .webp y los .mp3)."""

    def do_GET(self):
        # Los navegadores piden /favicon.ico por convención; el de la app está
        # en /icons/favicon.png, así que se redirige en vez de devolver un404
        # (que ensucia la consola del servidor y del navegador).
        if self.path.split("?")[0] in ("/favicon.ico", "/favicon.png"):
            self.path = "/icons/favicon.png"
        super().do_GET()

    def end_headers(self):
        # sin caché: así siempre se ve la última versión al desarrollar
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, formato, *args):
        sys.stdout.write("  " + (formato % args) + "\n")


def main():
    # Sin esto, con la salida redirigida a un fichero todo aparece al final
    # (Python bufferea stdout) y no se ve nada mientras funciona.
    try:
        sys.stdout.reconfigure(line_buffering=True)
    except Exception:
        pass

    parser = argparse.ArgumentParser(description="Sirve PictoAmigos por HTTPS en local")
    parser.add_argument("--puerto", type=int, default=8143, help="puerto (por defecto 8143)")
    parser.add_argument("--carpeta", default=str(RAIZ), help="carpeta a servir")
    parser.add_argument("--sin-ip", action="store_true", help="no mostrar la URL de red")
    args = parser.parse_args()

    carpeta = Path(args.carpeta).resolve()
    if not (carpeta / "index.html").exists():
        raise SystemExit(f"En {carpeta} no hay index.html: usa --carpeta RUTA")

    ip = None if args.sin_ip else ip_local()
    generar_certificado(ip)

    contexto = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    contexto.load_cert_chain(certfile=str(CERT), keyfile=str(CLAVE))

    httpd = ThreadingHTTPServer(("0.0.0.0", args.puerto), Manejador)
    httpd.socket = contexto.wrap_socket(httpd.socket, server_side=True)

    print()
    print("  PictoAmigos por HTTPS — pulsa Ctrl+C para detener")
    print("  ===============================================")
    print(f"  · Este equipo:    https://localhost:{args.puerto}/")
    if ip:
        print(f"  · Desde el móvil:  https://{ip}:{args.puerto}/")
    print("  ===============================================")
    print()
    print("  ⚠ EL AVISO DE «NO SEGURO» ES ESPERADO")
    print("    El certificado es autofirmado (se genera en esta carpeta), así")
    print("    que el navegador lo marca como no confiable. NO es un fallo.")
    print()
    print("    · EN EL ORDENADOR no hace falta esto: abre en su lugar")
    print(f"        http://localhost:8137      (servidor normal)")
    print("      «localhost» ya es un contexto seguro → el micrófono funciona")
    print("      y NO sale ningún aviso. Usa este script SOLO para el móvil.")
    print()
    print("    · EN EL MÓVIL (primera vez), una de estas dos:")
    print("        a) Aceptar el aviso: «Avanzado» → continuar/aceptar el riesgo.")
    print("           En Chrome para Android a veces hay que escribir")
    print("           thisisunsafe en la página de aviso.")
    print("        b) Instalar el certificado como confiable (no vuelve a salir):")
    print(f"           copia al móvil  {CERT.name}  y en")
    print("           Ajustes → Seguridad → Cifrado y credenciales →")
    print("           Instalar certificado → Certificado CA.")
    print()
    print("    Una vez dentro, la página es un contexto SEGURO y el micrófono")
    print("    de la práctica de pronunciación funciona. Ctrl+C para salir.")
    print()

    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nServidor detenido.")
        httpd.server_close()


if __name__ == "__main__":
    main()
