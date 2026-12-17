/* ============================================================================
   SECCIÓN: DATOS-NIVELES
   ---------------------------------------------------------------------------
   Qué controla: los niveles que aparecen en el HOME (Familia, Colores, etc.)
   y las palabras (pictogramas) de cada nivel.
   Cómo modificar:
     - AÑADIR NIVEL: copia un bloque { ... } y pegalo dentro de window.NIVELES.
       Ejemplo:
         { id: "mascotas", nombre: "Mascotas", icono: "perro",
           color: "#E8F6EC", palabras: ["perro", "gato", "pez"] },
     - QUITAR NIVEL: borra su bloque completo.
     - AÑADIR PALABRA: añade la palabra entre comillas. DEBE existir en
       SECCIÓN: DATOS-PICTOGRAMAS (js/data/pictos.js). Si no existe, la tarjeta
       saldrá sin imagen (solo texto), pero igualmente pronunciará la palabra.
     - CAMBIAR COLOR: "color" es el fondo de la tarjeta (formato #RRGGBB).
       Usa colores suaves y claros: no colores vivos ni parpadeantes.
     - ICONO: es la palabra usada como miniatura de la tarjeta del nivel.
   Reglas de diseño (no romper):
     - Cada palabra se pronuncia al tocarla (ver SECCIÓN: MOTOR-DE-VOZ).
     - Las tarjetas tienen esquinas redondeadas (SECCIÓN: SISTEMA-DISEÑO).
   ========================================================================== */

window.NIVELES = [
  /* PRONOMBRES: la sección "Comunicación" empieza AQUÍ (Básico) con el
     núcleo y va creciendo: en Medio se suman sus palabras de siempre y en
     Avanzado las que solo están en el catálogo. La fusión de niveles
     (nivelesFusionados en js/screens.js) mantiene UNA sola tarjeta.
     Ver js/data/niveles-medio.js (medio) y NIVELES_AVANZADO (avanzado). */
  {
    id: "comunicacion",
    nombre: "Comunicación",
    icono: "hablar",
    color: "#E9F2FF",
    palabras: ["yo", "tú", "él", "ella"]
  },
  {
    id: "familia",
    nombre: "Familia",
    icono: "familia",
    color: "#FDECEC",
    palabras: ["mamá", "papá", "hermano", "hermana", "abuelo", "abuela",
               "hijo", "hija", "tío", "primo", "familia", "bebé"]
  },
  {
    id: "necesidades",
    nombre: "Necesidades",
    icono: "ayuda",
    color: "#FFF4E0",
    palabras: ["hambre", "sed", "baño", "sueño", "dolor", "frío",
               "calor", "ayuda", "quiero", "comer", "beber", "dormir"]
  },
  {
    id: "colores",
    nombre: "Colores",
    icono: "rojo",
    color: "#E9F2FF",
    palabras: ["rojo", "azul", "amarillo", "verde", "naranja", "morado",
               "rosa", "negro", "blanco"]
  },
  {
    id: "formas",
    nombre: "Formas",
    icono: "círculo",
    color: "#F0ECFF",
    palabras: ["círculo", "cuadrado", "triángulo", "rectángulo",
               "estrella", "corazón", "cruz", "luna"]
  },
  {
    id: "numeros",
    nombre: "Números",
    icono: "tres",
    color: "#E7F7F1",
    palabras: ["uno", "dos", "tres", "cuatro", "cinco",
               "seis", "siete", "ocho", "nueve", "diez"]
  },
  {
    id: "animales",
    nombre: "Animales",
    icono: "perro",
    color: "#FFF0E6",
    palabras: ["perro", "gato", "pájaro", "pez", "vaca", "caballo",
               "oveja", "ratón", "mariposa", "conejo", "león", "elefante"]
  },
  {
    id: "comidas",
    nombre: "Comidas",
    icono: "manzana",
    color: "#FDF2E9",
    palabras: ["agua", "leche", "manzana", "plátano", "pan", "galleta",
               "huevo", "queso", "pollo", "arroz", "helado", "zanahoria",
               /* mexicanos, generados con IA (PICTOS-GENERADOS-CON-IA) */
               "frijoles", "agua de sabor", "tianguis"]
  },
  {
    id: "emociones",
    nombre: "Emociones",
    icono: "feliz",
    color: "#EAF6FF",
    palabras: ["feliz", "alegre", "triste", "enfadado", "asustado",
               "sorprendido", "cansado", "aburrido", "nervioso"]
  },
  {
    id: "ropa",
    nombre: "Ropa",
    icono: "camisa",
    color: "#F3EFFA",
    palabras: ["camisa", "pantalón", "vestido", "zapatos", "sombrero",
               "calcetines", "abrigo", "gafas"]
  },
  {
    id: "escuela",
    nombre: "Escuela",
    icono: "libro",
    color: "#E9F5FF",
    palabras: ["escuela", "maestro", "libro", "lápiz", "cuaderno",
               "mesa", "silla", "mochila",
               /* mexicanos, generados con IA (PICTOS-GENERADOS-CON-IA) */
               "colación", "Día de Muertos"]
  }
];

/* ==========================================================================
   SECCIÓN: CAMPOS-FORMATIVOS-SEP  (js/data/niveles.js)
   ---------------------------------------------------------------------------
   Los4 Campos Formativos de la Nueva Escuela Mexicana, tal como los nombra la
   SEP (verificado en fuentes oficiales):
     · Plan y programas de estudio 2025 (educacionbasica.sep.gob.mx)
     · Programas Sintéticos de las Fases2 a6 (DOF, Acuerdo08/08/2023)
     · Boleta de Educación Básica (gob.mx/sep)
   Preescolar es la FASE2 (3 a6 años) del Plan de Estudio2022.

   ⚠ LA SEP NO publica un mapeo oficial de «tema de una app» → campo
   formativo. Lo que hay abajo es una CLASIFICACIÓN ORIENTATIVA hecha a partir
   de las finalidades de cada campo. Si un docente la discute, basta con mover
   una línea de este fichero: no hay que tocar pantalla ni lógica.

   Uso: solo en el MODO DOCENTE (Contenido.modo() === "docente"), que se
   activa en Ajustes. El niño no lo ve nunca por defecto.
   ========================================================================== */
window.CAMPOS_FORMATIVOS = [
  { id: "lenguajes",  nombre: "Lenguajes",                        color: "#E7F1FF" },
  { id: "cientifico", nombre: "Saberes y Pensamiento Científico", color: "#E8F7F4" },
  { id: "etica",      nombre: "Ética, Naturaleza y Sociedades",   color: "#FFF4E5" },
  { id: "humano",     nombre: "De lo Humano y lo Comunitario",    color: "#FDECEF" }
];

/** id del nivel -> id del campo. Los que no estén aquí (herramientas como
 *  Formar Frases, Pizarra, Buscar palabras, Imprimir Pictos) no se filtran:
 *  se ven siempre. */
window.CAMPO_DE_NIVEL = {
  /* Lenguajes: expresar, comunicar, nombrar */
  comunicacion: "lenguajes",
  "medio-3-comunicacion": "lenguajes",
  "avanzado-comunicacion": "lenguajes",
  "medio-2-verbos": "lenguajes",
  "medio-5-sentimientos": "lenguajes",

  /* Saberes y Pensamiento Científico: explorar, contar, clasificar */
  colores: "cientifico",
  formas: "cientifico",
  numeros: "cientifico",
  animales: "cientifico",
  "medio-9-animales": "cientifico",
  "medio-10-naturaleza": "cientifico",

  /* Ética, Naturaleza y Sociedades: convivencia, comunidad, rutinas */
  familia: "etica",
  escuela: "etica",
  "medio-1-cosas-del-dia-a-dia": "etica",
  "medio-4-transporte-y-ciudad": "etica",
  "medio-7-casa": "etica",
  "medio-8-escuela-y-juegos": "etica",

  /* De lo Humano y lo Comunitario: cuerpo, salud, alimentación, bienestar */
  necesidades: "humano",
  comidas: "humano",
  "medio-6-comidas-y-bebidas": "humano",
  ropa: "humano",
  emociones: "humano",
  "cuerpo-1": "humano",
  "cuerpo-2": "humano",
  "cuerpo-3": "humano",
  "cuerpo-4": "humano",
  "cuerpo-5": "humano",
  "cuerpo-6": "humano"
};

/** Campo de un nivel (o null si no aplica). */
window.campoDeNivel = function (id) {
  const m = window.CAMPO_DE_NIVEL;
  return (m && m[id]) || null;
};
