// Interfaz: textos y botones en HTML sobre el canvas (ver index.html).

// Guarda datos pequeños en el navegador. Si el navegador no deja
// (modo privado, vista previa), el juego sigue funcionando sin ellos.
const Store = {
  get(key, fallback) {
    try {
      const value = localStorage.getItem("a37." + key);
      return value === null ? fallback : JSON.parse(value);
    } catch (error) {
      return fallback;
    }
  },

  set(key, value) {
    try {
      localStorage.setItem("a37." + key, JSON.stringify(value));
    } catch (error) {
      // Sin almacenamiento: no pasa nada.
    }
  }
};

// Estrellas por tiempo. par: el tiempo de una marcha "perfecta"
// (medido con el piloto automático, ver LevelManager).
//   1 estrella: llegar a la plaza.
//   2 estrellas: en el doble de par o menos.
//   3 estrellas: en par más la mitad (1,5 veces) o menos.
const Stars = {
  of(time, par) {
    return 1 + (time <= par * 2 ? 1 : 0) + (time <= par * 1.5 ? 1 : 0);
  },

  best(id) {
    return Store.get("stars", {})[id] || 0;
  },

  save(id, stars) {
    const all = Store.get("stars", {});
    all[id] = max(all[id] || 0, stars);
    Store.set("stars", all);
  },

  text(stars) {
    return "★".repeat(stars) + "☆".repeat(3 - stars);
  }
};

// 125 segundos -> "2:05".
function formatTime(seconds) {
  const s = max(0, floor(seconds));
  return `${floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

// Pantalla completa: menú, pausa, victoria y derrota.
// options: { kicker, title, text, foot, buttons: [{ label, onClick,
//   primary, disabled, note }] }
// ENTER activa el botón principal (ver pressPrimary()).
function showScreen(options) {
  const screen = document.getElementById("screen");
  screen.querySelector(".kicker").textContent = options.kicker || "";
  screen.querySelector("h1").textContent = options.title || "";
  screen.querySelector(".lead").textContent = options.text || "";
  screen.querySelector(".foot").textContent = options.foot || "";
  screen.classList.toggle("is-menu", options.menu === true);
  // compact: título más pequeño (el diálogo necesita espacio).
  screen.classList.toggle("is-compact", options.compact === true);
  screen.querySelector(".content").replaceChildren(
    ...(options.content ? [options.content] : []));

  const actions = screen.querySelector(".actions");
  actions.replaceChildren();
  for (const button of options.buttons || []) {
    const element = document.createElement("button");
    element.type = "button";
    element.className = "btn" + (button.primary ? " btn-primary" : "") +
      (button.plain ? " btn-text" : "");
    element.disabled = button.disabled === true;
    element.textContent = button.label;
    if (button.note) {
      const note = document.createElement("small");
      note.textContent = button.note;
      element.append(note);
    }
    element.addEventListener("click", (event) => {
      event.stopPropagation();
      button.onClick();
    });
    actions.append(element);
  }

  screen.hidden = false;
}

function hideScreen() {
  document.getElementById("screen").hidden = true;
}

function pressPrimary() {
  const button = document.querySelector("#screen .btn-primary:not(:disabled)");
  if (button && !document.getElementById("screen").hidden) {
    button.click();
  }
}

// Información durante la partida.
function updateHUD(level) {
  const { player, crowd, world, weather } = game;
  const progress = floor(100 * player.place.s / world.route.length);
  const hud = document.getElementById("hud");
  const field = (name) => document.querySelector(`[data-hud="${name}"]`);
  const gas = game.clouds.some((cloud) => cloud.contains(player.pos));
  const obstacleAhead = world.obstacles.some((obstacle) =>
    obstacle.s - player.place.s > 0 &&
    obstacle.s - player.place.s < 260);
  const active = crowd.active().length;
  const emotion = ceil(player.emotion);

  hud.hidden = false;
  document.getElementById("keys").hidden = false;
  field("level").textContent = level.name;
  field("city").textContent = player.name ?
    `${level.city} · Lidera ${player.name}` : level.city;
  field("weather").textContent = weather.describe();
  field("weather").dataset.rain = weather.rain > 0.1 ? "yes" : "no";
  field("emotion-value").textContent = `${emotion}`;
  field("emotion").style.setProperty("--fill", `${emotion}%`);
  field("emotion").classList.toggle("is-low", emotion < 30);
  field("crowd-value").textContent = `${active}`;
  field("crowd").style.setProperty("--fill",
    `${100 * active / game.marchStart}%`);
  field("crowd").style.setProperty("--min",
    `${100 * crowd.minimum / game.marchStart}%`);
  field("crowd").classList.toggle("is-low", active < crowd.minimum + 3);
  field("route-value").textContent = `${progress}%`;
  field("route").style.setProperty("--fill", `${progress}%`);
  field("score").textContent = floor(game.score);
  field("gas").hidden = !gas;
  field("obstacle").hidden = !obstacleAhead || game.tarp.covering();

  // Megáfono: carga y, si hay micrófono, el volumen en vivo.
  const megaphone = game.megaphone;
  const charge = megaphone.chanting() ? 100 : megaphone.charge;
  field("megaphone").style.setProperty("--fill", `${charge}%`);
  field("megaphone").classList.toggle("is-chanting", megaphone.chanting());
  field("megaphone-value").textContent = megaphone.chanting() ?
    "¡Cantando!" : `${floor(charge)}%`;
  field("mic").hidden = !Mic.enabled;
  field("mic").style.setProperty("--fill", `${megaphone.level}%`);
  field("mic").classList.toggle("is-valid", megaphone.level >= Megaphone.VALID);
  field("mic-note").textContent = Mic.enabled ?
    `Voz ${round(megaphone.level)} % (carga desde ${Megaphone.VALID} %) · M` :
    (Touch.enabled ? "Mantén MEGÁFONO para cargar" : "Mantén M para cargar");

  // Tiempo y la meta de 3 estrellas.
  const threeStars = level.par * 1.5;
  field("time").textContent = `⏱ ${formatTime(game.elapsed)} · ★★★ ` +
    `hasta ${formatTime(threeStars)}`;
  field("time").dataset.late = game.elapsed > threeStars ? "yes" : "no";

  // Plástico y calor.
  const tarp = game.tarp;
  // Ventajas que dejó un diálogo: resistencia al gas y tregua.
  const buffs = [];
  if (game.shield > 0) {
    buffs.push(`Resistencia al gas · ${ceil(game.shield)} s`);
  }
  const truce = max(0, ...game.crowd.clashes.map((c) => c.truce));
  if (truce > 0) {
    buffs.push(`Tregua · ${ceil(truce)} s`);
  }
  field("buff").hidden = buffs.length === 0;
  field("buff").textContent = buffs.join(" · ");
  field("tarp").textContent = tarp.on ? "Plástico puesto" : "Plástico guardado";
  field("tarp").dataset.on = tarp.on ? "yes" : "no";
  field("heat").hidden = !tarp.hot();

  // Placas de memoria: se leen al pasar cerca.
  for (const milestone of world.milestones) {
    if (!milestone.read && abs(milestone.s - player.place.s) < 170) {
      milestone.read = true;
      showMemory(milestone.title, milestone.text);
    }
  }

  // Lugar conocido por el que se está pasando (datos de OSM).
  const landmark = world.landmarkNear(player.place.s);
  field("place").hidden = landmark === undefined;
  if (landmark !== undefined) {
    field("place").textContent = `📍 ${landmark.name}`;
  }

  // ¿Hay un líder cerca para dialogar?
  const leader = Dialog.nearest();
  field("talk").hidden = leader === undefined;
  if (leader !== undefined) {
    field("talk-who").textContent = leader.role === "esmad" ?
      "con el comandante del ESMAD" : "con el líder de los encapuchados";
  }

  // Efectos de pantalla: destello de papabomba y gas.
  const effects = document.getElementById("effects");
  effects.style.setProperty("--flash", game.flash.toFixed(3));
  effects.style.setProperty("--gas", game.gasView.toFixed(3));
}

// Mensaje corto que aparece y se va solo (por ejemplo, alguien se unió).
function showToast(text) {
  const toast = document.getElementById("toast");
  toast.textContent = text;
  toast.classList.remove("is-shown");
  void toast.offsetWidth;          // Reinicia la animación.
  toast.classList.add("is-shown");
}

// Placa de memoria: aparece unos segundos y se va sola.
function showMemory(title, text) {
  const memory = document.getElementById("memory");
  memory.querySelector("strong").textContent = title;
  memory.querySelector("p").textContent = text;
  memory.hidden = false;
  clearTimeout(showMemory.timer);
  showMemory.timer = setTimeout(() => {
    memory.hidden = true;
  }, 11000);
}

function hideMemory() {
  clearTimeout(showMemory.timer);
  document.getElementById("memory").hidden = true;
}

// Letrero grande en el centro (el cántico).
function showBanner(text) {
  const banner = document.getElementById("banner");
  banner.textContent = text;
  banner.classList.remove("is-shown");
  void banner.offsetWidth;
  banner.classList.add("is-shown");
}

function hideHUD() {
  document.getElementById("hud").hidden = true;
  document.getElementById("keys").hidden = true;
  document.getElementById("talk").hidden = true;
  hideMemory();
  const effects = document.getElementById("effects");
  effects.style.setProperty("--flash", 0);
  effects.style.setProperty("--gas", 0);
}

// Resalta (titilando) una parte del HUD, o quita el resaltado.
function highlightHUD(name) {
  for (const element of document.querySelectorAll(".is-highlighted")) {
    element.classList.remove("is-highlighted");
  }
  if (name !== undefined) {
    const element = document.querySelector(`[data-hud-box="${name}"]`);
    if (element) {
      element.classList.add("is-highlighted");
    }
  }
}
