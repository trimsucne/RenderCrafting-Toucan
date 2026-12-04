// Pistas: cuando aparece algo nuevo, el juego va en cámara lenta, la
// pantalla titila suavemente y se muestra qué hacer (teclas y texto).
// Cada pista sale una sola vez; las vistas se guardan en el navegador.

class Tutorial {
  // Velocidad del juego mientras hay una pista.
  static SLOW = 0.18;

  // Milisegundos mínimos antes de poder cerrarla y máximos en pantalla.
  static MIN_TIME = 700;
  static MAX_TIME = 6000;

  // text: qué hacer. keys: teclas que se resaltan (y que la cierran).
  // mouse: muestra el ícono del mouse. hud: parte del HUD que titila.
  // done(): la pista se cierra sola cuando se cumple.
  static HINTS = {
    move: {
      touchText: "Usa el joystick de abajo a la izquierda para caminar y arrastra el lado derecho para mirar. La marcha te sigue.",
      text: "Haz clic en el juego y mueve el mouse para mirar. " +
        "Camina con WASD o las flechas: la marcha te sigue.",
      keys: ["W", "A", "S", "D"],
      mouse: true,
      done: () => game.player.moving && (Touch.enabled || CameraControl.locked())
    },
    run: {
      touchText: "Empuja el joystick hasta el borde para correr. Cuesta emoción.",
      text: "Mantén SHIFT para correr. Cuesta emoción.",
      keys: ["SHIFT"],
      hud: "emotion",
      done: () => game.player.running
    },
    obstacle: {
      touchText: "Barricada adelante: sáltala con SALTAR o rodéala. La marcha la rodea sola.",
      text: "Barricada adelante: sáltala con ESPACIO o rodéala. " +
        "La marcha la rodea sola.",
      keys: ["ESPACIO"],
      done: () => game.player.hop > 0
    },
    esmad: {
      text: "El ESMAD bloquea casi toda la calle. " +
        "Pasa por el lado libre, pegado al andén.",
      keys: []
    },
    gas: {
      text: "¡Círculo rojo! Ahí va a caer el gas lacrimógeno. " +
        "Sal del círculo y aleja a la marcha.",
      keys: []
    },
    rain: {
      touchText: "Llueve: toca PLÁSTICO. Cubre a la marcha, pero el bloque ya no se puede dividir y avanza más despacio.",
      text: "Llueve: saca el plástico con T. Cubre a la marcha, pero el " +
        "bloque ya no se puede dividir y avanza más despacio.",
      keys: ["T"],
      hud: "tarp",
      done: () => game.tarp.on
    },
    heat: {
      touchText: "Salió el sol: toca PLÁSTICO para guardarlo o todos se acaloran y pierden emoción.",
      text: "Salió el sol: guarda el plástico con T o todos se acaloran " +
        "y pierden emoción.",
      keys: ["T"],
      hud: "tarp",
      done: () => !game.tarp.on
    },
    megaphone: {
      touchText: "Grita al micrófono (o mantén MEGÁFONO) para cargar el megáfono. Lleno: ¡cántico! Anima a todos y trae de vuelta a quien se va.",
      text: "Grita al micrófono (o mantén M) para cargar el megáfono. " +
        "Lleno: ¡cántico! Anima a todos y trae de vuelta a quien se va.",
      keys: ["M"],
      hud: "megaphone"
    },
    leader: {
      touchText: "El rombo amarillo marca a un líder. Acércate y toca DIALOGAR. Cerca de los líderes no cae nada.",
      text: "El rombo amarillo marca a un líder. Acércate y presiona E " +
        "para dialogar. Cerca de los líderes no cae nada.",
      keys: ["E"]
    },
    papabomba: {
      text: "¡Papabomba! Aturde y dispersa a la marcha. " +
        "Sal del círculo naranja.",
      keys: []
    },
    stone: {
      text: "Los encapuchados tiran piedras... y caen sobre la marcha. " +
        "Dialogar con su líder puede calmarlos.",
      keys: []
    },
    memory: {
      text: "Placa de memoria adelante: al pasar cerca, lees un hecho " +
        "histórico de la protesta estudiantil. El juego no se detiene.",
      keys: []
    },
    bystanders: {
      text: "Gente en el andén: pasa cerca con la emoción alta " +
        "(o cantando) y se une a la marcha.",
      keys: [],
      hud: "crowd"
    },
    shelter: {
      text: "Carpa azul adelante: debajo recuperas emoción, aunque llueva.",
      keys: [],
      hud: "emotion"
    },
    march: {
      text: "Alguien se fue de la marcha. Si quedan menos de las mínimas, " +
        "la marcha se dispersa y pierdes.",
      keys: [],
      hud: "crowd"
    },
    tanqueta: {
      text: "La tanqueta dispara agua y empuja a la marcha. " +
        "No te le acerques: chocarla baja la emoción.",
      keys: []
    },
    emotion: {
      text: "Tu emoción está baja. Camina sin correr, sal de la lluvia " +
        "o busca una carpa azul.",
      keys: [],
      hud: "emotion"
    }
  };

  // Nombre del botón táctil que corresponde a cada tecla.
  static TOUCH_NAMES = {
    W: "Joystick", A: "Joystick", S: "Joystick", D: "Joystick",
    SHIFT: "Joystick al borde", ESPACIO: "Saltar", T: "Plástico",
    M: "Megáfono", E: "Dialogar"
  };

  static current = undefined;
  // Con el piloto automático no hay pistas.
  static seen = new Set(Store.get("hints", []));

  static reset() {
    Tutorial.seen = new Set();
    Store.set("hints", []);
  }

  static timeScale() {
    return Tutorial.current === undefined ? 1 : Tutorial.SLOW;
  }

  static show(id) {
    if (Bot.active || Tutorial.seen.has(id) || Tutorial.current !== undefined) {
      return;
    }
    const hint = Tutorial.HINTS[id];
    Tutorial.current = { id: id, hint: hint, start: millis() };
    Tutorial.seen.add(id);
    Store.set("hints", [...Tutorial.seen]);

    const element = document.getElementById("hint");
    element.querySelector("p").textContent =
      Touch.enabled && hint.touchText ? hint.touchText : hint.text;
    const keys = element.querySelector(".hint-keys");
    keys.replaceChildren();
    // En celular, las teclas se muestran como los botones en pantalla.
    const names = Touch.enabled ?
      [...new Set(hint.keys.map((k) => Tutorial.TOUCH_NAMES[k] || k))] :
      hint.keys;
    if (hint.mouse && !Touch.enabled) {
      const mouse = document.createElement("span");
      mouse.className = "mouse";
      mouse.setAttribute("aria-label", "Mouse");
      keys.append(mouse);
    }
    for (const key of names) {
      const kbd = document.createElement("kbd");
      kbd.textContent = key;
      keys.append(kbd);
    }
    element.hidden = false;
    highlightHUD(hint.hud);
  }

  static hide() {
    Tutorial.current = undefined;
    document.getElementById("hint").hidden = true;
    highlightHUD(undefined);
  }

  static elapsed() {
    return millis() - Tutorial.current.start;
  }

  // Se llama con cada tecla durante la partida.
  static keyPressed(key) {
    if (Tutorial.current === undefined ||
        Tutorial.elapsed() < Tutorial.MIN_TIME) {
      return;
    }
    const names = Tutorial.current.hint.keys;
    const pressed = key === " " ? "ESPACIO" : String(key).toUpperCase();
    if (names.length === 0 || names.includes(pressed) ||
        ["ARROWUP", "ARROWDOWN", "ARROWLEFT", "ARROWRIGHT"].includes(pressed)) {
      Tutorial.hide();
    }
  }

  // Se llama en cada frame de la partida: cierra la pista actual si ya
  // se cumplió y busca si hay que mostrar otra.
  static update() {
    if (Tutorial.current !== undefined) {
      const { hint } = Tutorial.current;
      const elapsed = Tutorial.elapsed();
      const done = hint.done !== undefined && hint.done();
      if (elapsed > Tutorial.MAX_TIME ||
          (done && elapsed > Tutorial.MIN_TIME)) {
        Tutorial.hide();
      }
      return;
    }

    const { player, world, crowd, weather, vehicles } = game;
    const s = player.place.s;
    const ahead = (at, distance) => at - s > -40 && at - s < distance;

    Tutorial.show("move");
    if (game.elapsed > 9) {
      Tutorial.show("run");
    }
    if (game.elapsed > 22) {
      Tutorial.show("megaphone");
    }
    if (game.tarp.hot()) {
      Tutorial.show("heat");
    }
    const styles = game.projectiles.map((p) => p.style);
    if (styles.includes(Projectile.STYLES.papabomba)) {
      Tutorial.show("papabomba");
    }
    if (styles.includes(Projectile.STYLES.stone)) {
      Tutorial.show("stone");
    }
    if (crowd.leaders().some((leader) => !leader.talked &&
      Physics.groundDist(leader.pos, player.pos) < 260)) {
      Tutorial.show("leader");
    }
    if (world.milestones.some((m) => ahead(m.s, 320))) {
      Tutorial.show("memory");
    }
    if (crowd.bystanders.some((b) =>
      Physics.groundDist(b.pos, player.pos) < 350)) {
      Tutorial.show("bystanders");
    }
    if (world.obstacles.some((o) => ahead(o.s, 300))) {
      Tutorial.show("obstacle");
    }
    if (crowd.clashes.some((clash) => ahead(clash.s, 650))) {
      Tutorial.show("esmad");
    }
    if (styles.includes(Projectile.STYLES.gas)) {
      Tutorial.show("gas");
    }
    if (weather.rain > 0.15) {
      Tutorial.show("rain");
    }
    if (world.shelters.some((shelter) =>
      Physics.groundDist(shelter, player.pos) < 320)) {
      Tutorial.show("shelter");
    }
    if (crowd.active().length < game.marchStart) {
      Tutorial.show("march");
    }
    if (vehicles.some((v) => Physics.groundDist(v.pos, player.pos) < 520)) {
      Tutorial.show("tanqueta");
    }
    if (player.emotion < 40) {
      Tutorial.show("emotion");
    }
  }
}
