/* ============================================================================
   SECCIÓN: DATOS-PREDICTIVO  (js/data/predictivo.js)
   ---------------------------------------------------------------------------
   Qué controla: el orden del CARRUSEL de la pantalla PIZARRA. Sirve para que
   la predicción funcione como la escritura predictiva: cuando el niño coloca
   una palabra, las que suelen venir DESPUÉS aparecen primero en el carrusel.

   Dos fuentes, que se mezclan en runtime:
     1. ESTE MAPA: secuencias típicas de comunicación aumentativa (AAC),
        escritas a mano. Clave = palabra ya colocada, valor = las que siguen.
     2. js/data/frases.js: los bigramas reales de las frases de la app
        (se extraen solos, ver Pantallas.pizarra).

   Y PREDICTIVO_INICIOS: con qué suele EMPEZAR una conversación. Se enseña
   cuando la pizarra está vacía (nueva o recién limpiada), para que el
   carrusel no empiece por lo alfabético (abrigo, abrir, abuela…).

   Cómo modificar:
     - AÑADIR SECUENCIA: copia una línea y cambia la clave y las palabras.
     - QUITAR: borra la línea.
   Reglas (NO romper):
     - TODAS las palabras (claves y valores) DEBEN existir en el vocabulario
       (PICTOS / PICTOS_MEDIO / CATALOGO): si no, el carrusel las descarta
       y la predicción parece rota. Para comprobarlo, en la consola del
       navegador: Contenido.vocabulario().map(x => x[1]).
       Ojo con las formas: ARASAAC tiene "jugar" (no "juegar"), "día" (no
       "días"), "noche" (no "noches"), "necesitar" (no "necesito").
     - La predicción solo REORDENA: nunca oculta palabras ni impide escribir.
   ========================================================================== */

/** Primeras palabras de una conversación (pizarra vacía o recién limpiada). */
window.PREDICTIVO_INICIOS = ["yo", "hola", "quiero", "mamá", "papá", "ayuda",
                             "más", "agua", "gracias", "adiós", "comer",
                             "jugar"];

window.PREDICTIVO = {
  /* --- inicio de frase --- */
  "yo":       ["quiero", "comer", "beber", "jugar", "ser", "estar"],
  "hola":     ["mamá", "papá"],
  "gracias":  ["mamá", "papá"],
  "adiós":    ["mamá", "papá"],
  "abrazo":   ["mamá", "papá"],

  /* --- peticiones (lo más usado en AAC) --- */
  "quiero":   ["agua", "comer", "beber", "ayuda", "jugar", "mamá",
               "dormir", "pan", "más", "juguete"],
  "más":      ["agua", "pan", "ayuda", "jugar"],
  "necesitar": ["ayuda", "agua", "baño"],
  "ayuda":    ["mamá", "papá"],
  "tener":    ["hambre", "sueño", "frío", "calor"],

  /* --- estados y necesidades --- */
  "hambre":   ["comer", "pan"],
  "sed":      ["beber", "agua"],
  "sueño":    ["dormir", "cama"],
  "frío":     ["abrigo", "mamá"],
  "calor":    ["agua"],
  "baño":     ["ayuda", "mamá"],

  /* --- acciones --- */
  "comer":    ["pan", "manzana", "galleta"],
  "beber":    ["agua", "leche"],
  "jugar":    ["pelota", "juguete", "mamá"],
  "dormir":   ["cama", "noche"],
  "leer":     ["libro"],
  "salir":    ["casa", "parque"],
  "ir":       ["casa", "escuela"],

  /* --- familia --- */
  "mamá":     ["leer", "cocina", "ayuda"],
  "papá":     ["leer", "ayuda"],
  "niño":     ["jugar", "comer", "leer"],
  "niña":     ["jugar", "comer", "leer"]
};
