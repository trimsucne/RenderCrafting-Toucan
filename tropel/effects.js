// Efectos: proyectiles y sistemas de partículas.
//
// Game guarda los proyectiles en game.projectiles, las nubes de gas en
// game.clouds y los estallidos en game.blasts, y elimina los que
// respondan true en done().

// Proyectil en tiro parabólico. Al tocar el suelo llama onLand(pos).
// style: cómo se ve y cómo avisa dónde cae (ver Projectile.STYLES).
class Projectile {
  static STYLES = {
    gas: { size: 4, color: [70, 70, 75], warn: 80, warnColor: [220, 70, 50] },
    papabomba: { size: 3.5, color: [40, 45, 40], warn: 60, warnColor: [255, 150, 40] },
    stone: { size: 3, color: [120, 115, 105], warn: 0 }
  };

  constructor(from, to, time, onLand, style = "gas") {
    this.pos = from.copy();
    this.target = to.copy();
    this.vel = Physics.launchVelocity(from, to, time);
    this.onLand = onLand;
    this.style = Projectile.STYLES[style];
    this.landed = false;
    this.bounces = 0;
  }

  update(dt) {
    const previous = this.pos.copy();
    Physics.integrate(this, dt);

    const normal = game.world.projectileNormal(this.pos);
    if (normal !== undefined) {
      if (this.bounces === 0) {
        const dot = this.vel.x * normal.x + this.vel.z * normal.z;
        this.vel.x -= 1.5 * dot * normal.x;
        this.vel.z -= 1.5 * dot * normal.z;
        this.vel.y *= 0.55;
        this.pos.x = previous.x;
        this.pos.z = previous.z;
        this.bounces++;
      } else {
        this.land();
      }
    }

    if (this.pos.y >= 0) {
      this.pos.y = 0;
      this.land();
    }
  }

  land() {
    if (this.landed) {
      return;
    }
    this.pos.y = 0;
    this.landed = true;
    this.onLand(this.pos.copy());
  }

  draw() {
    if (!game.canSee(this.pos, 20)) {
      return;
    }
    const { size, color, warn, warnColor } = this.style;

    push();
    translate(this.pos.x, this.pos.y, this.pos.z);
    Shaders.material(color);
    sphere(size, 8, 6);
    pop();

    // Aviso de dónde va a caer.
    if (warn > 0) {
      push();
      translate(this.target.x, -1.5, this.target.z);
      Shaders.material(warnColor, { unlit: true, alpha: 200 });
      cylinder(warn, 1, 20, 1);
      pop();
    }
  }

  done() {
    return this.landed;
  }
}

// Busca dónde lanzar: cerca de 'place' (en la ruta), pero nunca cerca
// de un líder (zona segura para dialogar). Devuelve un vector en el
// piso, ya dentro de la calle.
function safeTarget(s, lateral) {
  const place = game.world.route.at(s, lateral);
  const to = createVector(place.x, 0, place.z);

  for (const leader of game.crowd.leaders()) {
    const d = Physics.groundDist(to, leader.pos);
    if (d < Clash.SAFE_RADIUS) {
      const away = d > 0 ? Clash.SAFE_RADIUS / d : 1;
      to.x = leader.pos.x + (to.x - leader.pos.x) * away;
      to.z = leader.pos.z + (to.z - leader.pos.z) * away;
    }
  }

  game.world.resolve(to, 0);
  return to;
}

// Una partícula de humo: sube, crece y se desvanece.
class SmokeParticle {
  constructor(origin) {
    this.pos = origin.copy();
    this.vel = createVector(random(-25, 25), random(-22, -6), random(-25, 25));
    this.maxLife = random(1.5, 3);
    this.life = this.maxLife;
  }

  update(dt) {
    const wind = game.weather.wind;
    this.vel.x += (wind.x + random(-8, 8)) * dt;
    this.vel.z += (wind.z + random(-8, 8)) * dt;
    this.pos.add(p5.Vector.mult(this.vel, dt));
    this.life -= dt;
  }

  draw() {
    const age = 1 - this.life / this.maxLife;
    push();
    translate(this.pos.x, this.pos.y, this.pos.z);
    Shaders.material([225, 225, 215], { alpha: 90 * (1 - age) });
    sphere(8 + 22 * age, 8, 6);
    pop();
  }

  done() {
    return this.life <= 0;
  }
}

// Nube de gas: emite humo un tiempo y afecta a quien esté dentro de
// RADIUS (la regla está en manager.js).
class GasCloud {
  static RADIUS = 80;
  static DURATION = 7;
  static RATE = 12;              // Partículas por segundo.

  // Con lluvia fuerte se acaba (1 + RAIN_FACTOR) veces más rápido.
  static RAIN_FACTOR = 2;

  constructor(pos) {
    this.pos = pos;
    this.time = GasCloud.DURATION;
    this.pending = 0;
    this.particles = [];
  }

  update(dt) {
    this.time -= dt * (1 + GasCloud.RAIN_FACTOR * game.weather.rain);
    this.pos.x += game.weather.wind.x * dt * 0.08;
    this.pos.z += game.weather.wind.z * dt * 0.08;

    if (this.active()) {
      this.pending += GasCloud.RATE * dt;
      while (this.pending >= 1) {
        this.particles.push(new SmokeParticle(this.pos));
        this.pending -= 1;
      }
    }

    for (const particle of this.particles) {
      particle.update(dt);
    }
    this.particles = this.particles.filter((p) => !p.done());
  }

  active() {
    return this.time > 0;
  }

  contains(pos) {
    return this.active() &&
      Physics.groundDist(this.pos, pos) < GasCloud.RADIUS;
  }

  done() {
    return !this.active() && this.particles.length === 0;
  }
}

// Estallido de una papabomba (aturdidora): un destello que crece y
// chispas. El daño se aplica una sola vez, al estallar (manager.js).
class Blast {
  static RADIUS = 70;
  static DURATION = 0.45;

  constructor(pos) {
    this.pos = pos;
    this.time = 0;
    this.sparks = [];
    for (let i = 0; i < 14; i++) {
      const angle = random(TWO_PI);
      const speed = random(80, 220);
      this.sparks.push({
        pos: createVector(pos.x, -4, pos.z),
        vel: createVector(cos(angle) * speed, random(-260, -90), sin(angle) * speed)
      });
    }
    applyBlast(pos);
    Sound.bang(pos);
  }

  update(dt) {
    this.time += dt;
    for (const spark of this.sparks) {
      Physics.integrate(spark, dt);
    }
  }

  draw() {
    if (!game.canSee(this.pos, 100)) {
      return;
    }
    const t = this.time / Blast.DURATION;

    push();
    translate(this.pos.x, -10, this.pos.z);
    Shaders.material([255, 245, 210], { unlit: true, alpha: 230 * (1 - t) });
    sphere(10 + 60 * t, 12, 8);
    pop();

    Shaders.material([255, 200, 90], { unlit: true });
    for (const spark of this.sparks) {
      if (spark.pos.y < 0) {
        push();
        translate(spark.pos.x, spark.pos.y, spark.pos.z);
        box(2.5);
        pop();
      }
    }
  }

  done() {
    return this.time >= Blast.DURATION;
  }
}

// Las partículas son transparentes: se dibujan al final y de la más
// lejana a la más cercana para que se mezclen bien.
function drawClouds(clouds, eye) {
  const particles = clouds.flatMap((cloud) => cloud.particles);
  particles.sort((a, b) =>
    p5.Vector.dist(b.pos, eye) - p5.Vector.dist(a.pos, eye));

  for (const particle of particles) {
    particle.draw();
  }
}
