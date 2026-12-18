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
   «suelta» a quien está contento.
   `estrategias` = lista POR EMOCIÓN (el autor pidió ajustar la sección a
   cada emoción y buscamos fuentes): marcos reconocidos adaptados a las
   palabras del vocabulario Básico — Zones of Regulation (zona azul =
   triste/cansado/aburrido, amarilla = enojado/nervioso, verde = contento),
   apoyos de calma del ámbito TEA (abrazo, contarle a un adulto, ayuda) y la
   ESE de preescolar (validación + estrategias explícitas). NO es una lista
   de la SEP: verificado, la SEP no publica una por emoción (su «ABC de las
   emociones» es para14-18 años). Si a una emoción le falta la suya, se usan
   las `calma` de siempre como respaldo.                                    */
window.EMOCIONES = {
  palabras: ["feliz", "alegre", "triste", "enfadado", "asustado",
             "sorprendido", "cansado", "aburrido", "nervioso"],
  respira: ["triste", "enfadado", "asustado", "nervioso", "cansado", "aburrido"],
  estrategias: {
    triste:     ["abrazar", "familia", "dormir", "cantar"],
    enfadado:   ["esperar", "saltar", "agua", "contar a alguien"],
    asustado:   ["abrazar", "familia", "contar a alguien", "ayuda"],
    nervioso:   ["esperar", "cantar", "abrazar", "ayuda"],
    cansado:    ["dormir", "agua", "leer"],
    aburrido:   ["jugar", "bailar", "cantar", "leer"],
    feliz:      ["jugar", "bailar", "cantar", "familia"],
    alegre:     ["jugar", "bailar", "cantar", "familia"],
    sorprendido: ["jugar", "bailar", "cantar", "familia"]
  },
  calma: ["agua", "abrazar", "cantar", "jugar", "dormir"]
};
