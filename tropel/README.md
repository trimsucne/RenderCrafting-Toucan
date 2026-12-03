# Artículo 37

Guía cinco marchas universitarias hasta su plaza: la Distrital, la
Nacional y la Pedagógica hasta la Plaza de Bolívar (Bogotá), la de
Antioquia hasta el Parque de las Luces (Medellín) y la del Valle hasta
la Plazoleta de San Francisco (Cali). Sobrevive a la lluvia y a los
ataques del ESMAD (entre 2022 y 2026 se llamó UNDMO) sin que la
marcha se disperse.

Las rutas siguen las calles reales (OpenStreetMap), escaladas para que
se puedan jugar. Los marchantes, los agentes y los líderes son
ficticios; los únicos personajes reales son los de homenaje (ver
"Personalizar").

**Estado:** terminado. Tiene cinco marchas con estrellas por tiempo,
personalización, historia, tres calidades gráficas y controles para
celular.

El nombre alude al Artículo 37 de la Constitución de Colombia, que
protege el derecho de reunión y de manifestación pública pacífica.

### Cómo abrirlo

**En línea:** https://trimsucne.github.io/RenderCrafting-Toucan/ (se
publica solo cada vez que cambia `tropel/` en `main`).

**En el computador:** abre `index.html` con un servidor local (por ejemplo, Live Server en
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
  sola vez por líder; cerca de ellos no cae nada.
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

* **Joystick** en la mitad izquierda: caminar; empujarlo hasta el borde
  es correr. **Arrastrar** en la mitad derecha mueve la cámara.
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

| Tema | Dónde se ve en el juego |
| --- | --- |
| Partículas | Gas, lluvia con viento, chorro de agua de la tanqueta y estallidos (`effects.js`, `weather.js`, `vehicles.js`) |
| Transformaciones | Personas armadas por partes, plástico que ondea (`crowd.js`, `tarp.js`) |
| Física | Tiro parabólico, choques entre círculos, saltos y empuje del chorro (`physics.js`) |
| Representación | Malla de la calle generada por código y edificios desde OpenStreetMap con `buildGeometry()` (`world.js`) |
| Animación y splines | Rutas Catmull-Rom medidas por distancia, caminata, saltos y cámara suave (`spline.js`, `input.js`) |
| Renderizado | Sombras con shadow map, framebuffers, posprocesado (FXAA, viñeta) y descarte de lo que no se ve (`render.js`) |
| Shaders | Niebla que cambia con la lluvia y el gas, cielo con degradado y visión borrosa en el gas (`shaders.js`, `render.js`) |
| Iluminación | Hemisférica, difusa, especular en la calle mojada, luces de las tanquetas y relámpagos (`shaders.js`, `weather.js`) |
| Texturas | Fotos CC0 mezcladas por capas con ventanas, suciedad y humedad procedurales (`shaders.js`, `img/tex/`) |

### Presentación

**Problema o alcance.** Simular en 3D, en el navegador, cinco marchas
universitarias que recorren calles reales de Bogotá, Medellín y Cali
hasta su plaza. Hay lluvia, gas, ESMAD, encapuchados y tanquetas. Se
juega con teclado y mouse, en celular, y con la voz (megáfono).

**Dificultad o complejidad**

* Convertir datos reales de OpenStreetMap en calles y edificios que se
  puedan jugar.
* Guiar a 20 personas por calles con curvas sin que se atasquen.
* Hacer que calles, edificios y personajes sigan la misma curva.
* Combinar luz, sombras, niebla, texturas y transparencias en shaders
  propios.
* Mantener el juego fluido con mucha gente, lluvia y efectos, también
  en celulares.

**Solución**

* Un script en Python (`tools/fetch_osm.py`) traza cada ruta por las
  calles reales y guarda su forma y la altura de los edificios.
* Cada ruta es una spline medida por distancia. Con ella se generan la
  malla de la calle y la ubicación de todo lo demás.
* Cada marchante avanza por la ruta y busca el lado libre. Los choques
  se calculan con círculos.
* El gas, las piedras y las papabombas caen en tiro parabólico. El gas
  se convierte en partículas.
* Las sombras salen de un shadow map, y el posprocesado agrega
  suavizado, viñeta y visión borrosa en el gas.
* Rendimiento: modelos armados una sola vez con `buildGeometry()`,
  lluvia en una sola figura, descarte de lo que no se ve y calidad que
  baja sola si el juego va a menos de 24 cuadros por segundo.

**Resultado final (lo wow)**

* Las calles y edificios son los de verdad, en tres ciudades.
* El clima cambia la estrategia: la lluvia cansa, pero disipa el gas.
  También cambian la luz, la niebla y la calle mojada brilla.
* Gritar al micrófono carga el megáfono y suena "¡Se vive, se siente,
  Colombia está presente!".
* Antes de cada marcha se cuenta un hecho real de la protesta
  estudiantil, y hay personajes homenaje para desbloquear.
* Se juega en el navegador y en el celular, sin instalar nada.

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
