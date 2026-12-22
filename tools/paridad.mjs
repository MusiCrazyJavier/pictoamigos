/* ============================================================================
   SECCIÓN: PARIDAD (tools/paridad.mjs)
   ---------------------------------------------------------------------------
   Genera `logica/tests/golden.json` con la respuesta DEL JAVASCRIPT REAL
   (los ficheros .js de la app, ejecutados con su motor) para un conjunto de
   casos. El test de Rust `logica/tests/paridad.rs` compara su salida con
   estos valores: si alguna vez coinciden, el port NO ha perdido funciones.

   Por qué hace falta: los .js son la fuente de verdad (la web y la app los
   siguen usando). Rust tiene que comportarse IGUAL, y la única forma de
   demostrarlo es ejecutar los dos sobre los mismos casos.

   OJO (desde la Fase R1b): el JS de producción ya NO contiene esta lógica
   (es un adaptador del wasm), así que el oro se genera desde las copias
   CONGELADAS de tools/referencia/ — el JS original que Rust reemplazó.

   Uso:
     node tools/paridad.mjs        # regenera golden.json (hacerlo al cambiar
                                   # la lógica de contenido.js o de mic.js)
     cd logica && cargo test       # comprueba que Rust da lo mismo

   Casos cubiertos:
     · contenido: idDe (con SIN_PICTO y palabras fuera del vocabulario),
       buscar por nivel, resumen, nivelesExtra, conBuscador, vocabulario
     · comparador: normalizar, similitud y comparar con muletillas,
       variantes (cifras/sinónimos) y frases que contienen la palabra
   ============================================================================ */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const NIVELES = ["basico", "medio", "avanzado"];

/* ---------- A) contenido.js, con sus datos, en el mismo orden que index.html ---------- */
function cargarContenido() {
  const sandbox = {
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    console
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  for (const f of ["pictos", "cuerpo", "niveles", "frases", "predictivo", "sonidos",
                   "agendas", "niveles-medio", "catalogo"]) {
    vm.runInContext(readFileSync(join(RAIZ, "js", "data", f + ".js"), "utf8"), sandbox,
                    { filename: f + ".js" });
  }
  vm.runInContext(readFileSync(join(RAIZ, "tools", "referencia", "contenido-original.js"), "utf8"),
                  sandbox, { filename: "contenido-original.js" });
  return sandbox.Contenido;
}

function oroContenido() {
  const C = cargarContenido();
  const palabras = ["agua", "cabeza", "los", "sol", "luna", "perro", "¿qué tal estás?",
                    "escuela", "niño", "ñandú", "", "inexistente-xyz"];
  const consultas = ["so", "sol", "agua", "cep", "zo", "niñ", "8", "casa", "a"];

  const salida = { idDe: [], buscar: [], resumen: [], nivelesExtra: [],
                   conBuscador: [], vocabulario: [] };

  for (const p of palabras) salida.idDe.push([p, C.idDe(p)]);

  for (const n of NIVELES) {
    C.establecer(n);
    for (const q of consultas) salida.buscar.push([n, q, C.buscar(q, 10)]);
    salida.resumen.push([n, C.resumen()]);
    salida.nivelesExtra.push([n, C.nivelesExtra().length]);
    salida.conBuscador.push([n, C.conBuscador()]);
    salida.vocabulario.push([n, C.vocabulario().length]);
  }
  return salida;
}

/* ---------- B) comparador (sección A de mic.js), extractada por marcadores ---------- */
function cargarComparador() {
  // OJO: la referencia CONGELADA, no js/mic.js (ese ya delega en el wasm).
  const mic = readFileSync(join(RAIZ, "tools", "referencia", "mic-original.js"), "utf8");
  const ini = mic.indexOf("function normalizar(t)");
  const fin = mic.indexOf("function umbralActual");
  if (ini < 0 || fin < 0 || fin <= ini) {
    throw new Error("no encontré los marcadores de la SECCIÓN COMPARADOR-DE-VOZ en mic.js");
  }
  const bloque = mic.slice(ini, fin);
  const sandbox = { console };
  vm.createContext(sandbox);
  vm.runInContext(
    bloque + "\n;globalThis.__f = { normalizar, similitud, sinRelleno, comparar, VARIANTES };",
    sandbox, { filename: "mic.js(comparador)" });
  return sandbox.__f;
}

function oroComparador() {
  const f = cargarComparador();
  const normalizar = ["Água", "NIÑO", "¿Qué tal?", "  hola   mundo ", "Él niño!", "8",
                      "número", "¡buen provecho!"].map(t => [t, f.normalizar(t)]);
  const similitud = [["casa", "caza"], ["agua", "awkwa"], ["sol", "sol"], ["", ""],
                     ["mamá", "mama"], ["perro", "gato"], ["escuela", "escuela"]]
    .map(([a, b]) => [a, b, f.similitud(a, b)]);
  const casos = [
    ["ocho", ["8"], 0.6], ["ocho", ["ocho"], 0.6], ["pez", ["pescado"], 0.6],
    ["pez", ["el pez"], 0.6], ["perro", ["perrito"], 0.6], ["gato", ["gatito"], 0.6],
    ["león", ["es un león"], 0.6], ["león", ["leoncito"], 0.6],
    ["agua", ["a gua"], 0.6], ["agua", ["awkwa"], 0.6], ["casa", ["caza"], 0.6],
    ["niño", ["nenito"], 0.6], ["uno", ["1"], 0.6], ["sol", ["no sol"], 0.6],
    ["mamá", ["mama"], 0.6], ["escuela", ["escuela"], 0.6], ["perro", ["gato"], 0.6],
    ["casa", [""], 0.6], ["plátano", ["banana"], 0.6], ["diez", ["10"], 0.6], ["diez", ["y es"], 0.6], ["diez", ["diez"], 0.6],
    ["ocho", ["8"], 0.8], ["casa", ["caza"], 0.5], ["perro", ["gato"], 0.5],
    ["yoyo", ["yo yo"], 0.6], ["uno dos", ["1 2"], 0.6]
  ];
  const comparar = casos.map(([o, c, u]) => [o, c, u, f.comparar(o, c, u)]);
  return { normalizar, similitud, comparar };
}

const golden = { contenido: oroContenido(), comparador: oroComparador() };
const destino = join(RAIZ, "logica", "tests", "golden.json");
mkdirSync(dirname(destino), { recursive: true });
writeFileSync(destino, JSON.stringify(golden, null, 1) + "\n");

const n = golden.contenido.buscar.length * 3 + golden.comparador.comparar.length;
console.log(`  ✓ golden.json · ${golden.contenido.idDe.length} idDe · ` +
            `${golden.contenido.buscar.length} búsquedas · ` +
            `${golden.comparador.comparar.length} comparaciones · ${n} aserciones aprox.`);
