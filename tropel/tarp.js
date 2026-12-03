// Plástico: cuando llueve, la marcha saca una bolsa de basura grande y
// marcha debajo (tecla T).
//
// Con el plástico la marcha forma un solo bloque de filas detrás del
// jugador. El bloque no se puede dividir: ante un obstáculo, el ESMAD o
// la tanqueta solo se aprieta de lado (el plástico se arruga) y se
// corre entero. Protege de la lluvia, pero con sol da calor
// (ver manager.js).

class Tarp {
  // La marcha camina más despacio debajo del plástico.
  static SPEED = 0.78;

  // Separación entre columnas (normal y lo más apretada posible),
  // entre filas, y distancia de la primera fila al jugador.
  static SPACING = 26;
  static MIN_SPACING = 15;
  static ROW = 35;
  static FIRST = 45;

  // Altura del plástico (sobre las cabezas).
  static HEIGHT = 53;

  constructor() {
    this.on = false;
    // De 0 (guardado) a 1 (extendido): se abre y se cierra despacio.
    this.unfold = 0;
    this.center = 0;
    this.spacing = Tarp.SPACING;
    this.order = [];
    this.slots = new Map();
    this.time = 0;
  }

  toggle() {
    this.on = !this.on;
    if (this.on) {
      this.center = game.player.place.lateral;
    }
  }

  // Si la marcha está debajo del plástico.
  covering() {
    return this.on && this.unfold > 0.5;
  }

  // Con el plástico puesto y sin lluvia, la marcha se acalora.
  hot() {
    return this.covering() && game.weather.rain < 0.05;
  }

  // El puesto de un marchante en el bloque, o undefined si el
  // plástico está guardado.
  slotOf(marcher) {
    return this.on ? this.slots.get(marcher) : undefined;
  }

  update(dt) {
    this.time += dt;
    this.unfold = constrain(this.unfold + (this.on ? 1.5 : -2) * dt, 0, 1);
    this.slots.clear();
    if (!this.on) {
      return;
    }

    // Se ordena por puesto para que nadie cambie de lugar al azar.
    this.order = game.crowd.active().sort((a, b) =>
      a.back - b.back || a.side - b.side);
    const rows = ceil(this.order.length / 5);
    const leader = game.player.place;

    // Espacio libre común a todas las filas del bloque.
    let lo = -World.HALF_WIDTH + Person.RADIUS;
    let hi = World.HALF_WIDTH - Person.RADIUS;
    for (let r = 0; r < rows; r++) {
      const [a, b] = this.freeInterval(leader.s - Tarp.FIRST - r * Tarp.ROW);
      lo = max(lo, a);
      hi = min(hi, b);
    }

    // El bloque se aprieta hasta MIN_SPACING; más no.
    const spacing = constrain((hi - lo) / 4, Tarp.MIN_SPACING, Tarp.SPACING);
    const half = 2 * spacing;
    const center = lo + half <= hi - half ?
      constrain(leader.lateral, lo + half, hi - half) : (lo + hi) / 2;

    const k = min(1, dt * 3);
    this.center = lerp(this.center, center, k);
    this.spacing = lerp(this.spacing, spacing, k);

    this.order.forEach((marcher, i) => {
      const row = floor(i / 5);
      // La última fila, si está incompleta, se centra.
      const inRow = min(5, this.order.length - row * 5);
      const col = i % 5 - (inRow - 1) / 2;
      this.slots.set(marcher, {
        back: Tarp.FIRST + row * Tarp.ROW,
        lateral: this.center + col * this.spacing
      });
    });
  }

  // Qué parte de la calle está libre en 's' para el bloque: [lo, hi]
  // en distancia lateral.
  freeInterval(s) {
    const r = Person.RADIUS;
    let lo = -World.HALF_WIDTH + r;
    let hi = World.HALF_WIDTH - r;

    for (const clash of game.crowd.clashes) {
      if (!clash.open && s > clash.s - Clash.GAP - 40 && s < clash.s + 70) {
        // La línea va desde side * START hasta el andén.
        const edge = -Clash.START + r + 4;
        if (clash.side > 0) {
          hi = min(hi, -edge);
        } else {
          lo = max(lo, edge);
        }
      }
    }

    for (const vehicle of game.vehicles) {
      if (s > vehicle.s - 120 && s < vehicle.s + 120) {
        const lateral = vehicle.config.lateral;
        if (lateral > 0) {
          hi = min(hi, lateral - Tanqueta.RADIUS - r);
        } else {
          lo = max(lo, lateral + Tanqueta.RADIUS + r);
        }
      }
    }

    // Un obstáculo no se salta con el plástico: se rodea por el lado
    // más ancho.
    for (const obstacle of game.world.obstacles) {
      if (s > obstacle.s - 60 && s < obstacle.s + 60) {
        const left = obstacle.lateral - obstacle.width / 2 - r;
        const right = obstacle.lateral + obstacle.width / 2 + r;
        if (left - lo > hi - right) {
          hi = min(hi, left);
        } else {
          lo = max(lo, right);
        }
      }
    }

    return [lo, hi];
  }

  // Malla del plástico sobre las cabezas: una cuadrícula que sigue la
  // forma del bloque, ondea con el viento y se arruga al apretarse.
  draw() {
    const n = this.order.length;
    if (this.unfold <= 0.02 || n === 0) {
      return;
    }

    const route = game.world.route;
    const leader = game.player.place;
    const rows = ceil(n / 5);
    const squeeze = 1 - (this.spacing - Tarp.MIN_SPACING) /
      (Tarp.SPACING - Tarp.MIN_SPACING);
    const wind = 1 + 0.03 * game.weather.wind.mag();

    // El plástico va sobre la primera fila (la que está más cerca del
    // jugador); el resto del bloque la sigue.
    const first = this.order[0];
    const firstSlot = this.slots.get(first);
    let dx = 0;
    let dz = 0;
    if (firstSlot !== undefined) {
      const ideal = route.at(leader.s - firstSlot.back, firstSlot.lateral);
      dx = constrain(first.pos.x - ideal.x, -30, 30);
      dz = constrain(first.pos.z - ideal.z, -30, 30);
    }

    // Vértice (r, c) de la cuadrícula, en los bordes de los puestos.
    const vertexAt = (r, c) => {
      const s = leader.s - Tarp.FIRST + Tarp.ROW / 2 - r * Tarp.ROW;
      const lateral = this.center +
        (c - 2.5) * this.spacing * this.unfold;
      const p = route.at(s, lateral);
      const wave = sin(this.time * 3.2 + r * 1.3 + c * 0.9) * 2.2 * wind;
      const fold = (c % 2 === 0 ? -1 : 1) * squeeze * 4;
      return [p.x + dx, -Tarp.HEIGHT + wave + fold, p.z + dz];
    };

    const grid = [];
    for (let r = 0; r <= rows; r++) {
      grid.push([]);
      for (let c = 0; c <= 5; c++) {
        grid[r].push(vertexAt(r, c));
      }
    }

    // Dos tonos alternados por columna para que se vean los pliegues.
    // Lo que queda pegado a la cámara no se dibuja (taparía la vista).
    const eye = game.view.eye;
    for (const shade of [0, 1]) {
      Shaders.material(shade === 0 ? [30, 32, 37] : [44, 46, 52], {
        unlit: true
      });
      beginShape(TRIANGLES);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < 5; c++) {
          const mid = grid[r][c];
          if (c % 2 !== shade ||
              Math.hypot(mid[0] - eye.x, mid[2] - eye.z) < 95) {
            continue;
          }
          const a = grid[r][c];
          const b = grid[r][c + 1];
          const d = grid[r + 1][c];
          const e = grid[r + 1][c + 1];
          vertex(...a); vertex(...b); vertex(...e);
          vertex(...a); vertex(...e); vertex(...d);
        }
      }
      endShape();
    }
  }
}
