// Archivo principal: modelo global de datos, estados y niveles.

let game;
let levelManager;
let state;


// Game: todo lo que existe durante una partida.
class Game {
  // Cámara: ángulo de visión y distancias mínima y máxima.
  static FOV = Math.PI / 3;
  static NEAR = 5;
  static FAR = 4000;

  // Carga un nivel a partir de su configuración (LevelManager).
  // Cada módulo crea sus propios objetos. El orden importa: el
  // jugador, la gente y los vehículos necesitan la ruta, y la marcha
  // se ubica detrás del jugador.
  load(level) {
    this.levelNumber = level.number;
    this.projectiles = [];
    this.clouds = [];
    this.blasts = [];
    // Destello de una papabomba (0 a 1), para la pantalla.
    this.flash = 0;
    // Segundos que le quedan a la resistencia al gas (por dialogar).
    this.shield = 0;
    this.score = 0;
    this.elapsed = 0;
    this.scoreDistance = 0;
    this.weather = createWeather(level.weather);
    this.world = createWorld(level.world);
    this.player = createPlayer(level.player);
    this.tarp = new Tarp();
    this.megaphone = new Megaphone();
    Sound.stopChant();
    this.crowd = createCrowd(level.crowd);
    this.vehicles = createVehicles(level.vehicles);

    // Para el HUD y las pistas: con cuántos empezó la marcha.
    this.marchStart = this.crowd.marchers.length;

    // Qué tanto gas "ve" el jugador (0 a 1); se suaviza para el shader.
    this.gasView = 0;

    CameraControl.reset(this.player.angle);
  }

  // Avanza dt segundos. Devuelve el resultado de applyRules().
  update(dt) {
    const objects = [
      this.weather, this.megaphone, this.player, this.crowd, this.tarp,
      ...this.vehicles, ...this.projectiles, ...this.clouds, ...this.blasts
    ];
    for (const object of objects) {
      object.update(dt);
    }

    this.projectiles = this.projectiles.filter((p) => !p.done());
    this.clouds = this.clouds.filter((c) => !c.done());
    this.blasts = this.blasts.filter((b) => !b.done());
    this.flash = max(0, this.flash - dt * 2.5);
    this.shield = max(0, this.shield - dt);

    const gas = inGas(this.player.pos) ? 1 : 0;
    this.gasView = lerp(this.gasView, gas, min(1, dt * 3));

    return applyRules(dt);
  }

  draw() {
    const { eye, target } = this.player.getCamera();
    const env = this.weather.getEnvironment();
    env.gas = this.gasView;
    if (Render.low()) {
      env.fogNear *= 0.75;
      env.fogFar *= 0.75;
    }

    // Sombras: primero se dibuja desde el sol lo que está cerca del
    // jugador (ver render.js).
    Render.shadowPass(this.player.pos.copy(), env.toLight, () => {
      this.view = { eye: this.player.pos, all: true, far: Render.SHADOW_RADIUS };
      for (const object of [this.world, this.crowd, this.player, this.tarp,
        ...this.vehicles]) {
        object.draw();
      }
    });

    // Lo que necesita canSee().
    this.view = { eye: eye, angle: CameraControl.yaw, far: env.fogFar };

    Render.beginScene();
    background(...env.sky);
    perspective(Game.FOV, width / height, Game.NEAR, Game.FAR);
    camera(eye.x, eye.y, eye.z, target.x, target.y, target.z, 0, 1, 0);
    Shaders.begin(eye, target, env);
    Shaders.drawSky(eye);

    const objects = [
      this.world, this.crowd, this.player, this.tarp,
      ...this.vehicles, ...this.projectiles
    ];
    for (const object of objects) {
      object.draw();
    }

    // Lo transparente va de último.
    for (const blast of this.blasts) {
      blast.draw();
    }
    drawClouds(this.clouds, eye);
    this.weather.draw(this.player.pos);

    Render.endScene(this.gasView);
  }

  // Indica si vale la pena dibujar algo que está en pos {x, z} y mide
  // hasta 'size' desde su centro. Descarta lo que tapa la niebla y lo
  // que queda detrás de la cámara.
  canSee(pos, size) {
    const { eye, angle, far, all } = this.view;
    const dx = pos.x - eye.x;
    const dz = pos.z - eye.z;
    // Desde el sol se mira alrededor, no solo hacia adelante.
    if (all) {
      return Math.hypot(dx, dz) < far + size;
    }
    const ahead = dx * sin(angle) - dz * cos(angle);

    return ahead > -size && Math.hypot(dx, dz) < far + size;
  }
}


// Funciones de p5

function preload() {
  Shaders.preload();
}

function setup() {
  const canvas = createCanvas(windowWidth, windowHeight, WEBGL);
  Shaders.setup();
  Render.setup();

  game = new Game();
  levelManager = new LevelManager();
  state = new StateManager();
  CameraControl.setup(canvas);
  Touch.setup();
}

// Cada estado implementa su propio draw().
function draw() {
  state.current.draw();
  Touch.update(state.current.name === "playing");
}

function keyPressed() {
  // Escribiendo en un campo de texto (el nombre): el juego no se mete.
  if (document.activeElement && document.activeElement.tagName === "INPUT") {
    return true;
  }
  Sound.unlock();
  if (key === "Enter") {
    pressPrimary();
  } else {
    state.current.keyPressed(key);
  }

  // Evita que las flechas y la barra espaciadora muevan la página.
  if ([UP_ARROW, DOWN_ARROW, LEFT_ARROW, RIGHT_ARROW, 32].includes(keyCode)) {
    return false;
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

// Hasta qué marcha se ha llegado (las siguientes están bloqueadas).
const Progress = {
  unlocked() {
    return min(Store.get("unlocked", 0), LevelManager.ROUTES.length - 1);
  },

  unlock(number) {
    Store.set("unlocked", max(Progress.unlocked(), number));
  }
};


// State Manager
class StateManager {
  // Transiciones permitidas: estado -> evento -> estado nuevo.
  // Algunas reciben un dato extra (arg), como el número de la marcha.
  static transitions = {
    initial: {
      PLAY: (manager, number) => manager.startLevel(number, true),
      SELECT: () => new SelectState(),
      CREDITS: () => new CreditsState(),
      CUSTOMIZE: () => new CustomizeState(),
      MIC: () => new MicTestState()
    },
    mic: {
      MENU: () => new InitState()
    },
    customize: {
      MENU: () => new InitState()
    },
    select: {
      PLAY: (manager, number) => manager.startLevel(number, true),
      MENU: () => new InitState()
    },
    credits: {
      MENU: () => new InitState()
    },
    // Antes de marchar: el contexto histórico.
    brief: {
      GO: () => {
        CameraControl.reset(game.player.angle);
        return new PlayState();
      },
      MENU: () => new InitState()
    },
    playing: {
      WIN: () => new WinState(),
      DIE: () => new LoseState(),
      PAUSE: (manager) => new PauseState(manager.current),
      TALK: (manager, leader) => new DialogState(leader, manager.current)
    },
    talk: {
      RESUME: (manager) => manager.current.paused
    },
    win: {
      NEXT: (manager) => manager.startLevel(manager.level + 1, true),
      MENU: () => new InitState()
    },
    lose: {
      RETRY: (manager) => manager.startLevel(manager.level),
      MENU: () => new InitState()
    },
    pause: {
      // Vuelve a la misma partida, sin cargar el nivel otra vez.
      RESUME: (manager) => manager.current.paused,
      MENU: () => new InitState()
    }
  };

  constructor() {
    this.level = 0;
    this.enter(new InitState());
  }

  // Cambia de estado. Ignora los eventos que el estado no permite.
  change(event, arg) {
    const transition = StateManager.transitions[this.current.name][event];
    if (transition !== undefined) {
      this.enter(transition(this, arg));
    }
  }

  enter(next) {
    this.current = next;
    next.enter();
  }

  // brief: mostrar antes el contexto histórico (al reintentar, no).
  startLevel(number, brief = false) {
    this.level = number;
    game.load(levelManager.getLevel(number));
    return brief && !Bot.active ? new BriefState() : new PlayState();
  }
}


// Estados. Cada uno tiene:
//   enter(): se llama al entrar    draw(): se llama en cada frame
//   keyPressed(key): se llama con cada tecla (ENTER lo maneja la
//   pantalla: activa el botón principal)

// Un frame con la cámara girando despacio, de fondo para los menús.
function drawBackdrop() {
  CameraControl.yaw += min(deltaTime, 50) * 0.00006;
  game.draw();
}

class InitState {
  name = "initial";

  enter() {
    CameraControl.release();
    Tutorial.hide();
    // Un nivel quieto sirve de fondo para el menú.
    game.load(levelManager.getLevel(Progress.unlocked()));
    CameraControl.pitch = 0.12;
    hideHUD();

    const next = Progress.unlocked();
    const level = levelManager.getLevel(next);
    showScreen({
      menu: true,
      kicker: "Derecho de reunión y manifestación pacífica",
      title: "Artículo 37",
      text: "Guía la marcha universitaria hasta la plaza. Pasa por el " +
        "lado libre, cuida la emoción de todos y no dejes que la " +
        "marcha se disperse.",
      buttons: [
        {
          label: next === 0 ? "Marchar" : "Seguir marchando",
          note: level.name,
          primary: true,
          onClick: () => startPlaying("PLAY", next)
        },
        { label: "Elegir marcha", onClick: () => state.change("SELECT") },
        { label: "Personalizar", note: "Tu líder, personajes y banderas",
          onClick: () => state.change("CUSTOMIZE") },
        { label: "Probar micrófono", note: Mic.status(),
          onClick: () => state.change("MIC") },
        {
          label: "Calidad gráfica",
          note: Render.LABELS[Render.quality],
          onClick: () => {
            const list = Render.QUALITIES;
            Render.setQuality(list[(list.indexOf(Render.quality) + 1) % list.length]);
            this.enter();
          }
        },
        { label: "Fuentes y créditos", onClick: () => state.change("CREDITS") },
        {
          label: "Repetir pistas",
          onClick: () => {
            Tutorial.reset();
            this.enter();
          }
        }
      ],
      foot: "«Toda parte del pueblo puede reunirse y manifestarse pública " +
        "y pacíficamente.» Constitución Política de Colombia, art. 37."
    });
  }

  draw() {
    drawBackdrop();
  }

  keyPressed(key) {
  }
}

// Contexto histórico de la marcha que va a empezar (history.js).
class BriefState {
  name = "brief";

  enter() {
    CameraControl.release();
    hideHUD();
    const level = levelManager.getLevel(state.level);
    const history = HISTORY[level.id] || {};
    showScreen({
      kicker: history.kicker || level.city,
      title: level.name,
      text: history.intro || "",
      buttons: [
        { label: "¡A marchar!", note: `${level.km.toFixed(1)} km`, primary: true,
          onClick: () => startPlaying("GO") },
        { label: "Menú", onClick: () => state.change("MENU") }
      ]
    });
  }

  draw() {
    drawBackdrop();
  }

  keyPressed(key) {
  }
}

class CreditsState {
  name = "credits";

  enter() {
    showScreen({
      kicker: "Artículo 37",
      title: "Fuentes y créditos",
      text: HISTORY_CREDITS,
      buttons: [{ label: "Volver", primary: true,
        onClick: () => state.change("MENU") }]
    });
  }

  draw() {
    drawBackdrop();
  }

  keyPressed(key) {
  }
}

class SelectState {
  name = "select";

  enter() {
    const unlocked = Progress.unlocked();
    const buttons = LevelManager.ROUTES.map((route, i) => ({
      label: `${i + 1}. ${route.name}`,
      note: i <= unlocked ?
        `${Stars.text(Stars.best(route.id))} · ${route.city} · ` +
        `${route.km.toFixed(1)} km` : "Bloqueada",
      disabled: i > unlocked,
      primary: i === unlocked,
      onClick: () => startPlaying("PLAY", i)
    }));
    buttons.push({ label: "Volver", onClick: () => state.change("MENU") });

    showScreen({
      kicker: "Elige la marcha",
      title: "Marchas",
      text: "Rutas reales de Bogotá, Medellín y Cali, de la más corta a " +
        "la más larga. Cada marcha que llega a la plaza desbloquea la " +
        "siguiente.",
      buttons: buttons
    });
  }

  draw() {
    drawBackdrop();
  }

  keyPressed(key) {
    if (key === "Escape") {
      state.change("MENU");
    }
  }
}

// Botón para pedir permiso al micrófono (el megáfono se carga
// gritando). refresh() vuelve a mostrar la pantalla con el estado.
function micButton(refresh) {
  return {
    label: Mic.enabled ? "Micrófono activo" : "Activar micrófono",
    note: Mic.enabled ? "Grita para cargar el megáfono" : Mic.status(),
    disabled: Mic.enabled,
    onClick: () => Mic.enable().then(refresh)
  };
}

// Cambia de estado y atrapa el mouse de una vez (el clic o la tecla
// que llegó aquí cuenta como gesto del usuario para el navegador).
function startPlaying(event, arg) {
  Sound.unlock();
  Touch.fullscreen();
  state.change(event, arg);
  CameraControl.lock();
}

class PlayState {
  name = "playing";

  enter() {
    hideScreen();
    Sound.resumeChant();
    Render.watch = undefined;
  }

  draw() {
    // Se limita dt para que nada salte al volver a la pestaña. Con una
    // pista en pantalla, el juego va en cámara lenta.
    const dt = min(deltaTime, 50) / 1000 * Tutorial.timeScale();
    if (!Bot.active) {
      Render.monitor();
    }
    const result = game.update(dt);
    game.draw();
    updateHUD(levelManager.getLevel(state.level));
    Tutorial.update();

    if (result !== undefined) {
      Tutorial.hide();
      state.change(result);
    }
  }

  keyPressed(key) {
    Tutorial.keyPressed(key);
    const k = String(key).toLowerCase();
    if (k === "p") {
      state.change("PAUSE");
    } else if (k === " " || k === "j" || keyCode === 32) {
      game.player.jump();
    } else if (k === "t") {
      game.tarp.toggle();
    } else if (k === "e") {
      const leader = Dialog.nearest();
      if (leader !== undefined) {
        Sound.pauseChant();
        state.change("TALK", leader);
      }
    }
  }
}

class WinState {
  name = "win";

  enter() {
    CameraControl.release();
    if (Bot.active) {
      console.log(`BOT WIN level ${state.level} score ${game.score} ` +
        `time ${game.elapsed.toFixed(1)}`);
    }
    this.last = levelManager.isLast(state.level);
    Progress.unlock(state.level + 1);

    // Estrellas y desbloqueos.
    const done = levelManager.getLevel(state.level);
    const stars = Stars.of(game.elapsed, done.par);
    Stars.save(done.id, stars);
    const firstTime = !Custom.completed().has(done.id);
    Custom.complete(state.level);
    const unlocks = Custom.unlocksOf(state.level);
    const unlocked = firstTime ? [
      unlocks.character && `personaje: ${unlocks.character.name}`,
      unlocks.flag && `bandera: ${unlocks.flag.label}`,
      unlocks.colors && `${unlocks.colors} colores nuevos`
    ].filter(Boolean) : [];
    const summary = `${Stars.text(stars)}  Tiempo ${formatTime(game.elapsed)} ` +
      `(★★ hasta ${formatTime(done.par * 2)}, ★★★ hasta ` +
      `${formatTime(done.par * 1.5)})` +
      (unlocked.length ? `\nDesbloqueaste: ${unlocked.join(" · ")}.` : "");

    if (this.last) {
      showScreen({
        kicker: "La plaza está llena",
        title: "¡Llegaron todas las marchas!",
        text: "Bogotá, Medellín y Cali marcharon hasta sus plazas.\n" +
          `${summary}\nPuntaje: ${game.score}`,
        buttons: [{ label: "Volver al menú", primary: true,
          onClick: () => state.change("MENU") }]
      });
    } else {
      const level = levelManager.getLevel(state.level);
      const next = levelManager.getLevel(state.level + 1);
      showScreen({
        kicker: `Puntaje: ${game.score}`,
        title: `¡Llegaron a ${level.plazaName}!`,
        text: `${summary}\n\n${(HISTORY[level.id] || {}).closing || ""}\n\n` +
          `La siguiente marcha sale de la ${next.name} (${next.city}).`,
        buttons: [
          { label: "Siguiente marcha", note: next.name, primary: true,
            onClick: () => startPlaying("NEXT") },
          { label: "Menú", onClick: () => state.change("MENU") }
        ]
      });
    }
  }

  // La plaza sigue celebrando.
  draw() {
    for (const celebrant of game.crowd.celebrants) {
      celebrant.update(min(deltaTime, 50) / 1000);
    }
    drawBackdrop();
  }

  keyPressed(key) {
  }
}

class LoseState {
  name = "lose";

  enter() {
    CameraControl.release();
    Sound.stopChant();
    if (Bot.active) {
      console.log(`BOT LOSE level ${state.level} emotion ` +
        `${game.player.emotion | 0} march ${game.crowd.active().length} at ` +
        `${(100 * game.player.place.s / game.world.route.length) | 0}%`);
    }
    const title = game.player.emotion <= 0 ?
      "Te quedaste sin emoción" : "La marcha se dispersó";
    showScreen({
      kicker: `Puntaje: ${game.score}`,
      title: title,
      text: "La próxima vez cuida la emoción y mantén unida a la marcha.",
      buttons: [
        { label: "Intentar otra vez", primary: true,
          onClick: () => startPlaying("RETRY") },
        { label: "Menú", onClick: () => state.change("MENU") }
      ]
    });
  }

  draw() {
    game.draw();
  }

  keyPressed(key) {
  }
}

class PauseState {
  name = "pause";

  // paused: el PlayState al que se vuelve.
  constructor(paused) {
    this.paused = paused;
  }

  enter() {
    CameraControl.release();
    Sound.pauseChant();
    showScreen({
      kicker: "La marcha espera",
      title: "Pausa",
      text: "Haz clic en el juego para volver a mover la cámara.",
      buttons: [
        { label: "Continuar", note: "P", primary: true,
          onClick: () => startPlaying("RESUME") },
        micButton(() => this.enter()),
        { label: "Volver al menú", note: "R",
          onClick: () => state.change("MENU") }
      ]
    });
  }

  draw() {
    game.draw();
  }

  keyPressed(key) {
    if (key === "p" || key === "P") {
      startPlaying("RESUME");
    }
    if (key === "r" || key === "R") {
      state.change("MENU");
    }
  }
}


// Level Manager: la configuración de cada nivel. Solo maneja datos;
// los objetos los crea cada módulo.
class LevelManager {
  // Una marcha por universidad, de la ruta más corta a la más larga. La
  // forma de la calle, las alturas de los edificios y los lugares vienen
  // de OpenStreetMap (data/routes.js, ver tools/fetch_osm.py). Aquí va
  // lo propio del juego:
  //   clashes: dónde hay enfrentamientos (fracción de la ruta, 0 a 1)
  //   tanquetas: después de qué enfrentamientos patrulla una tanqueta
  //   sky, skyTop, ambient: la hora del día
  //   rainChance: qué tan seguido llueve (Cali casi no, Bogotá mucho)
  //   par: segundos de una marcha "perfecta", medidos con el piloto
  //     automático (?bot), que va sin ventajas; ver Stars en ui.js
  static ROUTES = [
    {
      id: "distrital",
      clashes: [0.4, 0.74],
      tanquetas: [1],
      sky: [185, 200, 210], skyTop: [95, 140, 195], ambient: 0.45,
      rainChance: 0.5,
      par: 32
    },
    {
      id: "udea",
      clashes: [0.3, 0.62, 0.84],
      tanquetas: [2],
      sky: [215, 200, 170], skyTop: [110, 150, 200], ambient: 0.46,
      rainChance: 0.4,
      par: 40
    },
    {
      id: "nacional",
      clashes: [0.26, 0.5, 0.74],
      tanquetas: [2],
      sky: [220, 165, 115], skyTop: [120, 110, 150], ambient: 0.4,
      rainChance: 0.6,
      par: 58
    },
    {
      id: "pedagogica",
      clashes: [0.2, 0.4, 0.6, 0.8],
      tanquetas: [1, 3],
      sky: [80, 95, 125], skyTop: [35, 45, 80], ambient: 0.33,
      rainChance: 0.65,
      par: 73
    },
    {
      id: "univalle",
      clashes: [0.2, 0.42, 0.64, 0.85],
      tanquetas: [1, 3],
      sky: [205, 215, 225], skyTop: [70, 130, 210], ambient: 0.5,
      rainChance: 0.22,
      par: 88
    }
  ].map((route) => ({
    ...ROUTE_DATA.find((data) => data.id === route.id),
    ...route
  }));

  isLast(number) {
    return number === LevelManager.ROUTES.length - 1;
  }

  getLevel(number) {
    const route = LevelManager.ROUTES[number];
    const { name, city, clashes } = route;

    // El lado bloqueado se alterna (1 derecha, -1 izquierda).
    const blockedSide = (i) => i % 2 === 0 ? 1 : -1;

    // Dificultad de 0 (primera marcha) a 1 (última). La primera es de
    // aprendizaje: sin papabombas, sin piedras y sin gente que se una.
    const d = number / (LevelManager.ROUTES.length - 1);
    const tutorial = number === 0;

    // En la plaza esperan las marchas anteriores de la misma ciudad.
    const earlier = LevelManager.ROUTES.slice(0, number)
      .map((other, i) => ({ other, i }))
      .filter(({ other }) => other.city === city)
      .map(({ i }) => Custom.marchColor(i));

    // Barricadas repartidas entre los enfrentamientos.
    // Ninguna queda pegada a un enfrentamiento: juntas cerrarían el
    // carril libre.
    const barricades = [0.13, 0.55, 0.9, 0.46, 0.27]
      .slice(0, 2 + floor(d * 3))
      .map((at) => {
        const near = clashes.find((c) => abs(c - at) < 0.08);
        return near === undefined ? at :
          constrain(near + (at < near ? -0.09 : 0.09), 0.06, 0.94);
      });

    return {
      number: number,
      id: route.id,
      // Segundos de una marcha "perfecta" (para las estrellas).
      par: route.par,
      name: name,
      city: city,
      km: route.km,
      plazaName: {
        bolivar: "la Plaza de Bolívar",
        luces: "el Parque de las Luces",
        sanfrancisco: "la Plazoleta de San Francisco"
      }[route.plaza],
      // weather.js (shaders.js también usa env). Duraciones en segundos.
      weather: {
        rainChance: route.rainChance,
        dry: [16, 30],
        wet: [6, 10 + 4 * d],
        env: {
          sky: route.sky,
          skyTop: route.skyTop,
          toLight: [0.5, -1, 0.4], // Hacia la luz (-y es arriba).
          ambient: route.ambient,
          fogNear: 600,
          fogFar: 1900
        }
      },
      // world.js: hay una carpa antes de cada enfrentamiento.
      world: {
        id: route.id,
        city: city,
        points: route.points,
        profile: {
          left: route.left, right: route.right,
          bin: route.bin, scale: route.scale
        },
        landmarks: route.landmarks,
        plaza: route.plaza,
        shelters: clashes.map((at) => at - 0.1),
        obstacles: barricades.map((at, i) => ({
          at: at,
          lateral: i % 2 === 0 ? 0 : (i % 4 === 1 ? -18 : 18),
          width: i % 2 === 0 ? 90 : 78,
          height: i % 2 === 0 ? 38 : 46,
          depth: 25,
          color: i % 2 === 0 ? [135, 85, 55] : [80, 105, 120]
        }))
      },
      // player.js
      player: { s: 250 },
      // crowd.js
      crowd: {
        level: number,
        color: Custom.marchColor(number),
        celebrants: earlier,
        marchers: 20,
        minimum: 8,
        bystanders: tutorial ? 0 : round(lerp(5, 9, d)),
        clashes: clashes.map((at, i) => ({
          at: at,
          side: blockedSide(i),
          // Segundos entre lanzamientos.
          launchEvery: lerp(3.4, 2.4, d),
          // Probabilidad de lanzar dos a la vez.
          volleyChance: max(0, d - 0.6),
          papabombChance: tutorial ? 0 : lerp(0.25, 0.38, d),
          stoneEvery: tutorial ? 0 : lerp(5, 3.4, d)
        }))
      },
      // vehicles.js: tanquetas después de algunos enfrentamientos, en el
      // lado que estaba libre.
      vehicles: route.tanquetas.map((i) => ({
        at: clashes[i] + 0.05,
        lateral: -80 * blockedSide(i),
        range: 70,
        speed: 60 + 25 * d
      }))
    };
  }
}
