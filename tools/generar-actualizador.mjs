#!/usr/bin/env node
/* ============================================================================
   SECCIÓN: ACTUALIZADOR (tools/generar-actualizador.mjs)
   ---------------------------------------------------------------------------
   Qué hace: crea `latest.json`, el manifiesto que lee el plugin updater de
   Tauri (tauri.conf → plugins.updater.endpoints apunta a la rama
   `actualizaciones` del repo, servida por raw.githubusercontent.com).

   Entrada: la carpeta de artefactos de la CI (los instaladores + sus `.sig`,
   que escribe `tauri build` cuando hay TAURI_SIGNING_PRIVATE_KEY).
   Salida:  latest.json en la raíz (lo sube el job `actualizador`).

   Formato del manifiesto (ver tauri-plugin-updater → RemoteRelease):
     {
       "version":  "0.3.5",                       ← igual que tauri.conf
       "pub_date": "2026-12-19T18:00:00.000Z",    ← RFC3339
       "notes":    "…",
       "platforms": {
         "<os>-<arch>-<bundle_type>": {           ← la clave que busca el updater
           "signature": "<contenido del .sig>",   ← base64, tal cual
           "url":        "…/releases/download/…"
         }
       }
     }

   Claves (tauri-plugin-updater → Installer::name):
     windows-x86_64-nsis · windows-x86_64-msi
     linux-x86_64-appimage · linux-x86_64-deb · linux-x86_64-rpm
     darwin-aarch64-app  (el .app.tar.gz; el .dmg es para instalación manual)

   Ojo: el updater busca PRIMERO `<os>-<arch>-<bundle_type>` y después
   `<os>-<arch>`; por eso se dan las tres variantes de Linux: cada instalador
   actualiza al que el usuario tiene (si no, un usuario de .deb recibiría un
   AppImage y dpkg fallaría).

   Uso:
     node tools/generar-actualizador.mjs [carpeta-de-artefactos]
   ============================================================================ */
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, isAbsolute } from "node:path";

const RAIZ = process.cwd();
const CARPETA = process.argv[2] || "artefactos";

const conf = JSON.parse(readFileSync(join(RAIZ, "src-tauri", "tauri.conf.json"), "utf8"));
const VER = conf.version;
const TAG = `v-app-v${VER}`;
const BASE = `PictoAmigos-${VER}`;
const REPO = process.env.GITHUB_REPOSITORY || "MusiCrazyJavier/pictoamigos";
const urlDe = (nombre) =>
  `https://github.com/${REPO}/releases/download/${TAG}/${encodeURIComponent(nombre)}`;

/* Qué ficheros interesan: (coincidencia, nombre final en el release, clave). */
const MAPA = [
  { fin: (n) => n.endsWith(".exe"),      nombre: `1-${BASE}-Windows.exe`,     clave: "windows-x86_64-nsis" },
  { fin: (n) => n.endsWith(".msi"),      nombre: `2-${BASE}-Windows.msi`,     clave: "windows-x86_64-msi" },
  { fin: (n) => n.endsWith(".AppImage"), nombre: `4-${BASE}-Linux.AppImage`,  clave: "linux-x86_64-appimage" },
  { fin: (n) => n.endsWith(".deb"),      nombre: `5-${BASE}-Linux.deb`,       clave: "linux-x86_64-deb" },
  { fin: (n) => n.endsWith(".rpm"),      nombre: `6-${BASE}-Linux.rpm`,       clave: "linux-x86_64-rpm" },
  { fin: (n) => n.endsWith(".tar.gz"),   nombre: `8-${BASE}.tar.gz`,          clave: "darwin-aarch64-app" }
];

/** Búsqueda recursiva de ficheros. */
function listar(dir, salida = []) {
  let hijos = [];
  try { hijos = readdirSync(dir); } catch (e) { return salida; }
  for (const h of hijos) {
    const ruta = join(dir, h);
    if (statSync(ruta).isDirectory()) listar(ruta, salida);
    else salida.push(ruta);
  }
  return salida;
}

const carpeta = isAbsolute(CARPETA) ? CARPETA : join(RAIZ, CARPETA);
const ficheros = listar(carpeta);
const platforms = {};
const faltan = [];

/* El nombre lleva la versión SOLO si la trae (el .tar.gz de macOS sale como
   `PictoAmigos_aarch64.app.tar.gz`, sin número): mismo criterio que
   tools/publicar-instaladores.sh. */
const esDeEstaVersion = (f) => {
  const n = f.split(/[\\/]/).pop();
  return !/\d+\.\d+\.\d+/.test(n) || n.includes(VER);
};

for (const regla of MAPA) {
  const origen = ficheros.find((f) => regla.fin(f) && esDeEstaVersion(f));
  if (!origen) { faltan.push(regla.nombre); continue; }

  const sig = origen + ".sig";
  let firma;
  try { firma = readFileSync(sig, "utf8").trim(); }
  catch (e) {
    console.error(`  ✗ falta la firma: ${sig}`);
    console.error("    (¿TAURI_SIGNING_PRIVATE_KEY no estaba en la build?)");
    process.exit(1);
  }
  if (!firma) { console.error(`  ✗ firma vacía: ${sig}`); process.exit(1); }

  platforms[regla.clave] = { signature: firma, url: urlDe(regla.nombre) };
  console.log(`  ✓ ${regla.clave} → ${regla.nombre}`);
}

if (faltan.length) console.log(`  · no están en esta plataforma: ${faltan.join(", ")}`);
if (!Object.keys(platforms).length) {
  console.error(`No encontré instaladores de la ${VER} en ${CARPETA}.`);
  process.exit(1);
}

const manifiesto = {
  version: VER,
  pub_date: new Date().toISOString(),
  notes: `PictoAmigos ${VER} (alpha) — mejoras y correcciones.`,
  platforms
};

writeFileSync(join(RAIZ, "latest.json"), JSON.stringify(manifiesto, null, 2) + "\n");
console.log(`\nlatest.json escrito: ${Object.keys(platforms).length} plataforma(s) · versión ${VER}`);
