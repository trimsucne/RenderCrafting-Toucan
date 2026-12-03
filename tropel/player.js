// Jugador: quien guía la marcha, y su cámara.
//
// W/S o flechas arriba/abajo: avanzar o retroceder respecto a la
// cámara. A/D o izquierda/derecha: moverse de lado. El mouse mueve la
// cámara (ver input.js). SHIFT: correr (gasta emoción, ver manager.js).

class Player extends Person {
  static MAX_EMOTION = 100;
  static WALK_SPEED = 115;
  static RUN_SPEED = 175;
  static TURN_RATE = 12;         // Qué tan rápido gira hacia donde camina.
  static JUMP_SPEED = 285;
  static JUMP_COST = 2;
  static STUN_SPEED = 0.45;

  // Altura de la mira de la cámara (cerca de los hombros).
  static EYE_HEIGHT = 46;

  // Códigos de las teclas.
  static KEY_W = 87;
  static KEY_A = 65;
  static KEY_S = 83;
  static KEY_D = 68;

  // s: en qué punto de la ruta empieza.
  constructor(s) {
    const start = game.world.route.at(s);

    super(start.x, start.z, Player.WALK_SPEED, {
      body: [200, 50, 60],
      legs: [50, 55, 75],
      head: [200, 150, 115]
    });
    this.angle = start.angle;
    this.emotion = Player.MAX_EMOTION;
    this.running = false;
    this.hasMask = true;
    this.jumpVelocity = 0;
    this.stun = 0;
    this.updatePlace();
  }

  update(dt) {
    if (this.hop > 0 || this.jumpVelocity > 0) {
      this.jumpVelocity -= Physics.GRAVITY * dt;
      this.hop = max(0, this.hop + this.jumpVelocity * dt);
      if (this.hop === 0) {
        this.jumpVelocity = 0;
      }
    }

    this.stun = max(0, this.stun - dt);

    let dx;
    let dz;
    if (Bot.active) {
      ({ x: dx, z: dz } = Bot.steer(this));
    } else {
      let ahead = this.pressed(Player.KEY_W, UP_ARROW) -
        this.pressed(Player.KEY_S, DOWN_ARROW);
      let side = this.pressed(Player.KEY_D, RIGHT_ARROW) -
        this.pressed(Player.KEY_A, LEFT_ARROW);
      // Joystick táctil (con una zona muerta en el centro).
      if (Touch.enabled && Math.hypot(Touch.move.x, Touch.move.y) > 0.18) {
        ahead = Touch.move.y;
        side = Touch.move.x;
      }

      // La dirección depende de hacia dónde mira la cámara.
      const f = CameraControl.forward();
      const r = CameraControl.right();
      dx = f.x * ahead + r.x * side;
      dz = f.z * ahead + r.z * side;
    }
    const length = Math.hypot(dx, dz);

    this.moving = length > 0;
    this.running = this.moving && (keyIsDown(SHIFT) || Touch.running);
    this.speed = this.running ? Player.RUN_SPEED : Player.WALK_SPEED;
    // Aturdido por una papabomba: camina mucho más lento.
    if (this.stun > 0) {
      this.speed *= Player.STUN_SPEED;
    }

    if (this.moving) {
      const step = this.speed * dt / length;
      this.advance(dx * step, dz * step);
      this.turnTowards(atan2(dx, -dz), dt);
    }
  }

  // Gira poco a poco, por el lado más corto.
  turnTowards(target, dt) {
    const diff = ((target - this.angle) % TWO_PI + 3 * PI) % TWO_PI - PI;
    this.angle += diff * min(1, Player.TURN_RATE * dt);
  }

  // Actualiza en qué parte de la ruta está. Se guarda porque la usa
  // toda la marcha, y así se calcula una sola vez por frame.
  updatePlace() {
    this.place = game.world.route.nearest(this.pos);
  }

  // 1 si alguna de las dos teclas está oprimida, 0 si no.
  pressed(code, arrow) {
    return keyIsDown(code) || keyIsDown(arrow) ? 1 : 0;
  }

  jump() {
    if (this.hop > 0 || this.jumpVelocity > 0 ||
        this.emotion < Player.JUMP_COST) {
      return false;
    }
    this.jumpVelocity = Player.JUMP_SPEED;
    this.emotion -= Player.JUMP_COST;
    return true;
  }

  // Cámara en tercera persona, baja y cerca: se siente estar dentro de
  // la marcha. La controla el mouse (CameraControl).
  getCamera() {
    const { pitch, distance } = CameraControl;
    const f = CameraControl.forward();

    const r = CameraControl.right();
    const shift = CameraControl.shift;
    const target = createVector(
      this.pos.x + f.x * 30 - r.x * shift,
      -Player.EYE_HEIGHT - this.hop * 0.5,
      this.pos.z + f.z * 30 - r.z * shift);
    const back = Math.cos(pitch) * distance;

    this.cameraEye = createVector(
      target.x - f.x * back,
      target.y - Math.sin(pitch) * distance,
      target.z - f.z * back);

    this.avoidBuildings();
    this.cameraEye.y = min(this.cameraEye.y, -10);

    return { eye: this.cameraEye.copy(), target: target };
  }

  // Si la cámara queda dentro de un edificio, la saca por la cara más
  // cercana.
  avoidBuildings() {
    for (const building of game.world.buildings) {
      const dx = this.cameraEye.x - building.x;
      const dz = this.cameraEye.z - building.z;
      const cos = Math.cos(building.angle);
      const sin = Math.sin(building.angle);
      const x = cos * dx + sin * dz;
      const z = -sin * dx + cos * dz;
      const halfW = building.w / 2 + 16;
      const halfD = building.d / 2 + 16;

      if (Math.abs(x) >= halfW || Math.abs(z) >= halfD) {
        continue;
      }

      if (halfW - Math.abs(x) < halfD - Math.abs(z)) {
        const side = x < 0 ? -1 : 1;
        this.cameraEye.x += cos * (side * halfW - x);
        this.cameraEye.z += sin * (side * halfW - x);
      } else {
        const side = z < 0 ? -1 : 1;
        this.cameraEye.x += -sin * (side * halfD - z);
        this.cameraEye.z += cos * (side * halfD - z);
      }
    }
  }

  // Aplica la personalización o el personaje elegido (customize.js).
  applyLook(look) {
    this.colors = { body: look.shirt, legs: look.pants, head: look.skin };
    this.hair = look.hair;
    this.accessory = look.accessory;
    this.name = look.name;
    this.features = look.features || {};
    this.flag = Custom.flag(look.flag);
  }

  drawExtras() {
    if (game.player !== this) {
      return;
    }
    const part = (x, y, z, w, h, d, rgb) => {
      push();
      translate(x, y, z);
      Shaders.material(rgb);
      box(w, h, d);
      pop();
    };
    const f = this.features;

    if (this.accessory === "panoleta") {
      // Pañoleta sobre la nariz y la boca.
      part(0, -39, -4.6, 9, 4.5, 2, [45, 45, 50]);
    } else if (this.accessory === "gorra") {
      push();
      translate(0, -46.5, 0.5);
      Shaders.material(this.colors.body.map((c) => c * 0.7));
      ellipsoid(5.8, 3, 5.8, 10, 6);
      translate(0, 2, -6);
      box(9, 1, 5);
      pop();
    } else if (this.accessory === "bandera") {
      // Bandera en un palo, a la espalda.
      push();
      translate(7, -55, 5);
      Shaders.material([95, 70, 50]);
      box(2, 50, 2);
      const stripes = this.flag.stripes;
      const total = stripes.reduce((sum, [, weight]) => sum + weight, 0);
      let y = -24;
      for (const [rgb, weight] of stripes) {
        const h = 16 * weight / total;
        push();
        translate(13, y + h / 2, 0);
        Shaders.material(rgb);
        box(24, h, 1.2);
        pop();
        y += h;
      }
      pop();
    } else if (this.accessory === "pancarta") {
      // Cartel sostenido sobre la cabeza.
      push();
      translate(0, -66, -3);
      Shaders.material([95, 70, 50]);
      for (const x of [-9, 9]) {
        push();
        translate(x, 8, 0);
        box(1.5, 22, 1.5);
        pop();
      }
      Shaders.material([243, 234, 216]);
      box(30, 13, 1.5);
      translate(0, -2, -1);
      Shaders.material([214, 52, 44]);
      box(22, 3, 0.5);
      translate(0, 4.5, 0);
      Shaders.material([20, 17, 15]);
      box(16, 2, 0.5);
      pop();
    }

    // Rasgos de los personajes homenaje (ver Custom.CHARACTERS).
    if (f.beard) {
      push();
      translate(0, -37.8, -3.2);
      Shaders.material(f.beard);
      ellipsoid(4.4, 2.8, 2.8, 8, 6);
      pop();
    }
    if (f.mustache) {
      part(0, -39.6, -5.2, 4.6, 1.2, 1.2, f.beard || [40, 32, 28]);
    }
    if (f.glasses) {
      Shaders.material([25, 25, 28]);
      for (const x of [-1.9, 1.9]) {
        push();
        translate(x, -42, -5.5);
        torus(1.5, 0.35, 10, 4);
        pop();
      }
      part(0, -42, -5.5, 1.2, 0.4, 0.4, [25, 25, 28]);
    }
    if (f.bun) {
      push();
      translate(0, -46, 4);
      Shaders.material(this.hair);
      sphere(2.6, 8, 6);
      pop();
    }
    if (f.collar) {
      part(0, -35.6, -4.2, 5, 2, 1, [240, 240, 235]);
    }
    if (f.tie) {
      part(0, -30, -4.8, 1.6, 9, 0.6, f.tie);
    }
    if (f.flower) {
      push();
      translate(3, -31, -4.8);
      Shaders.material(f.flower);
      sphere(1.6, 6, 5);
      translate(1.2, 1.4, 0);
      Shaders.material([60, 130, 60]);
      box(1.5, 0.6, 0.6);
      pop();
    }
    if (f.emblem) {
      part(0, -29, -4.8, 5, 5, 0.6, [200, 40, 50]);
    }
    if (f.cape) {
      // Capa de Supercívico, que ondea al caminar.
      push();
      translate(0, -35, 4);
      rotateX(0.12 + (this.moving ? 0.25 + sin(this.walk) * 0.08 : 0));
      translate(0, 14, 0);
      Shaders.material(f.cape);
      box(15, 28, 0.8);
      pop();
    }
    if (f.skirt) {
      // Falda larga (por encima de las piernas).
      push();
      translate(0, -11, 0);
      Shaders.material(f.skirt);
      cylinder(7.8, 17, 12, 1);
      pop();
    }
    if (f.book) {
      part(9.5, -18, -3, 2, 8, 6, [120, 40, 40]);
    }

    // Sombrilla automática durante la lluvia (si no hay plástico).
    if (game.weather.rain > 0.1 && !game.tarp.covering()) {
      push();
      translate(0, -52, 4);
      Shaders.material([55, 100, 145]);
      cylinder(18, 3, 12, 1);
      translate(0, 17, 0);
      Shaders.material([75, 75, 80]);
      cylinder(2, 34, 8, 1);
      pop();
    }
  }
}

function createPlayer(config) {
  const player = new Player(config.s);
  player.applyLook(Custom.look());
  return player;
}
