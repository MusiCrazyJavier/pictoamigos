/* ============================================================================
   SECCIÓN: DATOS-PICTOGRAMAS
   ---------------------------------------------------------------------------
   Qué controla: la relación palabra -> ID de pictograma ARASAAC.
   Cómo modificar:
     - Añadir palabra:   "mi palabra": 12345,
     - Quitar palabra:   borrar la línea completa.
     - Cambiar imagen:   cambiar el número (ID). Se obtiene en
                         https://api.arasaac.org/api/pictograms/es/search/PALABRA
                         (campo "_id" del primer resultado).
   IMPORTANTE: cada ID fue verificado visualmente. Si cambias un ID, comprueba
   que la imagen corresponde a la palabra.
   Imagen que se carga: https://static.arasaac.org/pictograms/ID/ID_500.png
   ========================================================================== */
window.PICTOS = {
  /* Correcciones de pronombres: ARASAAC devuelve en el catálogo el id de
     una palabra parecida pero no igual (ver SECCIÓN: DATOS-PICTOGRAMAS).
     Se ponen AQUÍ porque idDe() busca primero en PICTOS. */
  "mi": 31807,
  /* "ustedes" no viene en el catálogo generado, pero ARASAAC sí lo tiene
     (7305/7306/7307/7304). Se usa el7305 (blanco y negro, elección del
     autor), que es el mismo que ya tenía "os": en México no se usan "os"
     ni "vosotros", siempre se dice "ustedes". */
  "ustedes": 7305,
  "abrigo": 8122,
  "abrir": 24825,
  "abuela": 23710,
  "abuelo": 23718,
  "aburrido": 35531,
  "agua": 32464,
  "alegre": 35533,
  "amarillo": 2648,
  "arroz": 6911,
  "asustado": 35535,
  "ayer": 38279,
  "ayuda": 12252,
  "azul": 4869,
  "bailar": 35747,
  "baño": 2430,
  "bebé": 6060,
  "bebe": 2276,
  "beber": 2276,
  "bicicleta": 6935,
  "blanco": 8043,
  "caballo": 2294,
  "calcetines": 2298,
  "calor": 35561,
  "camisa": 13640,
  "cansado": 35537,
  "cantar": 6960,
  "cerrar": 24976,
  "chocolate": 25940,
  "cinco": 2631,
  "circulo": 4603,
  "círculo": 4603,
  "cocina": 10752,
  "come": 2349,
  "comer": 6456,
  "comida": 4610,
  "comprar": 8986,
  "con": 7064,
  "conejo": 2351,
  "corazon": 4613,
  "corazón": 4613,
  "corre": 2719,
  "correr": 2719,
  "cruz": 9075,
  "cuaderno": 2359,
  "cuadrado": 4616,
  "cuatro": 2630,
  "de": 7074,
  /* 29254 = número 10 (ARASAAC); 7025 era una mano contando y salía en Números en vez del numeral. */
  "diez": 29254,
  "dolor": 2367,
  "dormir": 6479,
  "dos": 2628,
  "dulce": 32440,
  "dulces": 35769,
  "él": 6480,
  "elefante": 2372,
  "ella": 7029,
  "enfadado": 35539,
  "escribir": 2380,
  "escuela": 32446,
  "esperar": 36914,
  "estrella": 4644,
  "familia": 38351,
  "feliz": 9907,
  "frío": 4652,
  "gafas": 3329,
  "galleta": 8312,
  "galletas": 2402,
  "gato": 7114,
  "hambre": 35559,
  "helado": 35209,
  "hermana": 2422,
  "hermano": 2423,
  "hija": 9885,
  "hijo": 9887,
  "hoy": 7131,
  "huevo": 2427,
  "jugar": 23392,
  "jugo": 11461,
  "juguete": 9813,
  "lápiz": 2440,
  "leche": 2445,
  "lee": 28643,
  "leer": 28643,
  "león": 25187,
  "libro": 25191,
  "luna": 2933,
  "maestro": 6556,
  "mamá": 2458,
  "mañana": 38278,
  "manzana": 2462,
  "mariposa": 26200,
  "mesa": 3129,
  "mirar": 6564,
  "mochila": 2475,
  "morado": 2907,
  "naranja": 2888,
  "negro": 2886,
  "nervioso": 30391,
  "niña": 2484,
  "niño": 7176,
  "noche": 26997,
  "nueve": 2635,
  "ocho": 2634,
  "oveja": 2489,
  "pagar": 6457,
  "pájaro": 2490,
  "pan": 2494,
  "pantalón": 2565,
  "papá": 31146,
  "para": 7194,
  "pelota": 3241,
  "perro": 7202,
  "pez": 2520,
  "plátano": 2530,
  "pollo": 4952,
  "primo": 30340,
  "queso": 2541,
  "quiero": 5441,
  "ratón": 2546,
  "rectangulo": 4731,
  "rectángulo": 4731,
  "rojo": 2808,
  "ropa": 7233,
  "rosa": 2807,
  "salta": 2804,
  "saltar": 2804,
  "saludar": 6610,
  "sed": 7273,
  "seis": 2632,
  "siete": 2633,
  "silla": 3155,
  "sombrero": 2572,
  "sorprendido": 35529,
  "sueño": 5590,
  "tarde": 7268,
  "tío": 30255,
  "tres": 2629,
  "triangulo": 4763,
  "triángulo": 4763,
  "triste": 35545,
  /*2608 (a color). Ojo:12281 es el picto de "TUYO", no de "tú":
     ARASAAC lo devuelve el primero para "tú", pero dibuja la figura
     señalando a una persona con ropa roja (posesión). */
  "tú": 2608,
  "uno": 2627,
  "vaca": 2609,
  "verde": 4887,
  "vestido": 2613,
  "volar": 6246,
  "vuela": 6246,
  /*2617 (niño a color): empareja con "mi"=31807, que también es niño
     a color. El6632 (blanco y negro) se quedaba como "mi" al revés. */
  "yo": 2617,
  "zanahoria": 2619,
  "zapato": 32923,
  "zapatos": 32923,
  "zumo": 11461,

  /* ==========================================================================
     SECCIÓN: PICTOS-GENERADOS-CON-IA
     ---------------------------------------------------------------------------
     Estos NO son de ARASAAC: son imágenes generadas con SDXL (ComfyUI) porque
     ARASAAC, que es de España, no recoge estas palabras del español de México
     (son5: frijoles, agua de sabor, Día de Muertos, colación y tianguis).
     Herramienta: tools/generar-pictos-ia.py · Licencia: Stability AI no
     reclama derechos sobre la salida (Open RAIL++-M), igual que las escenas.
     IDS RESERVADOS 990000+: los de ARASAAC van por debajo de40000, así que
     no pueden chocar con ninguno que añadan en el futuro. NO llevan la cita
     de ARASAAC porque no son suyos (la cita sigue en Créditos para el resto).
     ========================================================================== */
  "frijoles": 990001,
  "agua de sabor": 990002,
  "Día de Muertos": 990003,
  "colación": 990004,
  "tianguis": 990005,

  /* "peinarse" NO es de IA: ARASAAC no lo tiene como palabra, pero sí tiene
     "peinado" (id16331, con su imagen y su MP3 ya incluidos). Cuatro pruebas
     con IA salieron ilegibles (un cepillo que parecía de inodoro, un niño de
     espaldas sin hacer nada), así que se reutiliza el picto de "peinado".
     Está en el mapa para que el BUSCADOR encuentre el verbo, pero NO en el
     nivel: en Higiene saldrían dos tarjetas con la misma imagen. */
  "peinarse": 16331,

  /* ==========================================================================
     SECCIÓN: PICTOS-PROPIOS
     ---------------------------------------------------------------------------
     «abecedario» (990010) es el picto de la tarjeta ABECEDARIO del HOME: tres
     bloques A · B · C de colores sobre fondo transparente. No existe en
     ARASAAC; lo dibuja tools/generar-picto-abecedario.py. Id reservado 990000+
     (los de ARASAAC van por debajo de 40000), sin cita de ARASAAC.
     ========================================================================== */
  "abecedario": 990010
};
