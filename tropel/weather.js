// Clima: ratos de sol y aguaceros que llegan cuando quieren.
//
// La lluvia baja la emoción de quien no esté en una carpa, pero hace
// que el gas se disipe más rápido (ver manager.js y effects.js).

class Weather {
  // Segundos que tarda en empezar o en parar de llover.
  static FADE = 3;

  // Volumen de lluvia alrededor del jugador.
  static DROPS = 350;
  static AREA = 700;
  static HEIGHT = 400;
  static FALL_SPEED = 700;

  // Ambiente cuando llueve por completo.
  static STORM = {
    sky: [95, 105, 118],
    skyTop: [70, 78, 92],
    ambient: 0.6,
    fogNear: 200,
    fogFar: 1300
  };

  // config: { rainChance, dry: [min, max], wet: [min, max], env }
  // (ver LevelManager). Las duraciones van en segundos.
  constructor(config) {
    this.config = config;
    this.raining = false;
    this.timer = random(...config.dry);
    this.time = 0;
    this.nextLightning = random(8, 18);
    this.lightning = 0;
    this.wind = createVector(0, 0, 0);

    // Intensidad de la lluvia, de 0 a 1, y la que se busca alcanzar.
    this.rain = 0;
    this.strength = 1;

    // Gotas: posición dentro del volumen (que sigue al jugador).
    this.drops = [];
    for (let i = 0; i < Weather.DROPS; i++) {
      this.drops.push({
        x: random(Weather.AREA),
        y: random(Weather.HEIGHT),
        z: random(Weather.AREA)
      });
    }
  }

  update(dt) {
    this.time += dt;
    this.nextLightning -= dt;
    this.lightning = max(0, this.lightning - dt * 5);
    if (this.rain > 0.6 && this.nextLightning <= 0) {
      this.lightning = random(0.25, 0.8);
      this.nextLightning = random(8, 18);
    }
    this.wind.set(sin(this.time * 0.19) * 24, 0,
      cos(this.time * 0.13) * 16);

    // Al acabarse un rato seco, a veces llueve y a veces no.
    this.timer -= dt;
    if (this.timer <= 0) {
      if (this.raining) {
        this.raining = false;
        this.timer = random(...this.config.dry);
      } else if (random() < this.config.rainChance) {
        this.raining = true;
        this.strength = random(0.35, 1);   // Llovizna o aguacero.
        this.timer = random(...this.config.wet);
      } else {
        this.timer = random(...this.config.dry) * 0.6;
      }
    }

    const goal = this.raining ? this.strength : 0;
    const step = dt / Weather.FADE;
    this.rain = constrain(goal, this.rain - step, this.rain + step);

    for (const drop of this.drops) {
      drop.y = (drop.y + Weather.FALL_SPEED * dt) % Weather.HEIGHT;
    }
  }

  // Lo que se muestra en el HUD.
  describe() {
    if (this.rain > 0.6) {
      return "Aguacero";
    }
    if (this.rain > 0.1) {
      return "Llovizna";
    }
    return this.raining ? "Se nubla" : "Despejado";
  }

  // Mezcla el ambiente seco con el de lluvia.
  getEnvironment() {
    const dry = this.config.env;
    const wet = Weather.STORM;
    const mix = (key) => lerp(dry[key], wet[key], this.rain);
    const mixColor = (key) => dry[key].map((c, i) =>
      min(255, lerp(c, wet[key][i], this.rain) + this.lightning * 150));

    return {
      toLight: dry.toLight,
      sky: mixColor("sky"),
      skyTop: mixColor("skyTop"),
      ambient: min(1, mix("ambient") + this.lightning * 0.3),
      fogNear: mix("fogNear"),
      fogFar: mix("fogFar"),
      wetness: this.rain
    };
  }

  // Todas las gotas se dibujan en una sola figura porque dibujar
  // cada una por separado sería muy lento.
  draw(center) {
    const count = floor(this.drops.length * this.rain * (Render.low() ? 0.45 : 1));
    if (count === 0) {
      return;
    }

    // Las gotas están fijas en el mundo: cuando el jugador avanza, las
    // que quedan atrás reaparecen adelante.
    const half = Weather.AREA / 2;
    const wrap = (value, c) => {
      const offset = (value - c + half) % Weather.AREA;
      return c - half + (offset + Weather.AREA) % Weather.AREA;
    };

    Shaders.material([205, 220, 240], { alpha: 150, unlit: true });
    beginShape(TRIANGLES);
    for (let i = 0; i < count; i++) {
      const drop = this.drops[i];
      const x = wrap(drop.x + this.wind.x * this.time, center.x);
      const z = wrap(drop.z, center.z);
      const y = drop.y - Weather.HEIGHT;

      vertex(x - 0.6, y, z);
      vertex(x + 0.6, y, z + 0.6);
      vertex(x, y + 16, z);
    }
    endShape();

    if (this.rain > 0.25) {
      Shaders.material([65, 85, 100], {
        alpha: 90 * this.rain,
        unlit: true
      });
      for (const [x, z] of [[-120, -80], [95, 140], [210, -190]]) {
        push();
        translate(center.x + x, -0.5, center.z + z);
        cylinder(38, 1, 16, 1);
        pop();
      }
    }
  }
}

function createWeather(config) {
  return new Weather(config);
}
