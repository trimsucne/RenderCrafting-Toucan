// Controles táctiles (celular y tableta).
//
// Abajo a la izquierda hay un joystick fijo para caminar: se puede tocar
// en cualquier parte de la mitad izquierda y el movimiento se mide desde
// el centro del joystick (empujarlo hasta el borde es correr). En la
// mitad derecha, arrastrar mueve la cámara. Botones a la derecha:
// saltar, plástico, megáfono (mantener para cargar), dialogar (solo
// aparece cerca de un líder) y pausa.
// Se activa solo en pantallas táctiles (o con ?touch en la dirección).

const Touch = {
  enabled: false,

  // Dirección del joystick: x de lado (+ derecha), y adelante (+).
  move: { x: 0, y: 0 },
  running: false,
  megaphone: false,

  // Recorrido del botón del joystick en píxeles y desde qué empuje se
  // corre. DEAD: empuje mínimo (para que un toque leve no camine).
  RADIUS: 50,
  RUN_AT: 0.92,
  DEAD: 0.12,
  // Sensibilidad de la cámara al arrastrar (radianes por píxel).
  LOOK: 0.006,

  stick: undefined,   // { id }
  look: undefined,    // { id, x, y }

  setup() {
    const params = new URLSearchParams(window.location.search);
    const coarse = window.matchMedia && matchMedia("(pointer: coarse)").matches;
    Touch.enabled = params.has("touch") || (coarse && "ontouchstart" in window) ||
      navigator.maxTouchPoints > 1 && coarse;
    document.body.classList.toggle("is-touch", Touch.enabled);
    if (!Touch.enabled) {
      return;
    }

    // Mitad izquierda: joystick. Todo lo demás: cámara.
    const zone = document.getElementById("stickzone");
    zone.addEventListener("pointerdown", Touch.stickDown);
    zone.addEventListener("pointermove", Touch.stickMove);
    zone.addEventListener("pointerup", Touch.stickUp);
    zone.addEventListener("pointercancel", Touch.stickUp);
    zone.addEventListener("lostpointercapture", Touch.stickUp);

    const pad = document.getElementById("touchpad");
    pad.addEventListener("pointerdown", Touch.lookDown);
    pad.addEventListener("pointermove", Touch.lookMove);
    pad.addEventListener("pointerup", Touch.lookUp);
    pad.addEventListener("pointercancel", Touch.lookUp);

    // Que el navegador no haga zoom ni desplace la página al tocar.
    for (const element of [zone, pad, document.getElementById("touch")]) {
      element.addEventListener("touchstart", (e) => e.preventDefault(),
        { passive: false });
      element.addEventListener("touchmove", (e) => e.preventDefault(),
        { passive: false });
    }

    // Botones: se presionan al tocar (no al soltar) para que respondan
    // rápido.
    const press = (name, action) => {
      const button = document.querySelector(`[data-touch="${name}"]`);
      button.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        event.stopPropagation();
        Touch.unlockSound();
        action(true);
        button.classList.add("is-pressed");
      });
      const release = (event) => {
        event.preventDefault();
        action(false);
        button.classList.remove("is-pressed");
      };
      button.addEventListener("pointerup", release);
      button.addEventListener("pointercancel", release);
      button.addEventListener("pointerleave", release);
    };
    const onPress = (fn) => (down) => {
      if (down) {
        fn();
      }
    };

    press("jump", onPress(() => Touch.key(" ")));
    press("tarp", onPress(() => Touch.key("t")));
    press("talk", onPress(() => Touch.key("e")));
    press("pause", onPress(() => Touch.key("p")));
    press("megaphone", (down) => {
      Touch.megaphone = down;
    });
  },

  // El sonido se habilita con el primer toque; si falla, no importa.
  unlockSound() {
    try {
      Sound.unlock();
    } catch (error) {
      // Sin sonido.
    }
  },

  // Como si se hubiera presionado una tecla (reusa la lógica del juego).
  key(name) {
    if (state.current.name === "playing") {
      state.current.keyPressed(name);
    }
  },

  // Joystick: el empuje se mide desde el centro del joystick.
  stickDown(event) {
    event.preventDefault();
    event.stopPropagation();
    Touch.unlockSound();
    if (Touch.stick !== undefined) {
      return;
    }
    Touch.stick = { id: event.pointerId };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch (error) {
      // Sin captura también funciona mientras el dedo siga en la zona.
    }
    document.getElementById("stick").classList.add("is-active");
    Touch.aim(event.clientX, event.clientY);
  },

  stickMove(event) {
    if (Touch.stick && event.pointerId === Touch.stick.id) {
      event.preventDefault();
      Touch.aim(event.clientX, event.clientY);
    }
  },

  stickUp(event) {
    if (Touch.stick && event.pointerId === Touch.stick.id) {
      Touch.releaseStick();
    }
  },

  releaseStick() {
    Touch.stick = undefined;
    Touch.move.x = 0;
    Touch.move.y = 0;
    Touch.running = false;
    const stick = document.getElementById("stick");
    stick.classList.remove("is-active");
    stick.querySelector(".knob").style.transform = "";
  },

  // Calcula la dirección a partir de dónde está el dedo.
  aim(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      return;
    }
    const stick = document.getElementById("stick");
    const box = stick.getBoundingClientRect();
    let dx = x - (box.left + box.width / 2);
    let dy = y - (box.top + box.height / 2);
    const d = Math.hypot(dx, dy);
    const push = Math.min(1, d / Touch.RADIUS);
    if (d > Touch.RADIUS) {
      dx *= Touch.RADIUS / d;
      dy *= Touch.RADIUS / d;
    }
    const moving = push > Touch.DEAD;
    Touch.move.x = moving ? dx / Touch.RADIUS : 0;
    Touch.move.y = moving ? -dy / Touch.RADIUS : 0;
    Touch.running = push >= Touch.RUN_AT;
    stick.querySelector(".knob").style.transform =
      `translate(${dx}px, ${dy}px)`;
  },

  // Cámara: arrastrar en el resto de la pantalla.
  lookDown(event) {
    event.preventDefault();
    Touch.unlockSound();
    if (Touch.look === undefined) {
      Touch.look = { id: event.pointerId, x: event.clientX, y: event.clientY };
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch (error) {
        // Igual funciona.
      }
    }
  },

  lookMove(event) {
    const look = Touch.look;
    if (look && event.pointerId === look.id) {
      CameraControl.yaw += (event.clientX - look.x) * Touch.LOOK;
      CameraControl.pitch = constrain(
        CameraControl.pitch + (event.clientY - look.y) * Touch.LOOK,
        CameraControl.MIN_PITCH, CameraControl.MAX_PITCH);
      look.x = event.clientX;
      look.y = event.clientY;
    }
  },

  lookUp(event) {
    if (Touch.look && event.pointerId === Touch.look.id) {
      Touch.look = undefined;
    }
  },

  // Se muestran solo durante la partida.
  update(playing) {
    if (!Touch.enabled) {
      return;
    }
    document.getElementById("touch").hidden = !playing;
    document.querySelector('[data-touch="talk"]').hidden =
      !playing || Dialog.nearest() === undefined;
    const tarp = document.querySelector('[data-touch="tarp"]');
    tarp.classList.toggle("is-on", playing && game.tarp.on);
    if (!playing) {
      if (Touch.stick !== undefined) {
        Touch.releaseStick();
      }
      Touch.look = undefined;
      Touch.megaphone = false;
    }
  },

  // En celular: pantalla completa y, si se puede, horizontal. Necesita
  // un toque del usuario (se llama al empezar a marchar).
  fullscreen() {
    if (!Touch.enabled || document.fullscreenElement) {
      return;
    }
    const root = document.documentElement;
    if (root.requestFullscreen) {
      root.requestFullscreen({ navigationUI: "hide" }).then(() => {
        if (screen.orientation && screen.orientation.lock) {
          screen.orientation.lock("landscape").catch(() => {});
        }
      }).catch(() => {});
    }
  }
};
