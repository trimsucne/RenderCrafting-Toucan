# Artículo 37

Guía cinco marchas universitarias hasta su plaza: la Distrital, la
Nacional y la Pedagógica hasta la Plaza de Bolívar (Bogotá), la de
Antioquia hasta el Parque de las Luces (Medellín) y la del Valle hasta
la Plazoleta de San Francisco (Cali). Sobrevive a la lluvia y a los
ataques del ESMAD (entre 2022 y 2026 se llamó UNDMO) sin que la
marcha se disperse.

Las rutas siguen las calles reales (OpenStreetMap), escaladas para que
se puedan jugar; los personajes son ficticios.

**Estado:** juego jugable con tres niveles, puntaje, HUD, cámara suave,
lluvia con viento y relámpagos, colisiones y efectos de agua.
Las figuras son procedurales y representan personajes ficticios.

El nombre alude al Artículo 37 de la Constitución de Colombia, que
protege el derecho de reunión y de manifestación pública pacífica.

### Cómo abrirlo

Abre `index.html` con un servidor local (por ejemplo, Live Server en
VS Code, o `python3 -m http.server` dentro de `tropel/`). El micrófono
y algunos navegadores lo necesitan.

### Cómo se juega

* Mouse: mirar. Haz clic en el juego para que la cámara siga al mouse
  (ESC lo suelta y pausa). La rueda acerca o aleja la cámara.
* WASD o flechas: caminar respecto a donde mira la cámara (A/D de
  lado). La marcha te sigue.
* SHIFT: correr (gasta emoción).
* ESPACIO o J: saltar barricadas (gasta un poco de emoción).
* T: sacar o guardar el plástico (bolsa de basura). Con lluvia cubre a
  todos; con sol da calor y baja la emoción. Debajo del plástico la
  marcha es un solo bloque que no se divide: solo se aprieta de lado.
* Megáfono: activa el micrófono en el menú y grita (entre más fuerte,
  más rápido carga) o mantén M. Lleno, suena "¡Se vive, se siente, Colombia está presente!":
  sube la emoción y la paciencia, y vuelve quien se estaba yendo.
* E: dialogar con un líder (rombo amarillo): el comandante del ESMAD
  (casco blanco) o el de los encapuchados (bandera roja y negra). Una
  sola vez por líder; cerca de ellos no cae nada. Cada frase muestra lo
  que se gana si sale bien y qué tan probable es:
  * ESMAD: abrir un carril con 25 s sin gases; abrir un carril y
    **resistencia al gas** por 45 s (más fácil si ya calmaste a los
    encapuchados); o, si retroceden ante la amenaza, +30 de emoción y
    paciencia. Si sale mal, lanzan más seguido.
  * Encapuchados: dejan de tirar piedras y el ESMAD se calma; tres **se
    unen a la marcha** y todos ganan +25 de emoción; o se van y el ESMAD
    da 12 s de tregua. Si sale mal, tiran piedras más seguido.
  * El HUD muestra lo que esté activo (resistencia al gas, tregua).
* P: pausa. En pausa, R vuelve al menú.
* Las pistas aparecen solas la primera vez que pasa algo nuevo (el
  juego va en cámara lenta mientras tanto). "Repetir pistas" en el
  menú las vuelve a mostrar.
* Las barricadas se pueden saltar o rodear; la marcha las rodea.
* El ESMAD bloquea casi toda la calle: pasa por el lado libre.
* Los círculos rojos avisan dónde va a caer el gas. El gas te quita
  emoción y dispersa a la marcha; el tapabocas reduce su efecto.
* La lluvia llega cuando quiere (llovizna o aguacero): baja tu emoción
  y la paciencia de la marcha, pero el gas se disipa hasta 3 veces más
  rápido.
* En las carpas azules recuperas emoción, aunque esté lloviendo.
* La tanqueta puede empujar a la marcha con su chorro de agua; chocar
  con ella también quita emoción y paciencia.
* Papabombas (círculo naranja): aturden y dispersan a la marcha.
* Los encapuchados tiran piedras que caen sobre la marcha y ponen más
  bravo al ESMAD.
* Desde la segunda marcha, la gente de los andenes se une si pasas
  cerca con la emoción alta (o cantando).
* Para ganar, llega al centro de la plaza con al menos 8 personas.
* Pierdes si te quedas sin emoción o con menos de 8 personas.
* Las marchas que llegan se quedan en la plaza en los niveles
  siguientes.

### Marchas

| # | Marcha | Ciudad | Ruta real |
| --- | --- | --- | --- |
| 1 | Universidad Distrital (sede Vivero) | Bogotá | Cra. 5 Este y Cl. 11, 1,7 km |
| 2 | Universidad de Antioquia | Medellín | Cra. 53 / Av. Cundinamarca, unos 3 km |
| 3 | Universidad Nacional (Calle 26) | Bogotá | Troncal Cl. 26, 5 km |
| 4 | Universidad Pedagógica (Cl. 72) | Bogotá | Kr. 13 y Cra. 7, 7,6 km |
| 5 | Universidad del Valle (Meléndez) | Cali | Cl. 13 y Cl. 10, 9,7 km |

Están ordenadas por distancia, que es también la dificultad.

### Personalizar, desbloqueos y estrellas

En el menú, "Personalizar" deja elegir quién lidera, con vista previa
en 3D:

* **Tú**: nombre, piel (todos los tonos desde el inicio), camiseta,
  pantalón y accesorio (pañoleta, gorra, bandera o pancarta).
* **Personajes homenaje**, uno por marcha completada, cada uno con una
  pequeña ventaja ligada a su legado: Antanas Mockus (Distrital, mejor
  diálogo), María Cano (UdeA, la gente se une desde más lejos), Jaime
  Garzón (Nacional, el cántico anima más), Franzisca Radke (Pedagógica,
  la marcha recupera paciencia más rápido) y Estanislao Zuleta (Univalle,
  pierdes menos emoción).
* **Banderas**: la de Colombia desde el inicio y la de cada universidad
  al completar su marcha.
* **Colores**: se empieza con amarillo, azul y rojo; cada marcha
  desbloquea más (también para las marchas).

Cada marcha da **estrellas por tiempo**: 1 por llegar, 2 si se hace en
el doble del tiempo par o menos, y 3 si se hace en 1,5 veces el par o
menos. El par es el tiempo del piloto automático (sin ventajas) y está
en `LevelManager.ROUTES`.

### Gráficos

* Calidad **Alta** (sombras reales del sol con shadow map + posprocesado),
  **Media** (solo posprocesado) o **Baja** (para equipos lentos); se
  cambia en el menú. Ver `render.js`. Requiere p5.js 1.11 (framebuffers).
* Texturas fotográficas CC0 de ambientCG en `img/tex/`, mezcladas por
  capas en el shader: textura teñida + ventanas + suciedad + humedad.
* Edificios con cornisas, balcones, tanques de agua y balcones de madera
  coloniales, armados con `buildGeometry()` (un solo `model()` cada uno).
* Personas con formas suaves (elipsoides y cilindros), manos, zapatos,
  cara y pelo, en modelos cacheados por color.

### Celular y tableta

En pantallas táctiles (o con `?touch` en la dirección, para probar en
el computador):

* **Joystick** fijo abajo a la izquierda: caminar; empujarlo hasta el
  borde es correr. Se puede tocar en cualquier parte de la mitad
  izquierda (la dirección se mide desde el centro del joystick).
  **Arrastrar** en la mitad derecha mueve la cámara.
* Botones: **Saltar**, **Plástico**, **Megáfono** (mantener para cargar,
  además del micrófono), **Dialogar** (aparece cerca de un líder) y
  **pausa**.
* Al empezar a marchar pide pantalla completa y horizontal; en vertical
  muestra un aviso para girar el teléfono.
* Empieza en calidad **Baja**, y en cualquier equipo, si el juego va a
  menos de 24 cuadros por segundo durante unos segundos, la calidad baja
  sola un nivel (con aviso).
* Las pistas nombran los botones en vez de las teclas, y el HUD se
  compacta en pantallas bajas.

### Micrófono

"Probar micrófono" (menú) muestra el volumen en vivo. Desde el **50 %**
el megáfono empieza a cargar; entre más emoción, más rápido, hasta el
**80 %**; más fuerte ya no carga más (no hace falta forzar la voz).

### Historia

Antes de cada marcha se cuenta un hecho de la protesta estudiantil de
esa universidad; en la ruta hay placas de memoria (afiches con borde
rojo) que se leen al pasar, y en la plaza un cierre. Los textos están en
`history.js` y cada hecho, con sus fuentes y lo que falta revisar, en
`HISTORIA.md`.

### Datos de OpenStreetMap

`data/routes.js` se genera con `python3 tools/fetch_osm.py` (desde la
raíz del repositorio; solo usa la biblioteca estándar de Python). El
script traza cada ruta a pie por las calles indicadas, descarga los
edificios, parques y lugares con nombre a lado y lado, y guarda:

* `points`: la forma de la ruta en unidades del juego.
* `left` / `right`: la altura de los edificios cada 20 m reales (0 si
  no hay, -1 si es zona verde).
* `landmarks`: lugares conocidos (museos, iglesias, teatros...), que
  aparecen en el HUD al pasar.

Lo descargado queda en `tools/cache/` para no volver a pedirlo
(`--refresh` lo descarga de nuevo). Datos © OpenStreetMap
contributors, licencia ODbL.

### Archivos

| Archivo | Contenido |
| --- | --- |
| `tropel.js` | Clase `Game`, estados, rutas y niveles |
| `world.js` | Calle, edificios (desde OSM), parques, carpas, obstáculos y las tres plazas |
| `data/routes.js` | Rutas reales generadas desde OpenStreetMap |
| `history.js` | Contexto histórico: introducción, placas de memoria y cierre de cada marcha (fuentes en `HISTORIA.md`) |
| `spline.js` | Ruta de la marcha (Catmull-Rom) |
| `weather.js` | Lluvia y cambios en el ambiente |
| `player.js` | Jugador y cámara |
| `input.js` | Cámara con el mouse (pointer lock, arrastre, rueda) |
| `tutorial.js` | Pistas contextuales en cámara lenta |
| `tarp.js` | Plástico: bloque de la marcha y malla que ondea |
| `audio.js` | Micrófono (dBFS), megáfono, cántico y estallidos |
| `dialog.js` | Diálogo con los líderes y piloto automático (`?bot`) |
| `touch.js` | Controles táctiles: joystick, cámara, botones y pantalla completa |
| `customize.js` | Personalización, personajes homenaje, banderas y desbloqueos |
| `render.js` | Calidad gráfica, sombras (shadow map) y posprocesado |
| `crowd.js` | Marcha, enfrentamientos y gente en la plaza |
| `vehicles.js` | Tanqueta |
| `effects.js` | Proyectiles y gas |
| `physics.js` | Gravedad, tiro parabólico y choques |
| `shaders.js` | Luz, niebla y texturas procedurales |
| `manager.js` | Emoción, choques, victoria y derrota |
| `ui.js` | Menús, HUD y lo que se guarda en el navegador |

### Temas de la materia

| Tema | Ya está | Ideas para agregar |
| --- | --- | --- |
| Partículas | Gas y lluvia | Viento, chorro de agua de la tanqueta |
| Transformaciones | Cuerpos por partes | Más movimientos, pancartas |
| Física | Tiro parabólico, choques entre círculos | Rebotes, empujones en la marcha |
| Representación | Malla de la calle generada por código | Modelos 3D |
| Animación y splines | Caminata, saltos, rutas Catmull-Rom | Cámara suave |
| Renderizado | Perspectiva, transparencias, descarte de lo que no se ve | Sombras |
| Shaders | Niebla que cambia con la lluvia y el gas, cielo con degradado | Visión borrosa en el gas |
| Iluminación | Hemisférica, difusa, especular con la calle mojada, luces de las tanquetas, sombras difusas | Sombras proyectadas |
| Texturas | Baldosas, asfalto con líneas, ventanas (procedurales) | Fachadas reales (OSM) |

### Reparto propuesto (por confirmar)

* Dev 1: `tropel.js`, `manager.js`, `ui.js`
* Dev 2: `player.js`, `crowd.js`, `vehicles.js`
* Dev 3: `effects.js`, `weather.js`, `physics.js`
* Dev 4: `world.js`, `spline.js`, `shaders.js`

### Borrador de la presentación

**Problema o alcance.** Simular en 3D, en el navegador, una marcha que
cruza una versión simplificada de Bogotá y llega a la Plaza de Bolívar.
Son tres rutas, con lluvia, gas, ESMAD y tanqueta.

**Dificultad o complejidad**

* Guiar a 20 personas por calles con curvas sin que se atasquen.
* Hacer que calles, edificios y personajes sigan la misma curva.
* Combinar luz, niebla, texturas y transparencias en un solo shader.
* Dibujar muchas personas y gotas sin que el juego se ponga lento.

**Solución**

* Cada ruta es una spline medida por distancia. Con ella se generan la
  malla de la calle y la ubicación de todo lo demás.
* Cada marchante avanza por la ruta y busca el lado libre. Los choques
  se calculan con círculos.
* El gas cae en tiro parabólico y se convierte en partículas.
* La lluvia se dibuja como una sola figura. No se dibuja a las personas
  ni los objetos que tapa la niebla o que quedan detrás de la cámara.

**Resultado final (lo wow)**

* El clima cambia la estrategia: la lluvia cansa, pero disipa el gas.
  También cambian la luz y la niebla.
* Las tres marchas se van encontrando en la Plaza de Bolívar.

Actualicen esta parte con lo que agregue cada quien.

### Probar la dificultad

Abre `index.html?bot`: un piloto automático juega solo (lado libre,
esquiva los avisos, usa el plástico y el megáfono, no dialoga) y
escribe en la consola `BOT WIN` o `BOT LOSE`.

### Convenciones

* El suelo es `y = 0` y **la altura es negativa**.
* Los personajes y vehículos miran hacia `-z` cuando `angle = 0`.
* La calle: asfalto hasta `World.ROAD_HALF`, andén hasta
  `World.HALF_WIDTH` (zona caminable) y fachadas desde
  `World.SIDEWALK_END`.
* Para ubicar algo en la calle se usa `game.world.route.at(s, lateral)`:
  `s` es la distancia desde el inicio y `lateral`, la distancia al
  centro (positiva a la derecha).
* `update(dt)` recibe segundos, y las velocidades van en unidades por
  segundo.
* El color se pone con `Shaders.material(...)`. No uses `lights()` ni
  `texture()`, porque p5 cambiaría nuestro shader por el suyo.
* Las rutas y la dificultad están en `LevelManager` (`tropel.js`); los
  valores de emoción y paciencia, en `RULES` (`manager.js`).
