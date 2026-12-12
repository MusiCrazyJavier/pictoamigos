/* ============================================================================
   SECCIÓN: DATOS-FRASES
   ---------------------------------------------------------------------------
   Qué controla: las frases de la pantalla "Formar Frases".
   Estructura de una frase:
     {
       id: "f1",                       // identificador único y estable
       imagen: 7202,                   // ID ARASAAC de la imagen GRANDE (pista)
       escena: "escenas/f01.webp",     // escena generada que INTERPRETA la
                                       // acción (opcional). Si el fichero
                                       // falta o no carga, se usa `imagen`.
       palabras: [                     // 3 o 4 palabras, en el orden correcto
         { t: "El" },                  // sin pictograma -> tarjeta de solo texto
         { t: "perro", p: "perro" },   // p = clave de SECCIÓN: DATOS-PICTOGRAMAS
         { t: "juega", p: "jugar" }
       ]
     }
   Cómo modificar:
     - AÑADIR FRASE: copia un bloque y pegalo en el array.
     - QUITAR FRASE: borra su bloque.
     - CAMBIAR IMAGEN: usa el ID de https://api.arasaac.org/api/pictograms/es/search/PALABRA
     - REGENERAR LAS ESCENAS: python3 tools/generar-escenas.py --todo
       (ComfyUI + SDXL; ver SECCIÓN: GENERADOR-DE-ESCENAS)
     - PALABRA SIN PICTOGRAMA: déjala solo con { t: "El" } (artículos, etc.).
   Reglas (no romper):
     - Las opciones que se muestran son las palabras de la frase, desordenadas.
     - Al tocar cualquier opción se pronuncia esa palabra.
   ========================================================================== */

window.FRASES = [
  { id: "f01", imagen: 7202, escena: "escenas/f01.webp", palabras: [
      { t: "El" }, { t: "perro", p: "perro" }, { t: "juega", p: "jugar" } ] },

  { id: "f02", imagen: 7176, escena: "escenas/f02.webp", palabras: [
      { t: "El" }, { t: "niño", p: "niño" }, { t: "come", p: "come" },
      { t: "dulces", p: "dulces" } ] },

  { id: "f03", imagen: 2458, escena: "escenas/f03.webp", palabras: [
      { t: "La" }, { t: "mamá", p: "mamá" }, { t: "cocina", p: "cocina" } ] },

  { id: "f04", imagen: 7114, escena: "escenas/f04.webp", palabras: [
      { t: "El" }, { t: "gato", p: "gato" }, { t: "duerme", p: "dormir" } ] },

  { id: "f05", imagen: 32464, escena: "escenas/f05.webp", palabras: [
      { t: "Yo" }, { t: "quiero", p: "quiero" }, { t: "agua", p: "agua" } ] },

  { id: "f06", imagen: 2490, escena: "escenas/f06.webp", palabras: [
      { t: "El" }, { t: "pájaro", p: "pájaro" }, { t: "vuela", p: "volar" } ] },

  { id: "f07", imagen: 28643, escena: "escenas/f07.webp", palabras: [
      { t: "El" }, { t: "niño", p: "niño" }, { t: "lee", p: "leer" } ] },

  { id: "f08", imagen: 2484, escena: "escenas/f08.webp", palabras: [
      { t: "La" }, { t: "niña", p: "niña" }, { t: "salta", p: "saltar" } ] },

  { id: "f09", imagen: 7176, escena: "escenas/f09.webp", palabras: [
      { t: "El" }, { t: "niño", p: "niño" }, { t: "corre", p: "correr" } ] },

  { id: "f10", imagen: 2276, escena: "escenas/f10.webp", palabras: [
      { t: "El" }, { t: "niño", p: "niño" }, { t: "bebe", p: "beber" },
      { t: "agua", p: "agua" } ] },

  { id: "f11", imagen: 2380, escena: "escenas/f11.webp", palabras: [
      { t: "El" }, { t: "niño", p: "niño" }, { t: "escribe", p: "escribir" } ] },

  { id: "f12", imagen: 2494, escena: "escenas/f12.webp", palabras: [
      { t: "Yo" }, { t: "como", p: "comer" }, { t: "pan", p: "pan" } ] }
];
