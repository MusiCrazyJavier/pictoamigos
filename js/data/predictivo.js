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

   Cómo modificar:
     - AÑADIR SECUENCIA: copia una línea y cambia la clave y las palabras.
       Las palabras DEBEN existir en el vocabulario (PICTOS / CATALOGO):
       si no, simplemente no se enseñan (no rompe nada).
     - QUITAR: borra la línea.
   Reglas (no romper):
     - No inventes palabras que no estén en ARASAAC: el carrusel las ignora.
     - La predicción solo REORDENA: nunca oculta palabras ni impide escribir.
   ========================================================================== */

window.PREDICTIVO = {
  /* --- inicio de frase --- */
  "yo":       ["quiero", "soy", "tengo", "como", "bebo"],
  "el":       ["perro", "gato", "niño", "niña", "papá", "agua", "pan", "libro"],
  "la":       ["mamá", "niña", "casa", "pelota", "manzana", "mesa"],
  "un":       ["perro", "gato", "libro", "jugo"],
  "una":      ["casa", "pelota", "mesa", "manzana"],
  "hola":     ["mamá", "papá", "señor"],
  "buenos":   ["días", "días"],
  "buen":     ["día", "noche"],
  "gracias":  ["mamá", "papá"],

  /* --- peticiones (lo más usado en AAC) --- */
  "quiero":   ["agua", "comer", "beber", "ayuda", "jugar", "mamá",
               "dormir", "pan", "más", "juguete"],
  "más":      ["agua", "pan", "ayuda", "jugar"],
  "necesito": ["ayuda", "agua", "baño"],
  "tengo":    ["hambre", "sed", "sueño", "frío", "calor", "miedo"],
  "ayuda":    ["mamá", "papá", "por favor"],
  "por":      ["favor"],

  /* --- estados y necesidades --- */
  "hambre":   ["comer", "pan"],
  "sed":      ["beber", "agua"],
  "sueño":    ["dormir", "cama"],
  "frío":     ["abrigo", "mamá"],
  "calor":    ["agua", "ventilador"],
  "baño":     ["ayuda", "mamá"],

  /* --- acciones --- */
  "comer":    ["pan", "manzana", "dulces", "galleta"],
  "beber":    ["agua", "leche", "jugo"],
  "jugar":    ["pelota", "juguete", "mamá"],
  "dormir":   ["cama", "noche"],
  "leer":     ["libro", "cuento"],
  "escribir": ["lápiz", "papel"],
  "correr":   ["pelota", "parque"],
  "salir":    ["casa", "parque"],
  "ir":       ["casa", "escuela", "parque"],

  /* --- familia --- */
  "mamá":     ["viene", "cocina", "ayuda", "lee", "juega"],
  "papá":     ["viene", "lee", "juega", "ayuda"],
  "niño":     ["juega", "come", "lee", "corre"],
  "niña":     ["juega", "come", "lee", "salta"],

  /* --- despedidas y cortesía --- */
  "adiós":    ["mamá", "papá"],
  "buenas":   ["noches", "tardes"]
};
