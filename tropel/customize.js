// Personalización y desbloqueos: cómo se ve quien lidera, las banderas,
// los personajes homenaje y el color de cada marcha. Se guarda en el
// navegador (Store, ver ui.js).
//
// Se empieza con lo básico (camisetas amarilla, azul y roja, la bandera
// de Colombia). Cada marcha que llega a la plaza desbloquea colores, la
// bandera de su universidad y un personaje homenaje.
// unlock: índice de la marcha que hay que completar (-1: desde el inicio).

const Custom = {
  // Los tonos de piel nunca se bloquean.
  SKINS: [[245, 210, 180], [225, 180, 140], [200, 150, 115], [165, 115, 85],
    [125, 85, 60], [90, 60, 45]],

  SHIRTS: [
    { rgb: [235, 185, 55], unlock: -1 },   // Amarillo
    { rgb: [55, 95, 190], unlock: -1 },    // Azul
    { rgb: [205, 45, 55], unlock: -1 },    // Rojo
    { rgb: [232, 228, 218], unlock: 0 },
    { rgb: [35, 35, 40], unlock: 0 },
    { rgb: [40, 150, 90], unlock: 1 },
    { rgb: [240, 130, 50], unlock: 1 },
    { rgb: [150, 80, 170], unlock: 2 },
    { rgb: [60, 175, 185], unlock: 3 },
    { rgb: [230, 120, 160], unlock: 4 }
  ],

  PANTS: [
    { rgb: [50, 55, 75], unlock: -1 },
    { rgb: [40, 40, 45], unlock: -1 },
    { rgb: [90, 75, 60], unlock: 0 },
    { rgb: [70, 90, 130], unlock: 1 },
    { rgb: [120, 120, 125], unlock: 2 },
    { rgb: [60, 90, 60], unlock: 3 }
  ],

  ACCESSORIES: [
    { id: "panoleta", label: "Pañoleta" },
    { id: "gorra", label: "Gorra" },
    { id: "bandera", label: "Bandera" },
    { id: "pancarta", label: "Pancarta" },
    { id: "ninguno", label: "Nada" }
  ],

  // Banderas: franjas horizontales [color, peso]. Las universitarias son
  // banderines con sus colores institucionales (ver HISTORIA.md: algunas
  // están por confirmar).
  FLAGS: [
    { id: "colombia", label: "Colombia", unlock: -1,
      stripes: [[[252, 209, 22], 2], [[0, 56, 147], 1], [[206, 17, 38], 1]] },
    { id: "distrital", label: "Distrital", unlock: 0,
      stripes: [[[237, 50, 55], 1], [[180, 151, 57], 1], [[18, 145, 192], 1]] },
    { id: "udea", label: "U. de Antioquia", unlock: 1,
      stripes: [[[250, 250, 248], 1], [[0, 128, 60], 1]] },
    { id: "nacional", label: "U. Nacional", unlock: 2,
      stripes: [[[250, 250, 248], 1], [[35, 90, 60], 1]] },
    { id: "pedagogica", label: "U. Pedagógica", unlock: 3,
      stripes: [[[30, 70, 150], 1], [[250, 250, 248], 1]] },
    { id: "univalle", label: "U. del Valle", unlock: 4,
      stripes: [[[205, 30, 40], 2], [[250, 250, 248], 1]] }
  ],

  // Personajes homenaje: figuras sociales y culturales, estilizadas y
  // reconocibles por sus símbolos. perk: una pequeña ventaja ligada a su
  // legado (las estrellas se calibran sin ventajas).
  CHARACTERS: [
    { id: "tu", name: "Tú", unlock: -1 },
    {
      id: "mockus", name: "Antanas Mockus", unlock: 0,
      look: { skin: [232, 200, 175], shirt: [235, 190, 40], pants: [55, 55, 70],
        hair: [150, 148, 145] },
      features: { beard: [150, 148, 145], cape: [200, 40, 50], emblem: true },
      perk: { dialog: 0.15 },
      perkText: "Cultura ciudadana: +15 % de éxito al dialogar.",
      bio: "Matemático y filósofo, rector de la Universidad Nacional y dos " +
        "veces alcalde de Bogotá (1995-1997 y 2001-2003). Su «cultura " +
        "ciudadana» usó símbolos y pedagogía, como los mimos de tránsito y " +
        "el traje de Supercívico, para cambiar comportamientos."
    },
    {
      id: "cano", name: "María Cano", unlock: 1,
      look: { skin: [228, 192, 162], shirt: [45, 40, 55], pants: [45, 40, 55],
        hair: [38, 30, 26] },
      features: { skirt: [45, 40, 55], bun: true, flower: [210, 40, 50] },
      perk: { join: 0.6 },
      perkText: "La Flor del Trabajo: la gente del andén se une desde más lejos.",
      bio: "Poeta y líder obrera de Medellín (1887-1967), llamada «la Flor " +
        "del Trabajo». Recorrió el país defendiendo los derechos de los " +
        "trabajadores y es considerada la primera mujer líder política " +
        "de Colombia."
    },
    {
      id: "garzon", name: "Jaime Garzón", unlock: 2,
      look: { skin: [205, 160, 125], shirt: [70, 72, 80], pants: [55, 57, 65],
        hair: [30, 26, 24] },
      features: { glasses: true, tie: [180, 40, 45], collar: true },
      perk: { chant: 10 },
      perkText: "Humor: el cántico anima más (+10 de emoción y paciencia).",
      bio: "Humorista, periodista y pedagogo de paz (1960-1999). Estudió " +
        "Derecho en la Universidad Nacional. Con personajes como Heriberto " +
        "de la Calle criticó al poder con humor. Fue asesinado en Bogotá " +
        "en 1999."
    },
    {
      id: "radke", name: "Franzisca Radke", unlock: 3,
      look: { skin: [238, 210, 188], shirt: [45, 60, 95], pants: [45, 60, 95],
        hair: [205, 200, 195] },
      features: { skirt: [45, 60, 95], bun: true, glasses: true, book: true },
      perk: { rest: 0.4 },
      perkText: "Pedagogía: la marcha recupera paciencia un 40 % más rápido.",
      bio: "Pedagoga alemana que fundó en 1955 la Universidad Pedagógica " +
        "Nacional Femenina, hoy la Universidad Pedagógica Nacional, y abrió " +
        "a las mujeres la formación universitaria de maestras."
    },
    {
      id: "zuleta", name: "Estanislao Zuleta", unlock: 4,
      look: { skin: [215, 175, 140], shirt: [110, 85, 60], pants: [50, 48, 52],
        hair: [40, 32, 28] },
      features: { beard: [40, 32, 28], mustache: true, glasses: true, book: true },
      perk: { resilience: 0.2 },
      perkText: "Elogio de la dificultad: pierdes 20 % menos emoción.",
      bio: "Filósofo autodidacta y maestro de la Universidad del Valle, " +
        "donde enseñó hasta su muerte en 1990. Allí recibió en 1980 el " +
        "doctorado honoris causa y leyó el «Elogio de la dificultad», que " +
        "aún se lee en las universidades del país."
    }
  ],

  // Colores para las marchas (además del de cada universidad).
  MARCH: [
    { rgb: [235, 185, 55], unlock: -1 },
    { rgb: [55, 95, 190], unlock: -1 },
    { rgb: [205, 45, 55], unlock: -1 },
    { rgb: [40, 150, 90], unlock: 1 },
    { rgb: [232, 228, 218], unlock: 2 },
    { rgb: [80, 130, 205], unlock: 3 },
    { rgb: [150, 80, 170], unlock: 2 },
    { rgb: [240, 130, 50], unlock: 1 },
    { rgb: [60, 175, 185], unlock: 4 },
    { rgb: [35, 35, 40], unlock: 0 }
  ],

  NAME_LENGTH: 18,

  DEFAULT_LEADER: {
    name: "",
    skin: [200, 150, 115],
    shirt: [205, 45, 55],
    pants: [50, 55, 75],
    accessory: "panoleta",
    flag: "colombia",
    character: "tu"
  },

  // Marchas completadas (ids). Se marca al llegar a la plaza.
  completed() {
    return new Set(Store.get("completed", []));
  },

  complete(number) {
    const done = Custom.completed();
    done.add(LevelManager.ROUTES[number].id);
    Store.set("completed", [...done]);
  },

  isUnlocked(item) {
    return item.unlock < 0 ||
      Custom.completed().has(LevelManager.ROUTES[item.unlock].id);
  },

  // Lo que se desbloquea al completar la marcha 'number' (para mostrarlo).
  unlocksOf(number) {
    const lists = [Custom.SHIRTS, Custom.PANTS, Custom.MARCH];
    const colors = lists.reduce((n, list) =>
      n + list.filter((c) => c.unlock === number).length, 0);
    return {
      character: Custom.CHARACTERS.find((c) => c.unlock === number),
      flag: Custom.FLAGS.find((f) => f.unlock === number),
      colors: colors
    };
  },

  leader() {
    return { ...Custom.DEFAULT_LEADER, ...Store.get("leader", {}) };
  },

  setLeader(changes) {
    Store.set("leader", { ...Custom.leader(), ...changes });
  },

  character() {
    const id = Custom.leader().character;
    const character = Custom.CHARACTERS.find((c) => c.id === id);
    return character && Custom.isUnlocked(character) ? character :
      Custom.CHARACTERS[0];
  },

  // Cómo se ve quien lidera: lo personalizado o el personaje elegido.
  look() {
    const leader = Custom.leader();
    const character = Custom.character();
    if (character.id === "tu") {
      return { ...leader, hair: [40, 32, 28], features: {} };
    }
    return {
      ...character.look,
      name: character.name,
      accessory: leader.accessory === "bandera" ? "bandera" : "ninguno",
      flag: leader.flag,
      features: character.features
    };
  },

  // Valor de una ventaja del personaje elegido (0 si no la tiene).
  perk(name) {
    // El piloto automático juega sin ventajas (así se calibran las estrellas).
    if (Bot.active) {
      return 0;
    }
    const perk = Custom.character().perk;
    return (perk && perk[name]) || 0;
  },

  flag(id) {
    const flag = Custom.FLAGS.find((f) => f.id === id);
    return flag && Custom.isUnlocked(flag) ? flag : Custom.FLAGS[0];
  },

  // Color de la marcha número i (por defecto, el de su universidad).
  marchColor(i) {
    const route = LevelManager.ROUTES[i];
    const saved = Store.get("marchColors", {});
    return (route && saved[route.id]) || MARCH_COLORS[i];
  },

  setMarchColor(i, rgb) {
    const saved = Store.get("marchColors", {});
    saved[LevelManager.ROUTES[i].id] = rgb;
    Store.set("marchColors", saved);
  },

  reset() {
    Store.set("leader", {});
    Store.set("marchColors", {});
  }
};

const rgbCss = (rgb) => `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
const sameColor = (a, b) => a.every((c, i) => c === b[i]);


// Pantalla "Personalizar": a la izquierda las opciones y a la derecha
// el líder en 3D, girando.
class CustomizeState {
  name = "customize";

  enter() {
    hideHUD();
    // La cámara empieza de frente al líder.
    CameraControl.yaw = game.player.angle + PI;
    this.apply();
    this.render();
  }

  // Arma (o vuelve a armar) el panel con las opciones actuales.
  render() {
    const leader = Custom.leader();
    const character = Custom.character();
    const panel = document.createElement("div");
    panel.className = "custom";

    const row = (title) => {
      const element = document.createElement("div");
      element.className = "custom-row";
      const name = document.createElement("span");
      name.className = "custom-label";
      name.textContent = title;
      element.append(name);
      return element;
    };

    const pick = (changes) => {
      Custom.setLeader(changes);
      this.apply();
      this.render();
    };

    // Botones de texto (personajes, accesorios, banderas). Lo bloqueado
    // se ve, pero dice qué marcha hay que completar.
    const choices = (title, items, selected, onPick) => {
      const element = row(title);
      const list = document.createElement("div");
      list.className = "chips";
      for (const item of items) {
        const unlocked = item.unlock === undefined || Custom.isUnlocked(item);
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "choice";
        chip.textContent = unlocked ? item.label :
          `🔒 ${item.label}`;
        chip.disabled = !unlocked;
        if (!unlocked) {
          chip.title = `Completa la marcha de la ` +
            `${LevelManager.ROUTES[item.unlock].name}`;
        }
        chip.setAttribute("aria-pressed", item.id === selected);
        chip.addEventListener("click", () => onPick(item));
        list.append(chip);
      }
      element.append(list);
      return element;
    };

    const swatches = (title, items, selected, onPick) => {
      const element = row(title);
      const list = document.createElement("div");
      list.className = "swatches";
      for (const item of items) {
        const rgb = item.rgb || item;
        const unlocked = item.rgb === undefined || Custom.isUnlocked(item);
        const button = document.createElement("button");
        button.type = "button";
        button.className = "swatch";
        button.style.background = rgbCss(rgb);
        button.disabled = !unlocked;
        button.setAttribute("aria-label", unlocked ? `${title}: ${rgb.join(", ")}` :
          `${title}: bloqueado`);
        button.setAttribute("aria-pressed", sameColor(rgb, selected));
        button.addEventListener("click", () => onPick(rgb));
        list.append(button);
      }
      element.append(list);
      return element;
    };

    // Personaje.
    panel.append(choices("Personaje",
      Custom.CHARACTERS.map((c) => ({ ...c, label: c.name })),
      character.id, (c) => pick({ character: c.id })));

    if (character.id === "tu") {
      // Nombre.
      const label = document.createElement("label");
      label.className = "custom-label";
      label.textContent = "Nombre";
      const input = document.createElement("input");
      input.type = "text";
      input.maxLength = Custom.NAME_LENGTH;
      input.placeholder = "¿Cómo te llamas?";
      input.value = leader.name;
      input.addEventListener("input", () => {
        Custom.setLeader({ name: input.value.trim() });
      });
      label.append(input);
      panel.append(label);

      panel.append(swatches("Piel", Custom.SKINS, leader.skin,
        (rgb) => pick({ skin: rgb })));
      panel.append(swatches("Camiseta", Custom.SHIRTS, leader.shirt,
        (rgb) => pick({ shirt: rgb })));
      panel.append(swatches("Pantalón", Custom.PANTS, leader.pants,
        (rgb) => pick({ pants: rgb })));
      panel.append(choices("Accesorio", Custom.ACCESSORIES, leader.accessory,
        (a) => pick({ accessory: a.id })));
    } else {
      // Ficha del personaje.
      const card = document.createElement("div");
      card.className = "character-card";
      const bio = document.createElement("p");
      bio.textContent = character.bio;
      const perk = document.createElement("p");
      perk.className = "character-perk";
      perk.textContent = character.perkText;
      card.append(bio, perk);
      panel.append(card);
      panel.append(choices("Lleva",
        [{ id: "bandera", label: "Bandera" }, { id: "ninguno", label: "Nada más" }],
        leader.accessory === "bandera" ? "bandera" : "ninguno",
        (a) => pick({ accessory: a.id })));
    }

    if (leader.accessory === "bandera") {
      panel.append(choices("Bandera",
        Custom.FLAGS.map((f) => ({ ...f, label: f.label })),
        Custom.flag(leader.flag).id, (f) => pick({ flag: f.id })));
    }

    // Color de cada marcha.
    const marches = document.createElement("details");
    marches.className = "custom-marches";
    marches.open = this.marchesOpen === true;
    marches.addEventListener("toggle", () => {
      this.marchesOpen = marches.open;
    });
    const summary = document.createElement("summary");
    summary.textContent = "Colores de las marchas";
    marches.append(summary);
    LevelManager.ROUTES.forEach((route, i) => {
      const own = { rgb: MARCH_COLORS[i], unlock: -1 };
      marches.append(swatches(route.name, [own, ...Custom.MARCH],
        Custom.marchColor(i), (rgb) => {
          Custom.setMarchColor(i, rgb);
          this.apply();
          this.render();
        }));
    });
    panel.append(marches);

    const done = Custom.completed().size;
    showScreen({
      menu: true,
      kicker: `Tu líder · ${done} de ${LevelManager.ROUTES.length} marchas completadas`,
      title: "Personalizar",
      content: panel,
      buttons: [
        { label: "Listo", primary: true, onClick: () => state.change("MENU") },
        {
          label: "Volver a lo de antes",
          onClick: () => {
            Custom.reset();
            this.apply();
            this.render();
          }
        }
      ]
    });
  }

  // Aplica los cambios a la vista previa.
  apply() {
    game.player.applyLook(Custom.look());
    const color = Custom.marchColor(game.levelNumber);
    for (const marcher of game.crowd.marchers) {
      marcher.colors.body = color;
    }
  }

  // El líder de cerca, con la cámara girando a su alrededor.
  draw() {
    CameraControl.yaw += min(deltaTime, 50) * 0.0004;
    CameraControl.pitch = 0.08;
    CameraControl.distance = 105;
    CameraControl.shift = width > 760 ? 36 : 0;
    game.hideCrowd = true;
    game.draw();
    game.hideCrowd = false;
    CameraControl.shift = 0;
  }

  keyPressed(key) {
  }
}
