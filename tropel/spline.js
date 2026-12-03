// Spline: la ruta de la marcha es una curva Catmull-Rom que pasa por
// todos los puntos de control.
//
// Además de (x, z), una posición de la calle se puede describir con:
//   s: distancia recorrida desde el inicio de la ruta
//   lateral: distancia al centro de la calle (positiva a la derecha)

class Route {
  // Puntos que se calculan por cada tramo de la curva.
  static SAMPLES = 24;

  // points: puntos de control {x, z}.
  // Tamaño de las celdas de la cuadrícula que acelera nearest().
  static CELL = 400;

  constructor(points) {
    this.samples = [];
    this.sample(points);
    this.length = this.samples[this.samples.length - 1].s;
    this.buildGrid();
  }

  // Guarda cada tramo en las celdas que toca, para que nearest() solo
  // revise los tramos cercanos y no toda la ruta.
  buildGrid() {
    this.grid = new Map();
    const cell = Route.CELL;
    for (let i = 1; i < this.samples.length; i++) {
      const a = this.samples[i - 1];
      const b = this.samples[i];
      const x0 = floor(min(a.x, b.x) / cell);
      const x1 = floor(max(a.x, b.x) / cell);
      const z0 = floor(min(a.z, b.z) / cell);
      const z1 = floor(max(a.z, b.z) / cell);
      for (let x = x0; x <= x1; x++) {
        for (let z = z0; z <= z1; z++) {
          const key = x + "," + z;
          if (!this.grid.has(key)) {
            this.grid.set(key, []);
          }
          this.grid.get(key).push(i);
        }
      }
    }
  }

  // Convierte la curva en puntos seguidos y guarda la distancia
  // acumulada (s) de cada uno. Así se puede avanzar a una rapidez
  // constante, que no es posible usando el parámetro de la curva.
  sample(points) {
    const last = points.length - 1;
    let s = 0;

    for (let i = 0; i < last; i++) {
      // En los extremos se repite el primer o el último punto.
      const a = points[max(i - 1, 0)];
      const b = points[i];
      const c = points[i + 1];
      const d = points[min(i + 2, last)];

      // El inicio de cada tramo ya es el final del anterior.
      for (let k = i === 0 ? 0 : 1; k <= Route.SAMPLES; k++) {
        const u = k / Route.SAMPLES;
        const x = Route.catmullRom(a.x, b.x, c.x, d.x, u);
        const z = Route.catmullRom(a.z, b.z, c.z, d.z, u);
        const previous = this.samples[this.samples.length - 1];

        if (previous !== undefined) {
          s += Math.hypot(x - previous.x, z - previous.z);
        }
        this.samples.push({ x, z, s });
      }
    }
  }

  // Catmull-Rom entre p1 y p2 (u de 0 a 1). Se calcula aquí y no con
  // curvePoint() de p5, que cambió de comportamiento entre versiones.
  static catmullRom(p0, p1, p2, p3, u) {
    const u2 = u * u;
    const u3 = u2 * u;
    return 0.5 * (2 * p1 + (p2 - p0) * u +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 +
      (3 * p1 - p0 - 3 * p2 + p3) * u3);
  }

  // Posición {x, z} y dirección (angle) en un punto de la calle.
  at(s, lateral = 0) {
    s = constrain(s, 0, this.length);

    // Búsqueda binaria del primer punto con distancia >= s.
    let lo = 1;
    let hi = this.samples.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.samples[mid].s < s) {
        lo = mid + 1;
      } else {
        hi = mid;
      }
    }
    const i = lo;

    const a = this.samples[i - 1];
    const b = this.samples[i];
    const u = (s - a.s) / (b.s - a.s);
    const angle = atan2(b.x - a.x, a.z - b.z);

    // (cos, sin) apunta hacia la derecha de la ruta.
    return {
      x: lerp(a.x, b.x, u) + cos(angle) * lateral,
      z: lerp(a.z, b.z, u) + sin(angle) * lateral,
      angle: angle
    };
  }

  // Cuánto gira la calle (radianes) alrededor de s.
  turnAt(s, window = 260) {
    const a = this.at(s - window).angle;
    const b = this.at(s + window).angle;
    return Math.abs(((b - a) % TWO_PI + 3 * PI) % TWO_PI - PI);
  }

  // La fracción de la ruta más cercana a 'fraction' donde la calle es
  // casi recta (los enfrentamientos en una esquina cerrada atascan a la
  // marcha).
  straighten(fraction, maxTurn = 0.35) {
    for (let k = 0; k <= 12; k++) {
      for (const sign of [1, -1]) {
        const f = constrain(fraction + sign * k * 0.01, 0.05, 0.95);
        if (this.turnAt(f * this.length) < maxTurn) {
          return f;
        }
      }
    }
    return fraction;
  }

  // Punto del centro de la calle más cercano a pos:
  // {x, z, s, lateral, dist}.
  nearest(pos) {
    // Tramos de las celdas vecinas; si no hay ninguno, toda la ruta.
    const cell = Route.CELL;
    const cx = floor(pos.x / cell);
    const cz = floor(pos.z / cell);
    const candidates = new Set();
    for (let x = cx - 1; x <= cx + 1; x++) {
      for (let z = cz - 1; z <= cz + 1; z++) {
        for (const i of this.grid.get(x + "," + z) || []) {
          candidates.add(i);
        }
      }
    }
    const best = this.closest(pos, candidates.size > 0 ? candidates :
      this.samples.keys());
    return best.dist === Infinity ? this.closest(pos, this.samples.keys()) : best;
  }

  closest(pos, indices) {
    let best = { dist: Infinity };

    for (const i of indices) {
      if (i < 1) {
        continue;
      }
      const a = this.samples[i - 1];
      const b = this.samples[i];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const length = b.s - a.s;
      if (length === 0) {
        continue;
      }

      // Proyección de pos sobre el segmento, de 0 a 1.
      const u = constrain(
        ((pos.x - a.x) * dx + (pos.z - a.z) * dz) / (length * length), 0, 1);
      const x = a.x + dx * u;
      const z = a.z + dz * u;
      const d = Math.hypot(pos.x - x, pos.z - z);

      if (d < best.dist) {
        // El signo del producto cruz indica de qué lado está.
        const cross = dx * (pos.z - a.z) - dz * (pos.x - a.x);
        best = {
          x: x,
          z: z,
          s: a.s + length * u,
          lateral: cross < 0 ? -d : d,
          dist: d
        };
      }
    }

    return best;
  }
}
