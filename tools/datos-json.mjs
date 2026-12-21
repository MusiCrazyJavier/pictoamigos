/* ============================================================================
   SECCIÓN: DATOS-JSON (tools/datos-json.mjs)
   ---------------------------------------------------------------------------
   Qué hace: convierte TODOS los ficheros de datos de la app (`js/data/… .js`)
   en UN solo `logica/src/datos/datos.json` para el crate `logica/` de Rust.

   Por qué con `vm` y no con un parser casero:
     · los ficheros llevan comentarios de bloque DENTRO del objeto (p. ej.
       «Correcciones de pronombres: …»), lo que rompe `JSON.parse`;
     · además NO se pueden evaluar uno a uno: `cuerpo.js` hace
       `Object.assign(window.PICTOS, window.PICTOS_CUERPO)`, así que el
       PICTOS que ve la app es el FUSIONADO. Evaluar todo en el MISMO sandbox
       y en el MISMO ORDEN que index.html da exactamente el mismo estado que
       el navegador → paridad garantizada.

   Los .js siguen siendo LA FUENTE (los leen la web y el resto del código);
   este script solo genera la copia para Rust. Se ejecuta desde
   preparar-dist.mjs y también a mano:

     node tools/datos-json.mjs

   Salida: logica/src/datos/datos.json  (GENERADA — no editar a mano).
   ============================================================================ */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const ORIGEN = join(RAIZ, "js", "data");
const DESTINO = join(RAIZ, "logica", "src", "datos");

/* Mismo orden que <script src="js/data/…"> en index.html (sin version.js:
   la versión la manda tauri.conf.json, no este fichero). */
const EN_ORDEN = [
  "pictos", "cuerpo", "niveles", "frases", "predictivo", "sonidos",
  "agendas", "niveles-medio", "catalogo"
];

/* El sandbox finge el navegador: `window` ES el propio sandbox (así
   `window.PICTOS = …` y `Object.assign(window.PICTOS, …)` funcionan igual)
   y se le da un localStorage de mentira por si algún fichero lo toca. */
const sandbox = {
  localStorage: {
    getItem: () => null, setItem: () => {}, removeItem: () => {}
  },
  console
};
sandbox.window = sandbox;
vm.createContext(sandbox);

const cargados = [];
const omitidas = [];

for (const nombre of EN_ORDEN) {
  const ruta = join(ORIGEN, nombre + ".js");
  if (!existsSync(ruta)) { console.log(`  · ${nombre}.js no existe (se omite)`); continue; }
  vm.runInContext(readFileSync(ruta, "utf8"), sandbox, { filename: ruta });
  cargados.push(nombre);
}

/* Todo lo serializable que hayan dejado en `window` (las FUNCIONES se
   omiten: `campoDeNivel`, `Cuerpo`… son de navegador, con localStorage). */
const datos = {};
for (const clave of Object.keys(sandbox)) {
  if (clave === "window" || clave === "localStorage" || clave === "console") continue;
  const valor = sandbox[clave];
  if (typeof valor === "function") { omitidas.push(clave + " (función)"); continue; }
  try {
    JSON.stringify(valor);
    datos[clave] = valor;
  } catch (e) {
    omitidas.push(clave + " (no serializable: " + (e && e.message) + ")");
  }
}

mkdirSync(DESTINO, { recursive: true });
const texto = JSON.stringify(datos);
writeFileSync(join(DESTINO, "datos.json"), texto + "\n");

const claves = Object.keys(datos);
const entradas = claves.reduce((n, k) => {
  const v = datos[k];
  return n + (v && typeof v === "object" ? Object.keys(v).length : 1);
}, 0);
console.log(`  ficheros: ${cargados.join(", ")}`);
console.log(`  variables: ${claves.length} · ${entradas} entradas · ${(Buffer.byteLength(texto) / 1024).toFixed(0)} KB`);
if (omitidas.length) console.log(`  omitidas: ${omitidas.join(", ")}`);
console.log(`  ✓ logica/src/datos/datos.json`);
