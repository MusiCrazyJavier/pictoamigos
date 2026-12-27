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
/* "dolor" va justo DESPUÉS de "ayuda": si el niño pide ayuda, lo primero
   que suele necesitar es decir QUÉ le duele. (No existe "duele" en ARASAAC:
   el picto es "dolor", id2367.) */
window.PREDICTIVO_INICIOS = ["yo", "hola", "quiero", "mamá", "papá", "ayuda",
                             "dolor", "más", "agua", "gracias", "adiós",
                             "comer", "jugar"];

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
  /* Primero "dolor" (lo que suele haber detrás de pedir ayuda) y después
     cosas comunes. */
  "ayuda":    ["dolor", "mamá", "papá", "zapatos", "agua", "baño"],
  "tener":    ["hambre", "sueño", "frío", "calor"],

  /* --- DOLOR: FRASES de dolor de MAYOR a MENOR riesgo ---
     Se usan las frases "dolor de X" del catálogo, NO partes del cuerpo
     sueltas: "cabeza" sola se lee como "mi cabeza" y no comunica una
     emergencia, y encima repetiría las palabras de "Mi cuerpo".
     (No existe "dolor de estómago" ni "dolor de barriga" en ARASAAC: para
     el vientre está "dolor de tripa". Se descartan "dolor de culo".) */
  "dolor":    ["respirar", "dolor de pecho", "dolor de garganta",
               "dolor de cabeza", "dolor de tripa", "dolor de oído",
               "dolor de espalda", "dolor de brazo", "dolor de pierna",
               "dolor de mano", "dolor de pie", "dolor de muela",
               "dolor muscular"],

  /* --- estados y necesidades --- */
  "hambre":   ["comer", "pan"],
  "sed":      ["beber", "agua"],
  "sueño":    ["dormir", "cama"],
  "frío":     ["abrigo", "mamá"],
  "calor":    ["agua"],
  "baño":     ["ayuda", "mamá"],

  /* --- acciones --- */
  /* Más opciones de comida y bebida (petición del autor): al colocar «comer»
     o «beber» el carrusel enseña primero qué se puede comer/beber. Solo
     palabras que EXISTEN en el vocabulario (comprobado contra catalogo.js). */
  "comer":    ["pan", "manzana", "galleta", "plátano", "naranja", "uvas", "fresas",
               "queso", "huevo", "arroz", "pollo", "sopa", "pasta", "pastel",
               "helado", "dulce", "chocolate", "sandía", "pera", "piña", "tomate",
               "zanahoria", "pescado", "yogur", "cereal", "tortilla", "palomitas",
               "pizza", "hamburguesa", "salchichas", "fruta", "verduras", "lechuga"],
  "beber":    ["agua", "leche", "jugo", "zumo", "refresco", "té", "café", "batido",
               "chocolate", "agua con gas", "zumo de naranja", "zumo de manzana",
               "té helado", "soda"],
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
