// Entrada: la cámara se controla con el mouse.
//
// Clic en el juego: el navegador "atrapa" el mouse (pointer lock) y
// moverlo gira la cámara. ESC lo suelta (y pausa). Si el navegador no
// deja atraparlo, también se puede arrastrar. La rueda acerca o aleja.

class CameraControl {
  static SENSITIVITY = 0.0026;   // Radianes por píxel.

  // pitch: qué tan alta está la cámara (0 es a la altura de la cabeza).
  static MIN_PITCH = -0.05;
  static MAX_PITCH = 0.95;
  static MIN_DIST = 90;
  static MAX_DIST = 380;

  static yaw = 0;
  static pitch = 0.3;
  static distance = 175;
  // Corre la mira de lado (la vista previa de Personalizar deja al
  // líder a la derecha del panel).
  static shift = 0;
  static dragging = false;
  static canvas = undefined;

  static setup(canvas) {
    const el = canvas.elt;
    CameraControl.canvas = el;

    el.addEventListener("mousedown", () => {
      CameraControl.dragging = true;
      if (state.current.name === "playing") {
        CameraControl.lock();
      }
    });
    window.addEventListener("mouseup", () => {
      CameraControl.dragging = false;
    });

    document.addEventListener("mousemove", (event) => {
      if (CameraControl.locked() || CameraControl.dragging) {
        CameraControl.rotate(event.movementX, event.movementY);
      }
    });

    el.addEventListener("wheel", (event) => {
      event.preventDefault();
      CameraControl.distance = constrain(
        CameraControl.distance + event.deltaY * 0.2,
        CameraControl.MIN_DIST, CameraControl.MAX_DIST);
    }, { passive: false });

    // Si se suelta el mouse con ESC durante la partida, se pausa.
    document.addEventListener("pointerlockchange", () => {
      if (!CameraControl.locked() && state.current.name === "playing") {
        state.change("PAUSE");
      }
    });
  }

  static locked() {
    return CameraControl.canvas !== undefined &&
      document.pointerLockElement === CameraControl.canvas;
  }

  // Pide al navegador atrapar el mouse. Solo funciona después de un
  // clic o una tecla; si falla, se puede arrastrar.
  static lock() {
    const el = CameraControl.canvas;
    if (el === undefined || CameraControl.locked() || !el.requestPointerLock) {
      return;
    }
    try {
      // En algunos navegadores devuelve una promesa que puede fallar.
      const request = el.requestPointerLock();
      if (request && request.catch) {
        request.catch(() => {});
      }
    } catch (error) {
      // Se usa el arrastre.
    }
  }

  static release() {
    if (CameraControl.locked()) {
      document.exitPointerLock();
    }
  }

  static rotate(dx, dy) {
    CameraControl.yaw += dx * CameraControl.SENSITIVITY;
    CameraControl.pitch = constrain(
      CameraControl.pitch + dy * CameraControl.SENSITIVITY,
      CameraControl.MIN_PITCH, CameraControl.MAX_PITCH);
  }

  // Al empezar un nivel, la cámara mira hacia donde va la ruta.
  static reset(angle) {
    CameraControl.yaw = angle;
    CameraControl.pitch = 0.3;
    CameraControl.distance = 175;
    CameraControl.shift = 0;
  }

  // Direcciones horizontales de la cámara: adelante y derecha.
  static forward() {
    return { x: Math.sin(CameraControl.yaw), z: -Math.cos(CameraControl.yaw) };
  }

  static right() {
    return { x: Math.cos(CameraControl.yaw), z: Math.sin(CameraControl.yaw) };
  }
}
