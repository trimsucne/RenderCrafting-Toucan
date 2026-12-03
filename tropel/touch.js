// Controles táctiles (celular y tableta).
//
// Mitad izquierda de la pantalla: joystick para caminar (empujarlo
// hasta el borde es correr). Mitad derecha: arrastrar mueve la cámara.
// Botones a la derecha: saltar, plástico, megáfono (mantener para
// cargar), dialogar (solo aparece cerca de un líder) y pausa.
// Se activa solo en pantallas táctiles (o con ?touch en la dirección).

const Touch = {
  enabled: false,

  // Dirección del joystick: x de lado (+ derecha), y adelante (+).
  move: { x: 0, y: 0 },
  running: false,
  megaphone: false,

  // Radio del joystick en píxeles y desde qué empuje se corre.
  RADIUS: 56,
  RUN_AT: 0.92,
  // Sensibilidad de la cámara al arrastrar (radianes por píxel).
  LOOK: 0.006,

  stick: undefined,   // { id, x0, y0 }
  look: undefined,    // { id, x, y }

  setup() {
    const params = new URLSearchParams(window.location.search);
    const coarse = window.matchMedia && matchMedia("(pointer: coarse)").matches;
    Touch.enabled = params.has("touch") || (coarse && "ontouchstart" in window);
    document.body.classList.toggle("is-touch", Touch.enabled);
    if (!Touch.enabled) {
      return;
    }

    const pad = document.getElementById("touchpad");
    pad.addEventListener("pointerdown", Touch.down);
    pad.addEventListener("pointermove", Touch.moveEvent);
    pad.addEventListener("pointerup", Touch.up);
    pad.addEventListener("pointercancel", Touch.up);

    // Botones: se presionan al tocar (no al soltar) para que respondan
    // rápido.
    const press = (name, action) => {
      const button = document.querySelector(`[data-touch="${name}"]`);
      button.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        event.stopPropagation();
        Sound.unlock();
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

  // Como si se hubiera presionado una tecla (reusa la lógica del juego).
  key(name) {
    if (state.current.name === "playing") {
      state.current.keyPressed(name);
    }
  },

  // Qué lado de la pantalla: izquierda joystick, derecha cámara.
  down(event) {
    event.preventDefault();
    Sound.unlock();
    if (event.clientX < window.innerWidth * 0.45 && Touch.stick === undefined) {
      Touch.stick = { id: event.pointerId, x0: event.clientX, y0: event.clientY };
      Touch.showStick(event.clientX, event.clientY, 0, 0);
    } else if (Touch.look === undefined) {
      Touch.look = { id: event.pointerId, x: event.clientX, y: event.clientY };
    }
    event.currentTarget.setPointerCapture(event.pointerId);
  },

  moveEvent(event) {
    const { stick, look } = Touch;
    if (stick && event.pointerId === stick.id) {
      let dx = event.clientX - stick.x0;
      let dy = event.clientY - stick.y0;
      const d = Math.hypot(dx, dy);
      if (d > Touch.RADIUS) {
        dx *= Touch.RADIUS / d;
        dy *= Touch.RADIUS / d;
      }
      Touch.move.x = dx / Touch.RADIUS;
      Touch.move.y = -dy / Touch.RADIUS;
      Touch.running = d / Touch.RADIUS >= Touch.RUN_AT;
      Touch.showStick(stick.x0, stick.y0, dx, dy);
    } else if (look && event.pointerId === look.id) {
      CameraControl.yaw += (event.clientX - look.x) * Touch.LOOK;
      CameraControl.pitch = constrain(
        CameraControl.pitch + (event.clientY - look.y) * Touch.LOOK,
        CameraControl.MIN_PITCH, CameraControl.MAX_PITCH);
      look.x = event.clientX;
      look.y = event.clientY;
    }
  },

  up(event) {
    if (Touch.stick && event.pointerId === Touch.stick.id) {
      Touch.stick = undefined;
      Touch.move.x = 0;
      Touch.move.y = 0;
      Touch.running = false;
      document.getElementById("stick").hidden = true;
    } else if (Touch.look && event.pointerId === Touch.look.id) {
      Touch.look = undefined;
    }
  },

  showStick(x, y, dx, dy) {
    const stick = document.getElementById("stick");
    stick.hidden = false;
    stick.style.left = `${x}px`;
    stick.style.top = `${y}px`;
    stick.querySelector(".knob").style.transform =
      `translate(${dx}px, ${dy}px)`;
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
      Touch.stick = undefined;
      Touch.look = undefined;
      Touch.move.x = 0;
      Touch.move.y = 0;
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
