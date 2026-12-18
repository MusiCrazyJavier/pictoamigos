/* ============================================================================
   SECCIÓN: DATOS-AGENDAS-Y-CALMA  (js/data/agendas.js)
   ---------------------------------------------------------------------------
   Qué contiene: los datos de la FASE C — Agendas «Primero – Después» y el
   módulo de Emociones/autorregulación. Es un fichero SOLO de datos (sin
   lógica): la pantalla vive en js/screens.js (SECCIÓN: PANTALLA-AGENDAS y
   SECCIÓN: PANTALLA-EMOCIONES).

   Reglas de este fichero (no romper):
     - TODAS las palabras tienen que existir en js/data/pictos.js (PICTOS):
       así hay pictograma y MP3 en CUALQUIER paquete, incluso el Básico, que
       no lleva js/data/catalogo.js. Verificado con Contenido.idDe() + HTTP 200.
     - Nada de nombres de niños ni datos personales: las agendas que el adulto
       crea se guardan en localStorage del dispositivo (SECCIÓN:
       PANTALLA-AGENDAS → CLAVE_AGENDAS) y no salen de ahí.
     - Las plantillas son SUGERENCIAS: se pueden copiar y editar, nunca se
       modifican (viven aquí, en el paquete).

   API:
     window.AGENDAS_PLANTILLA -> [{ id, nombre, pasos:[palabra…] }]
     window.EMOCIONES         -> { palabras:[…], calma:[…] }
   ========================================================================== */

/* ---- Agendas de ejemplo (rutinas típicas) --------------------------------
   Cada paso es una palabra de PICTOS. «Primero – Después» es el nombre de la
   pantalla: el primer paso se etiqueta «Primero» y el resto «Después».       */
window.AGENDAS_PLANTILLA = [
  {
    id: "pl-manana",
    nombre: "Rutina de la mañana",
    pasos: ["ducharse", "comer", "cepillarse los dientes", "mochila", "escuela"]
  },
  {
    id: "pl-noche",
    nombre: "Rutina de la noche",
    pasos: ["ducharse", "cepillarse los dientes", "libro", "dormir"]
  },
  {
    id: "pl-jugar",
    nombre: "Primero comer, después jugar",
    pasos: ["comer", "jugar"]
  },
  {
    id: "pl-bano",
    nombre: "Voy al baño",
    pasos: ["baño", "lavarse las manos"]
  },
  {
    id: "pl-escuela",
    nombre: "En la escuela",
    pasos: ["escuela", "maestro", "libro", "lápiz", "cuaderno"]
  }
];

/* ---- Emociones (SECCIÓN: PANTALLA-EMOCIONES) -----------------------------
   `palabras` son las9 emociones del nivel «Emociones» del HOME (mismos
   pictos y MP3). `calma` son las estrategias de autorregulación que se
   ofrecen SIEMPRE, junto a la pausa de respiración.
   `respira` = emociones que piden LA PAUSA DE RESPIRACIÓN (las que
   necesitan bajar el ritmo). Las que no están en la lista —feliz, alegre,
   sorprendido— pasan directo a las estrategias: no tiene sentido pedirle
   «suelta» a quien está contento. Las estrategias no cambian con la
   emoción: el módulo no es un test, es el mismo espacio de calma.      */
window.EMOCIONES = {
  palabras: ["feliz", "alegre", "triste", "enfadado", "asustado",
             "sorprendido", "cansado", "aburrido", "nervioso"],
  respira: ["triste", "enfadado", "asustado", "nervioso", "cansado", "aburrido"],
  calma: ["agua", "abrazar", "cantar", "jugar", "dormir"]
};
