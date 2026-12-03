// Vehículos: la tanqueta, que va y viene por el lado libre de la calle.

class Tanqueta {
  static RADIUS = 48;

  // config: { at, lateral, range, speed }. 'at' es la fracción de la
  // ruta donde patrulla y 'range' cuánto se aleja de ese punto.
  constructor(config) {
    this.config = config;
    const route = game.world.route;
    this.center = route.straighten(config.at) * route.length;

    // Posición actual en la ruta y lado que ocupa (1 derecha,
    // -1 izquierda).
    this.s = this.center;
    this.side = config.lateral > 0 ? 1 : -1;

    this.time = 0;
    this.sprayTimer = 0;
    this.spray = [];
    this.place();
  }

  update(dt) {
    this.time += dt;
    this.sprayTimer -= dt;
    this.place();

    const nearPlayer = Physics.groundDist(this.pos, game.player.pos) < 420;
    if (nearPlayer && this.sprayTimer <= 0) {
      this.sprayAtPlayer();
      this.sprayTimer = 0.1;
    }

    for (const drop of this.spray) {
      drop.update(dt);
    }
    this.spray = this.spray.filter((drop) => !drop.done());
  }

  // Se mueve sobre la ruta, así que sigue las curvas de la calle.
  place() {
    const { range, lateral, speed } = this.config;
    this.s = this.center + sin(this.time * speed / range) * range;
    const p = game.world.route.at(this.s, lateral);

    this.pos = createVector(p.x, 0, p.z);

    // Siempre mira hacia donde viene la marcha.
    this.angle = p.angle + PI;
  }

  sprayAtPlayer() {
    const from = createVector(this.pos.x, -70, this.pos.z);
    const to = game.player.pos.copy();
    to.y = -30;
    const direction = p5.Vector.sub(to, from).normalize();
    direction.mult(300);

    for (let i = 0; i < 2; i++) {
      const velocity = direction.copy();
      velocity.x += random(-35, 35);
      velocity.z += random(-35, 35);
      this.spray.push(new WaterParticle(from, velocity));
    }
  }

  // El frente es -z.
  draw() {
    if (!game.canSee(this.pos, 100)) {
      return;
    }

    Shaders.shadow(this.pos.x, this.pos.z, Tanqueta.RADIUS * 1.1, 1.3);

    push();
    translate(this.pos.x, 0, this.pos.z);
    rotateY(-this.angle);

    // Carrocería.
    push();
    translate(0, -40, 0);
    Shaders.material([55, 65, 70]);
    box(60, 50, 90);
    pop();

    // Torreta y cañón de agua.
    push();
    translate(0, -75, -10);
    Shaders.material([45, 52, 56]);
    box(30, 20, 40);
    translate(0, 0, -35);
    box(6, 6, 35);
    pop();

    // Ruedas.
    for (const x of [-30, 30]) {
      for (const z of [-28, 28]) {
        push();
        translate(x, -15, z);
        rotateZ(HALF_PI);
        Shaders.material([25, 25, 25]);
        cylinder(15, 10, 14, 1);
        pop();
      }
    }

    pop();

    for (const drop of this.spray) {
      drop.draw();
    }
  }
}

class WaterParticle {
  constructor(pos, velocity) {
    this.pos = pos.copy();
    this.vel = velocity;
    this.life = 1;
  }

  update(dt) {
    Physics.integrate(this, dt);
    this.life -= dt;
  }

  draw() {
    push();
    translate(this.pos.x, this.pos.y, this.pos.z);
    Shaders.material([95, 175, 225], { alpha: 180, unlit: true });
    sphere(5, 6, 4);
    pop();
  }

  done() {
    return this.life <= 0 || this.pos.y >= 0;
  }
}

function createVehicles(configs) {
  return configs.map((config) => new Tanqueta(config));
}
