// Gente: la marcha, los enfrentamientos, la gente en los andenes y
// quienes ya llegaron.
//
// En cada enfrentamiento (Clash), los encapuchados y el ESMAD ocupan
// casi toda la calle y la marcha debe pasar por el lado libre. Son
// personajes ficticios, sin nombres ni caras reales.

// Person (sus métodos se pueden sobreescribir o extender
// en las clases hijas).
class Person {
  static RADIUS = 12;
  static SHOES = [38, 32, 30];

  // colors: { body, legs, head }
  constructor(x, z, speed, colors) {
    this.pos = createVector(x, 0, z);
    this.speed = speed;
    this.colors = colors;

    // Hacia dónde mira: 0 es hacia -z, PI / 2 es hacia +x.
    this.angle = 0;

    // Ciclo de la caminata, en radianes.
    this.walk = random(TWO_PI);
    this.moving = false;

    // Altura sobre el piso (para saltar).
    this.hop = 0;

    // Mayor que 0: levanta los brazos (celebra, canta o aplaude).
    this.cheer = 0;

    // Color del pelo (undefined: casco o capucha).
    this.hair = random(HAIR);
  }

  // Cada clase hija decide cómo se mueve.
  update(dt) {
  }

  // Camina hacia un punto y se detiene a 'stopAt' de distancia.
  moveTo(x, z, dt, stopAt = 4) {
    const dx = x - this.pos.x;
    const dz = z - this.pos.z;
    const d = Math.hypot(dx, dz);

    this.moving = d > stopAt;
    if (!this.moving) {
      return;
    }

    const step = min(this.speed * dt, d - stopAt);
    this.angle = atan2(dx, -dz);
    this.advance(dx / d * step, dz / d * step);
  }

  // Se desplaza. Los choques se resuelven después, en manager.js.
  advance(dx, dz) {
    this.pos.x += dx;
    this.pos.z += dz;
    this.walk += Math.hypot(dx, dz) * 0.12;
  }

  // Transformaciones jerárquicas: las partes del cuerpo se ubican
  // respecto a la persona, y cada extremidad gira desde su unión.
  draw() {
    if (!game.canSee(this.pos, 60)) {
      return;
    }
    // Quien queda pegado a la cámara taparía la vista.
    if (this !== game.player && !game.view.all &&
        Physics.groundDist(this.pos, game.view.eye) < 70) {
      return;
    }

    Shaders.shadow(this.pos.x, this.pos.z,
      Person.RADIUS * (1 - min(this.hop, 60) / 120));

    const swing = this.moving ? sin(this.walk) * 0.6 : 0;
    const { body, legs, head } = this.colors;
    const leg = PersonModels.limb(legs, Person.SHOES, 18, 2.6, "shoe");
    const arm = PersonModels.limb(body, head, 14, 2.1, "hand");

    push();
    translate(this.pos.x, -this.hop, this.pos.z);
    rotateY(-this.angle);

    // Los modelos traen su propio color (ver PersonModels).
    Shaders.material([255, 255, 255]);

    // Piernas y brazos. Al celebrar, los brazos van arriba.
    this.drawLimb(-3.6, -18, leg, swing);
    this.drawLimb(3.6, -18, leg, -swing);
    if (this.cheer > 0) {
      const wave = sin(frameCount * 0.3 + this.walk) * 0.35;
      this.drawLimb(-9.2, -34, arm, PI - 0.3 + wave);
      this.drawLimb(9.2, -34, arm, PI - 0.3 - wave);
    } else {
      this.drawLimb(-9.2, -34, arm, -swing);
      this.drawLimb(9.2, -34, arm, swing);
    }

    // Torso, cuello, cabeza, pelo y ojos.
    model(PersonModels.body(body, head, this.hair));

    this.drawExtras();
    pop();
  }

  // (x, y) es la unión: la cadera o el hombro. La extremidad cuelga
  // hacia abajo (+y) desde ahí y gira sobre el eje x.
  drawLimb(x, y, geometry, angle) {
    push();
    translate(x, y, 0);
    rotateX(angle);
    model(geometry);
    pop();
  }

  // Accesorios de cada clase, ubicados respecto a la persona
  // (el frente es -z).
  drawExtras() {
  }
}

// Modelos de las personas, armados con buildGeometry() una sola vez por
// combinación de colores y reutilizados: cada persona se dibuja con
// pocos model() y con formas suaves (elipsoides y cilindros).
const PersonModels = {
  cache: new Map(),

  get(key, build) {
    if (!PersonModels.cache.has(key)) {
      PersonModels.cache.set(key, buildGeometry(build));
    }
    return PersonModels.cache.get(key);
  },

  key(...parts) {
    return parts.map((p) => Array.isArray(p) ? p.join(",") : String(p)).join("|");
  },

  // Brazo o pierna, colgando desde la unión (y = 0) hacia +y, con mano o
  // zapato al final.
  limb(color, end, length, radius, kind) {
    const key = PersonModels.key("limb", color, end, length, kind);
    return PersonModels.get(key, () => {
      push();
      translate(0, length / 2, 0);
      fill(...color);
      cylinder(radius, length, 8, 1);
      pop();
      push();
      if (kind === "shoe") {
        translate(0, length - 1.4, -1.6);
        fill(...end);
        box(radius * 2 + 0.8, 3, radius * 2 + 3.4);
      } else {
        translate(0, length + 1.4, 0);
        fill(...end);
        sphere(radius + 0.3, 7, 5);
      }
      pop();
    });
  },

  // Torso, cuello, cabeza, pelo y ojos (el frente es -z).
  body(body, skin, hair) {
    const key = PersonModels.key("body", body, skin, hair || "none");
    return PersonModels.get(key, () => {
      push();
      translate(0, -27, 0);
      fill(...body);
      ellipsoid(7.4, 9.6, 4.7, 12, 8);
      pop();
      push();
      translate(0, -36.8, 0);
      fill(...skin);
      cylinder(2.3, 3.4, 8, 1);
      translate(0, -4.8, 0);
      ellipsoid(5.1, 5.9, 5.3, 12, 10);
      pop();
      if (hair) {
        push();
        translate(0, -43.6, 1);
        fill(...hair);
        ellipsoid(5.5, 4.6, 5.5, 12, 8);
        pop();
      }
      for (const x of [-1.9, 1.9]) {
        push();
        translate(x, -42, -5);
        fill(28, 26, 30);
        sphere(0.8, 6, 4);
        pop();
      }
    });
  }
};

const HAIR = [[30, 25, 22], [55, 40, 30], [20, 20, 22], [90, 65, 45],
  [40, 32, 28]];

// Colores de piel y ropa variados (para quien no lleva uniforme).
const SKIN = [[115, 75, 55], [165, 115, 85], [210, 165, 130], [90, 60, 45]];
const LEGS = [[50, 60, 90], [70, 70, 75], [90, 75, 60], [40, 40, 45]];


// La marcha

// Color de la ropa de cada marcha, en el orden de los niveles.
const MARCH_COLORS = [
  [235, 185, 55],     // Distrital
  [40, 150, 90],      // de Antioquia
  [232, 228, 218],    // Nacional
  [80, 130, 205],     // Pedagógica
  [205, 45, 55]       // del Valle
];

// Persona de la marcha: sigue al jugador y mantiene su puesto. Con el
// plástico puesto, su puesto lo decide el bloque (ver tarp.js).
// Si pasa mucho tiempo en el gas, se va (ver manager.js).
class Marcher extends Person {
  static MAX_PATIENCE = 100;
  static SPEED = 200;

  // Segundos que se ve corriendo antes de desaparecer.
  static LEAVE_TIME = 2;

  // Cuánto adelanta la vista para seguir las curvas de la calle.
  static LOOK_AHEAD = 100;

  // back y side: su puesto, detrás y al lado del jugador.
  constructor(x, z, back, side, rgb) {
    super(x, z, Marcher.SPEED, {
      body: rgb,
      legs: random(LEGS),
      head: random(SKIN)
    });
    this.back = back;
    this.side = side;
    this.patience = Marcher.MAX_PATIENCE;
    this.leaving = false;
    this.leaveTime = Marcher.LEAVE_TIME;
    this.hasBanner = random() < 0.1;
  }

  // Vuelve a la marcha (lo llama el cántico del megáfono).
  comeBack() {
    this.leaving = false;
    this.leaveTime = Marcher.LEAVE_TIME;
    this.patience = max(this.patience, 60);
  }

  update(dt) {
    const route = game.world.route;
    const s = route.nearest(this.pos).s;
    this.cheer = game.megaphone.chanting() ? 1 : 0;

    // Se devuelve por la ruta.
    if (this.leaving) {
      this.cheer = 0;
      this.speed = Marcher.SPEED;
      this.leaveTime -= dt;
      const away = route.at(s - 300);
      this.moveTo(away.x, away.z, dt);
      return;
    }

    // Avanza por la calle hacia su puesto. No va en línea recta para
    // no quedarse atascado detrás del ESMAD o de la tanqueta.
    const leader = game.player.place;
    const slot = game.tarp.slotOf(this);
    let target;

    if (slot !== undefined) {
      // Bajo el plástico: puesto fijo en el bloque y más despacio.
      this.speed = Marcher.SPEED * Tarp.SPEED;
      target = route.at(
        min(leader.s - slot.back, s + Marcher.LOOK_AHEAD), slot.lateral);
    } else {
      this.speed = Marcher.SPEED;
      target = route.at(
        min(leader.s - this.back, s + Marcher.LOOK_AHEAD),
        game.crowd.freeLateral(s, leader.lateral + this.side));
    }
    this.moveTo(target.x, target.z, dt, 8);
  }

  drawExtras() {
    if (!this.hasBanner || game.tarp.covering()) {
      return;
    }

    push();
    translate(9, -46, -5);
    Shaders.material([95, 65, 45]);
    box(2, 24, 2);
    translate(11, -6, 0);
    Shaders.material(this.colors.body);
    box(22, 11, 1.5);
    pop();
  }
}

// Persona de una marcha que ya llegó: celebra en la plaza.
class Celebrant extends Person {
  constructor(x, z, rgb) {
    super(x, z, 0, {
      body: rgb,
      legs: [60, 65, 85],
      head: random(SKIN)
    });
    this.angle = random(TWO_PI);
    this.time = random(TWO_PI);
    this.cheer = random() < 0.5 ? 1 : 0;
  }

  update(dt) {
    this.time += dt * 5;
    this.hop = abs(sin(this.time)) * 10;
  }
}

// Gente en el andén. Si la marcha pasa cerca y está animada, se une
// (ver Crowd.update). Aplaude cuando el jugador está cerca.
class Bystander extends Person {
  constructor(place, side) {
    super(place.x, place.z, 0, {
      body: random([[200, 70, 70], [70, 90, 160], [230, 230, 225],
        [120, 150, 80], [160, 100, 160], [60, 60, 65], [240, 160, 60]]),
      legs: random(LEGS),
      head: random(SKIN)
    });
    // Mira hacia la calle.
    this.angle = place.angle - side * HALF_PI;
  }

  update(dt) {
    const d = Physics.groundDist(this.pos, game.player.pos);
    this.cheer = d < 300 ? 1 : 0;
  }
}


// Los enfrentamientos

// Integrante de un bando: mantiene su puesto en la línea, que avanza
// y retrocede según clash.front.
class LineMember extends Person {
  // turn: 0 si mira hacia adelante en la ruta, PI si mira hacia atrás.
  constructor(clash, s, lateral, turn, colors) {
    const place = game.world.route.at(s, lateral);
    super(place.x, place.z, 70, colors);
    this.clash = clash;
    this.s = s;
    this.lateral = lateral;
    this.turn = turn;
    this.angle = place.angle + turn;

    // El líder de cada bando se puede acercar a dialogar.
    this.isLeader = false;
    this.talked = false;
  }

  // Dónde debería estar (las clases hijas lo cambian).
  post() {
    return { s: this.s + this.clash.front, lateral: this.lateral };
  }

  update(dt) {
    const { s, lateral } = this.post();
    const target = game.world.route.at(s, lateral);
    this.moveTo(target.x, target.z, dt, 1);

    // Siempre mira al otro bando, incluso cuando retrocede.
    this.angle = target.angle + this.turn;
  }

  // Un rombo amarillo que gira sobre la cabeza: se puede dialogar.
  drawMarker() {
    if (!this.isLeader || this.talked) {
      return;
    }
    push();
    translate(0, -70 + sin(frameCount * 0.08) * 3, 0);
    rotateY(frameCount * 0.05);
    rotateZ(QUARTER_PI);
    Shaders.material([245, 197, 24], { unlit: true });
    box(8, 8, 2);
    pop();
  }
}

class Encapuchado extends LineMember {
  constructor(clash, s, lateral) {
    super(clash, s, lateral, 0, {
      body: random([[35, 35, 40], [70, 40, 45], [40, 55, 75]]),
      legs: [45, 55, 80],
      head: [30, 30, 35]
    });
    this.hair = undefined;   // Capucha.
  }

  // Si se calman, se van hacia el andén y se quedan atrás.
  post() {
    if (this.clash.capuchosCalm) {
      return {
        s: this.s - 80,
        lateral: this.clash.side * (World.HALF_WIDTH - 10)
      };
    }
    return super.post();
  }

  drawExtras() {
    if (!this.clash.capuchosCalm) {
      const gesture = sin(this.clash.time * 3 + this.walk) * 0.25;
      // El brazo derecho, levantado (otro modelo encima del normal).
      Shaders.material([255, 255, 255]);
      this.drawLimb(9.2, -34,
        PersonModels.limb(this.colors.body, this.colors.head, 14, 2.1, "hand"),
        -1.35 + gesture);
    }

    // El líder lleva una bandera roja y negra.
    if (this.isLeader) {
      push();
      translate(-10, -50, 0);
      Shaders.material([90, 70, 50]);
      box(2, 40, 2);
      translate(-10, -12, 0);
      Shaders.material([190, 35, 35]);
      box(18, 7, 1.5);
      translate(0, 7, 0);
      Shaders.material([25, 25, 25]);
      box(18, 7, 1.5);
      pop();
    }
    this.drawMarker();
  }
}

// El ESMAD bloquea el paso (ver resolveContacts() en manager.js). Si el
// diálogo sale bien, se corren hacia el andén y abren un carril.
class Esmad extends LineMember {
  constructor(clash, s, lateral, index) {
    super(clash, s, lateral, PI, {
      body: [40, 50, 45],
      legs: [30, 35, 35],
      head: [25, 30, 30]
    });
    this.hair = undefined;   // Casco.
    this.index = index;
  }

  post() {
    if (this.clash.open) {
      return {
        s: this.s + 30,
        lateral: this.clash.side * (78 + this.index * 7)
      };
    }
    return super.post();
  }

  // Escudo (el líder no lleva, y su casco es blanco).
  drawExtras() {
    if (this.isLeader) {
      push();
      translate(0, -44, 0);
      Shaders.material([235, 235, 230]);
      sphere(6.5, 10, 6);
      pop();
    } else {
      push();
      translate(0, -24, -12);
      Shaders.material([130, 150, 160]);
      box(18, 30, 2);
      pop();
    }
    this.drawMarker();
  }
}

// Clash: un enfrentamiento en un punto de la ruta.
class Clash {
  // Integrantes del ESMAD, separación entre ellos y dónde empieza la
  // línea. Van desde un poco más allá del centro hasta el andén, así
  // que hay que pasar pegado al otro andén.
  static LINE = 11;
  static SPACING = 20;
  static START = -50;

  // Distancia entre los dos bandos.
  static GAP = 170;

  // Lanza gas cuando el jugador está entre BEFORE antes de la línea
  // y AFTER después.
  static BEFORE = 750;
  static AFTER = 150;

  // Cerca de un líder no cae nada (para poder dialogar).
  static SAFE_RADIUS = 120;

  // Segundos sin lanzar después de un diálogo exitoso.
  static TRUCE = 25;

  // config: { at, side, launchEvery, papabombChance, stoneEvery }.
  // 'at' es la fracción de la ruta y 'side' el andén bloqueado
  // (1 derecha, -1 izquierda). stoneEvery = 0: los capuchos no tiran.
  constructor(config) {
    const route = game.world.route;
    this.s = route.straighten(config.at) * route.length;
    this.side = config.side;
    this.launchEvery = config.launchEvery;
    // Probabilidad de lanzar dos a la vez.
    this.volleyChance = config.volleyChance || 0;
    this.papabombChance = config.papabombChance;
    this.stoneEvery = config.stoneEvery;
    this.nextLaunch = 1;
    this.nextStone = 2;
    this.time = random(TWO_PI);

    // Qué tan bravo está el ESMAD (0 a 1): lanza más seguido.
    this.anger = 0;
    // Segundos de tregua, si el ESMAD abre un carril y si los
    // capuchos dejaron de tirar.
    this.truce = 0;
    this.open = false;
    this.capuchosCalm = false;
    // Si el diálogo con los capuchos salió mal, tiran el doble.
    this.capuchosAngry = false;

    // Cuánto se ha corrido la línea sobre la ruta.
    this.front = 0;

    this.esmad = [];
    this.encapuchados = [];
    for (let i = 0; i < Clash.LINE; i++) {
      const lateral = config.side * (Clash.START + i * Clash.SPACING);
      this.esmad.push(new Esmad(this, this.s, lateral, i));

      // Los encapuchados son menos y van en desorden.
      if (i % 4 !== 3) {
        this.encapuchados.push(new Encapuchado(
          this, this.s - Clash.GAP + random(-30, 30), lateral));
      }
    }

    // Los líderes quedan del lado libre, donde el jugador los alcanza.
    this.esmadLeader = this.esmad[0];
    this.esmadLeader.isLeader = true;
    this.esmadLeader.role = "esmad";
    this.capuchoLeader = this.encapuchados[0];
    this.capuchoLeader.isLeader = true;
    this.capuchoLeader.role = "capuchos";
  }

  people() {
    return [...this.esmad, ...this.encapuchados];
  }

  leaders() {
    return [this.esmadLeader, this.capuchoLeader];
  }

  update(dt) {
    this.time += dt;
    this.front = this.open ? 0 : sin(this.time * 0.6) * 25;
    this.anger = max(0, this.anger - dt * 0.04);
    this.truce = max(0, this.truce - dt);

    for (const person of this.people()) {
      person.update(dt);
    }

    const ahead = this.s - game.player.place.s;
    if (ahead > Clash.BEFORE || ahead < -Clash.AFTER) {
      return;
    }

    // Los capuchos tiran piedras... y caen sobre la marcha.
    if (this.stoneEvery > 0 && !this.capuchosCalm) {
      this.nextStone -= dt * (this.capuchosAngry ? 2 : 1);
      if (this.nextStone <= 0) {
        this.throwStone();
        this.nextStone = this.stoneEvery * random(0.7, 1.3);
      }
    }

    if (this.truce > 0) {
      return;
    }
    this.nextLaunch -= dt;
    if (this.nextLaunch <= 0) {
      const volley = random() < this.volleyChance ? 2 : 1;
      for (let i = 0; i < volley; i++) {
        if (random() < this.papabombChance) {
          this.launchPapabomba();
        } else {
          this.launchGas();
        }
      }
      this.nextLaunch = this.launchEvery * (1 - 0.45 * this.anger);
    }
  }

  // Alguien de la línea, sin contar al líder, listo para lanzar.
  thrower(people) {
    const from = random(people.filter((p) => !p.isLeader)).pos.copy();
    from.y = -35;
    return from;
  }

  // Lanza gas cerca del jugador (un poco más adelante) o sobre la
  // marcha.
  launchGas() {
    const marcher = random(game.crowd.active());
    const { s, lateral } = random() < 0.5 || marcher === undefined ?
      game.player.place : game.world.route.nearest(marcher.pos);
    const to = safeTarget(s + random(-40, 220), lateral + random(-110, 110));
    game.projectiles.push(new Projectile(this.thrower(this.esmad), to, 2,
      (pos) => game.clouds.push(new GasCloud(pos)), "gas"));
  }

  // La papabomba cae entre la marcha, más rápido y con menos aviso.
  launchPapabomba() {
    const marcher = random(game.crowd.active());
    const place = game.world.route.nearest(
      marcher !== undefined ? marcher.pos : game.player.pos);
    const to = safeTarget(place.s + random(-30, 30),
      place.lateral + random(-30, 30));
    game.projectiles.push(new Projectile(this.thrower(this.esmad), to, 1.1,
      (pos) => game.blasts.push(new Blast(pos)), "papabomba"));
  }

  // Los capuchos apuntan al ESMAD, pero las piedras caen en la marcha.
  // Además, el ESMAD se pone más bravo.
  throwStone() {
    const marcher = random(game.crowd.active());
    if (marcher === undefined || this.encapuchados.length < 2) {
      return;
    }
    const place = game.world.route.nearest(marcher.pos);
    const to = safeTarget(place.s + random(-25, 25),
      place.lateral + random(-25, 25));
    game.projectiles.push(new Projectile(this.thrower(this.encapuchados),
      to, 1, (pos) => applyStone(pos), "stone"));
    this.anger = min(1, this.anger + 0.2);
  }
}


// Crowd: toda la gente del nivel, menos el jugador.
class Crowd {
  // Personas de cada marcha que espera en la plaza.
  static CELEBRANTS = 14;

  // Al pasar un obstáculo, distancia mínima al centro de la calle.
  static CLEARANCE = 90;

  // A qué distancia del jugador se une la gente del andén, y con
  // cuánta emoción.
  static JOIN_RADIUS = 140;
  static JOIN_EMOTION = 70;

  // config: { level, color, celebrants, marchers, minimum, bystanders,
  // clashes } (ver LevelManager). celebrants: colores de las marchas
  // que ya esperan en la plaza.
  constructor(config) {
    this.minimum = config.minimum;
    this.color = config.color;
    this.marchers = this.createMarch(config.marchers, config.color);
    this.clashes = config.clashes.map((clash) => new Clash(clash));
    this.celebrants = this.createCelebrants(config.celebrants);
    this.bystanders = this.createBystanders(config.bystanders);
    this.joined = 0;
  }

  // Puesto en la marcha de la persona número i: filas de cinco
  // detrás del jugador.
  static slot(i) {
    return {
      back: 45 + floor(i / 5) * 35,
      side: (i % 5 - 2) * 26 + random(-5, 5)
    };
  }

  createMarch(count, rgb) {
    const marchers = [];

    for (let i = 0; i < count; i++) {
      const { back, side } = Crowd.slot(i);
      const place = game.world.route.at(game.player.place.s - back, side);
      marchers.push(new Marcher(place.x, place.z, back, side, rgb));
    }

    return marchers;
  }

  // Las marchas de los niveles anteriores esperan alrededor de la
  // plaza, cada una en su sector.
  createCelebrants(colors) {
    const plaza = game.world.plaza;
    const total = colors.length * Crowd.CELEBRANTS;
    const celebrants = [];

    for (let i = 0; i < total; i++) {
      const angle = TWO_PI * i / total;
      const radius = random(170, 310);
      celebrants.push(new Celebrant(
        plaza.x + cos(angle) * radius,
        plaza.z + sin(angle) * radius,
        colors[floor(i / Crowd.CELEBRANTS)]
      ));
    }

    return celebrants;
  }

  // Gente repartida en los andenes, lejos del inicio y de la plaza.
  createBystanders(count) {
    const route = game.world.route;
    const bystanders = [];

    for (let i = 0; i < count; i++) {
      const s = map(i + random(0.2, 0.8), 0, count,
        500, route.length - World.PLAZA_RADIUS - 300);
      const side = random([-1, 1]);
      bystanders.push(new Bystander(
        route.at(s, side * random(138, 156)), side));
    }

    return bystanders;
  }

  // Suma una persona a la marcha en 'pos' (alguien del andén o un
  // capucho que se convenció).
  recruit(pos) {
    const { back, side } = Crowd.slot(this.marchers.length);
    const marcher = new Marcher(pos.x, pos.z, back, side, this.color);
    this.marchers.push(marcher);
    this.joined++;
    game.marchStart = max(game.marchStart, this.active().length);
    showToast("¡Alguien se unió a la marcha!");
    return marcher;
  }

  // Los líderes de todos los enfrentamientos.
  leaders() {
    return this.clashes.flatMap((clash) => clash.leaders());
  }

  // Corrige 'lateral' para que quien va en 's' pase por el lado libre
  // de los enfrentamientos y las tanquetas que tiene cerca.
  freeLateral(s, lateral) {
    for (const { s: at, side, open } of [...this.clashes, ...game.vehicles]) {
      if (!open && s > at - 180 && s < at + 70) {
        return -side * max(-side * lateral, Crowd.CLEARANCE);
      }
    }

    for (const obstacle of game.world.obstacles) {
      if (s <= obstacle.s - 150 || s >= obstacle.s + 110 ||
          abs(lateral - obstacle.lateral) >=
            obstacle.width / 2 + Crowd.CLEARANCE) {
        continue;
      }

      const clearance = obstacle.width / 2 + Crowd.CLEARANCE;
      const left = constrain(obstacle.lateral - clearance,
        -World.HALF_WIDTH + Crowd.CLEARANCE,
        World.HALF_WIDTH - Crowd.CLEARANCE);
      const right = constrain(obstacle.lateral + clearance,
        -World.HALF_WIDTH + Crowd.CLEARANCE,
        World.HALF_WIDTH - Crowd.CLEARANCE);
      return abs(lateral - left) < abs(lateral - right) ? left : right;
    }

    return lateral;
  }

  // Quienes siguen en la marcha.
  active() {
    return this.marchers.filter((marcher) => !marcher.leaving);
  }

  update(dt) {
    const items = [
      ...this.marchers, ...this.clashes, ...this.celebrants, ...this.bystanders
    ];
    for (const item of items) {
      item.update(dt);
    }

    this.marchers = this.marchers.filter((m) => m.leaveTime > 0);
    this.joinBystanders();
  }

  // Con la marcha animada (o cantando), la gente del andén se une.
  joinBystanders() {
    const { player, megaphone } = game;
    const chanting = megaphone.chanting();
    if (player.emotion < Crowd.JOIN_EMOTION && !chanting) {
      return;
    }
    const radius = Crowd.JOIN_RADIUS * (chanting ? 2 : 1) *
      (1 + Custom.perk("join"));

    this.bystanders = this.bystanders.filter((bystander) => {
      if (Physics.groundDist(bystander.pos, player.pos) < radius) {
        this.recruit(bystander.pos);
        return false;
      }
      return true;
    });
  }

  draw() {
    // En la vista previa de Personalizar solo se ve al líder.
    if (game.hideCrowd) {
      return;
    }
    const people = [
      ...this.marchers,
      ...this.clashes.flatMap((clash) => clash.people()),
      ...this.celebrants,
      ...this.bystanders
    ];
    for (const person of people) {
      person.draw();
    }
  }
}

function createCrowd(config) {
  return new Crowd(config);
}
