// Escenario: la calle, los edificios, las carpas y la plaza.
//
// La forma de la calle sigue la ruta real (OpenStreetMap), pero
// escalada para que se pueda jugar: no es un mapa a escala. Las alturas
// de los edificios, los parques y los lugares conocidos salen del
// perfil de la ruta (data/routes.js).

class World {
  // Distancia del centro de la calle al borde de la zona caminable
  // (incluye el andén). El asfalto llega hasta ROAD_HALF.
  static HALF_WIDTH = 160;
  static ROAD_HALF = 126;

  // Los andenes terminan en la fachada de los edificios.
  static SIDEWALK_END = 180;
  static CURB = 3;

  // La plaza está al final de la ruta. Para ganar hay que llegar a
  // GOAL_RADIUS del centro.
  static PLAZA_RADIUS = 360;
  static GOAL_RADIUS = 120;

  static SHELTER_RADIUS = 60;

  // Paletas de fachadas por zona.
  static PALETTES = {
    // Centro histórico (La Candelaria, centros de Medellín y Cali).
    colonial: [[236, 230, 214], [242, 236, 222], [222, 196, 140],
      [214, 168, 112], [196, 120, 92], [170, 190, 190]],
    Bogotá: [[178, 92, 66], [196, 128, 88], [214, 204, 184], [160, 158, 160],
      [190, 110, 100], [150, 85, 65], [120, 140, 150]],
    Medellín: [[184, 98, 66], [200, 120, 80], [170, 90, 70], [220, 210, 190],
      [150, 150, 150], [205, 150, 105]],
    Cali: [[236, 226, 206], [240, 210, 150], [200, 225, 215], [230, 190, 170],
      [215, 215, 220], [250, 236, 180]]
  };

  // Cerca de la plaza (en metros reales) empieza el centro histórico.
  static HISTORIC = 900;

  // config: { id, city, points, profile, landmarks, plaza, shelters,
  // obstacles } (ver LevelManager).
  constructor(config) {
    this.config = config;
    this.route = new Route(config.points);
    // La plaza mira en la dirección general de llegada (no la del último
    // tramo, que puede ser una esquina).
    const end = this.route.at(this.route.length);
    const before = this.route.at(this.route.length - 700);
    this.plaza = {
      ...end,
      angle: atan2(end.x - before.x, before.z - end.z)
    };
    this.road = this.createRoad(config.id);
    this.sidewalks = this.createSidewalks(config.id);
    this.parks = [];
    this.buildings = this.createBuildings(config.profile);
    // Placas de memoria (history.js), a un lado de la calle.
    const history = HISTORY[config.id];
    this.milestones = (history ? history.milestones : []).map((m, i) => ({
      ...m,
      s: m.at * this.route.length,
      ...this.route.at(m.at * this.route.length,
        (i % 2 === 0 ? 1 : -1) * (World.SIDEWALK_END - 14)),
      side: i % 2 === 0 ? 1 : -1,
      read: false
    }));
    this.landmarks = (config.landmarks || []).map((landmark) => ({
      ...landmark,
      s: landmark.s * this.route.length,
      ...this.route.at(landmark.s * this.route.length,
        landmark.side * (World.SIDEWALK_END - 22))
    }));
    this.trees = this.createTrees();
    this.streetlights = this.createStreetlights();
    this.stations = this.createStations();
    this.obstacles = this.createObstacles(config.obstacles);

    // Las carpas se alternan a los dos lados de la calle.
    this.shelters = config.shelters.map((fraction, i) =>
      this.route.at(fraction * this.route.length, i % 2 === 0 ? 95 : -95));
  }

  // Malla de la calle: dos vértices (izquierda y derecha) por cada
  // punto de la ruta, unidos con triángulos. u va de 0 a 1 de lado a
  // lado y v avanza con la ruta (sirve para pintar las líneas).
  // p5 guarda cada malla según su gid, por eso cada ruta tiene uno.
  createRoad(id) {
    const route = this.route;

    return new p5.Geometry(1, 1, function () {
      this.gid = "road-" + id;

      route.samples.forEach((sample, i) => {
        for (const side of [-1, 1]) {
          const p = route.at(sample.s, side * World.ROAD_HALF);
          this.vertices.push(createVector(p.x, 0, p.z));
          this.vertexNormals.push(createVector(0, -1, 0));
          this.uvs.push((side + 1) / 2, sample.s / 60);
        }

        if (i > 0) {
          const k = 2 * i;
          this.faces.push([k - 2, k - 1, k], [k - 1, k + 1, k]);
        }
      });
    });
  }

  // Andenes: una franja de baldosas un poco más alta que la calle, con
  // el sardinel (la cara vertical) mirando hacia el centro.
  createSidewalks(id) {
    const route = this.route;
    const { ROAD_HALF, SIDEWALK_END, CURB } = World;
    const tile = 17;

    return new p5.Geometry(1, 1, function () {
      this.gid = "sidewalks-" + id;

      for (const side of [-1, 1]) {
        const start = this.vertices.length;

        route.samples.forEach((sample, i) => {
          const inner = route.at(sample.s, side * ROAD_HALF);
          const outer = route.at(sample.s, side * SIDEWALK_END);
          const toCenter = createVector(
            -side * Math.cos(inner.angle), 0, -side * Math.sin(inner.angle));
          const v = sample.s / tile;

          // Sardinel: abajo y arriba.
          this.vertices.push(createVector(inner.x, 0, inner.z));
          this.vertices.push(createVector(inner.x, -CURB, inner.z));
          this.vertexNormals.push(toCenter, toCenter);
          this.uvs.push(0, v, 0.2, v);

          // Superficie del andén.
          this.vertices.push(createVector(inner.x, -CURB, inner.z));
          this.vertices.push(createVector(outer.x, -CURB, outer.z));
          this.vertexNormals.push(createVector(0, -1, 0), createVector(0, -1, 0));
          this.uvs.push(0, v, (SIDEWALK_END - ROAD_HALF) / tile, v);

          if (i > 0) {
            const k = start + 4 * i;
            const p = k - 4;
            this.faces.push([p, p + 1, k], [p + 1, k + 1, k]);
            this.faces.push([p + 2, p + 3, k + 2], [p + 3, k + 3, k + 2]);
          }
        });
      }
    });
  }

  // Fachadas seguidas a lado y lado, como cuadras de la ciudad. La
  // altura de cada una sale del perfil real (OSM) del tramo que le
  // corresponde; donde hay parque se ponen árboles y donde no hay nada,
  // un muro bajo. w es el ancho hacia adentro de la manzana y d, el
  // frente sobre la calle.
  createBuildings(profile) {
    const buildings = [];
    const route = this.route;
    const end = route.length - World.PLAZA_RADIUS - 100;
    const realLength = route.length / profile.scale;

    for (const side of [-1, 1]) {
      const values = side > 0 ? profile.right : profile.left;
      let s = random(0, 40);

      while (s < end) {
        const d = random(110, 190);
        // Lo más alto del tramo real que cubre esta fachada.
        const from = floor(s / profile.scale / profile.bin);
        const to = floor((s + d) / profile.scale / profile.bin);
        const slice = values.slice(from, to + 1);
        const value = slice.length ? max(slice) : 0;
        const park = slice.length > 0 && slice.every((v) => v <= 0) &&
          slice.includes(-1);

        const historic = realLength - (s / profile.scale) < World.HISTORIC;
        const palette = World.PALETTES[historic ? "colonial" : this.config.city] ||
          World.PALETTES.Bogotá;
        const w = 150;
        const place = route.at(s + d / 2, side * (World.SIDEWALK_END + w / 2));

        // En las curvas cerradas, lo que cae sobre la calle se quita.
        if (route.nearest(place).dist < World.SIDEWALK_END + 30) {
          s += d + random(4, 14);
          continue;
        }

        if (park) {
          this.parks.push({ ...place, side, d });
        } else {
          // Sin datos: un edificio bajo. Con datos: proporcional a la
          // altura real (un piso son unos 30 de alto en el juego).
          const real = value > 0 ? value : random(6, 10);
          buildings.push({
            ...place,
            side: side,
            w: w,
            h: constrain(50 + real * 9.5 + random(-8, 8), 70, 760),
            d: d,
            historic: historic,
            color: random(palette),
            // Material del muro: casas del centro y de Cali con pañete,
            // torres de concreto, el resto sobre todo de ladrillo.
            wall: historic || this.config.city === "Cali" ? "plaster" :
              (real > 30 ? "concrete" : random(["brick", "brick", "plaster"])),
            balconies: random() < 0.4,
            tank: !historic && random() < 0.45,
            tankX: random(-40, 40),
            tankZ: random(-30, 30),
            sign: random([[60, 70, 85], [180, 50, 45], [235, 190, 60],
              [40, 110, 160], [240, 240, 235]]),
            graffiti: random() < (historic ? 0.15 : 0.3) ?
              random([[220, 95, 65], [70, 145, 115], [225, 185, 70],
                [90, 110, 210]]) : undefined
          });
        }
        s += d + random(4, 14);
      }
    }

    return buildings;
  }

  // Postes, árboles y paraderos van sobre el andén.
  createStreetlights() {
    const lights = [];
    for (let s = 300; s < this.route.length - World.PLAZA_RADIUS; s += 420) {
      const side = lights.length % 2 === 0 ? 1 : -1;
      lights.push({ ...this.route.at(s, side * 150), side: side });
    }
    return lights;
  }

  createTrees() {
    const trees = [];
    for (let s = 520; s < this.route.length - World.PLAZA_RADIUS; s += 560) {
      const side = trees.length % 2 === 0 ? -1 : 1;
      trees.push(this.route.at(s, side * 152));
    }
    return trees;
  }

  createStations() {
    const stations = [];
    for (let s = 1250; s < this.route.length - World.PLAZA_RADIUS; s += 2300) {
      const side = stations.length % 2 === 0 ? 1 : -1;
      stations.push(this.route.at(s, side * 155));
    }
    return stations;
  }

  createObstacles(configs = []) {
    return configs.map((config) => ({
      ...this.route.at(config.at * this.route.length, config.lateral),
      s: config.at * this.route.length,
      lateral: config.lateral,
      width: config.width,
      height: config.height,
      depth: config.depth,
      color: config.color
    }));
  }

  // Normal horizontal a la cara del edificio donde chocó el proyectil.
  projectileNormal(pos) {
    for (const building of this.buildings) {
      if (pos.y < -building.h || pos.y > 0) {
        continue;
      }

      const dx = pos.x - building.x;
      const dz = pos.z - building.z;
      const cos = Math.cos(building.angle);
      const sin = Math.sin(building.angle);
      const x = cos * dx + sin * dz;
      const z = -sin * dx + cos * dz;

      if (Math.abs(x) > building.w / 2 || Math.abs(z) > building.d / 2) {
        continue;
      }

      const toX = building.w / 2 - Math.abs(x);
      const toZ = building.d / 2 - Math.abs(z);
      if (toX < toZ) {
        const side = x < 0 ? -1 : 1;
        return { x: cos * side, z: sin * side };
      }

      const side = z < 0 ? -1 : 1;
      return { x: -sin * side, z: cos * side };
    }
    return undefined;
  }

  // Mantiene un círculo dentro de la calle o de la plaza.
  resolve(pos, radius, jumpHeight = 0) {
    const road = this.route.nearest(pos);
    const roadExtra = road.dist - (World.HALF_WIDTH - radius);

    const plazaDist = Physics.groundDist(pos, this.plaza);
    const plazaExtra = plazaDist - (World.PLAZA_RADIUS - radius);

    if (roadExtra > 0 && plazaExtra > 0) {
      // Está afuera: vuelve a la zona que tenga más cerca.
      const [center, dist, extra] = roadExtra < plazaExtra ?
        [road, road.dist, roadExtra] :
        [this.plaza, plazaDist, plazaExtra];
      pos.x += (center.x - pos.x) / dist * extra;
      pos.z += (center.z - pos.z) / dist * extra;
    }

    for (const obstacle of this.obstacles) {
      if (jumpHeight >= obstacle.height + 5) {
        continue;
      }

      const dx = pos.x - obstacle.x;
      const dz = pos.z - obstacle.z;
      const cos = Math.cos(obstacle.angle);
      const sin = Math.sin(obstacle.angle);
      const localX = cos * dx + sin * dz;
      const localZ = -sin * dx + cos * dz;
      const closestX = constrain(localX, -obstacle.width / 2, obstacle.width / 2);
      const closestZ = constrain(localZ, -obstacle.depth / 2, obstacle.depth / 2);
      let pushX = localX - closestX;
      let pushZ = localZ - closestZ;
      const distance = Math.hypot(pushX, pushZ);

      if (distance >= radius) {
        continue;
      }

      if (distance > 0) {
        const scale = (radius - distance) / distance;
        pushX *= scale;
        pushZ *= scale;
      } else if (obstacle.width / 2 - Math.abs(localX) <
          obstacle.depth / 2 - Math.abs(localZ)) {
        pushX = (localX < 0 ? -1 : 1) *
          (radius + obstacle.width / 2 - Math.abs(localX));
      } else {
        pushZ = (localZ < 0 ? -1 : 1) *
          (radius + obstacle.depth / 2 - Math.abs(localZ));
      }

      pos.x += cos * pushX - sin * pushZ;
      pos.z += sin * pushX + cos * pushZ;
    }
  }

  inShelter(pos) {
    return this.shelters.some((shelter) =>
      Physics.groundDist(pos, shelter) < World.SHELTER_RADIUS);
  }

  draw() {
    // Desde el sol, el piso, la calle y los andenes no tapan nada.
    if (!Shaders.shadowPass) {
      this.drawGround();
      Shaders.material([92, 94, 100], {
        pattern: Shaders.ROAD, tex: "asphalt", texRepeat: [1.2, 0.3]
      });
      model(this.road);
      Shaders.material([190, 182, 170], { tex: "paving", texRepeat: 0.35 });
      model(this.sidewalks);
    }

    // Si la cámara quedó dentro de un edificio (curvas cerradas), ese
    // edificio no se dibuja para que no tape todo.
    const eye = game.view.eye;
    for (const b of this.buildings) {
      if (game.canSee(b, 200) && (game.view.all || !this.contains(b, eye, 6))) {
        this.drawBuilding(b);
      }
    }

    for (const tree of this.trees) {
      if (game.canSee(tree, 100)) {
        this.drawTree(tree);
      }
    }

    for (const park of this.parks) {
      if (game.canSee(park, 200)) {
        this.drawPark(park);
      }
    }

    for (const landmark of this.landmarks) {
      if (game.canSee(landmark, 80)) {
        this.drawLandmark(landmark);
      }
    }

    for (const milestone of this.milestones) {
      if (game.canSee(milestone, 80)) {
        this.drawMilestone(milestone);
      }
    }

    for (const light of this.streetlights) {
      if (game.canSee(light, 180)) {
        const arm = -light.side;
        this.drawBox(light, 0, 0, 5, 135, 5, [70, 72, 75]);
        this.drawBoxAt(light, arm * 15, -133, 0, 34, 4, 5, [70, 72, 75]);
        this.drawBoxAt(light, arm * 30, -130, 0, 12, 4, 12, [245, 220, 150]);
      }
    }

    for (const station of this.stations) {
      if (game.canSee(station, 120)) {
        this.drawStation(station);
      }
    }

    for (const obstacle of this.obstacles) {
      if (game.canSee(obstacle, 100)) {
        this.drawObstacle(obstacle);
      }
    }

    for (const shelter of this.shelters) {
      if (game.canSee(shelter, 100)) {
        this.drawShelter(shelter);
      }
    }

    if (game.canSee(this.plaza, 800)) {
      this.drawPlaza();
    }

  }

  // Un piso que sigue al jugador, debajo de la calle.
  drawGround() {
    push();
    translate(game.player.pos.x, 6, game.player.pos.z);
    Shaders.material([112, 122, 100]);
    box(5000, 4, 5000);
    pop();
  }

  // Fachada con ventanas, primer piso de locales y grafiti opcional.
  drawBuilding(b) {
    push();
    translate(b.x, 0, b.z);
    rotateY(-b.angle);

    // Muro: textura (pañete, ladrillo o concreto) teñida, ventanas y
    // suciedad abajo. Las casas coloniales tienen menos ventanas y más
    // grandes.
    push();
    translate(0, -b.h / 2, 0);
    const repeat = b.historic ? [b.d / 60, b.h / 58] : [b.d / 40, b.h / 42];
    Shaders.material(b.color, {
      pattern: Shaders.WINDOWS, repeat: repeat,
      tex: b.wall, texRepeat: [b.d / 120, b.h / 120], dirt: true
    });
    box(b.w, b.h, b.d);
    pop();

    // Detalles (cornisa, balcones, locales, tanque...) en un solo modelo.
    // En calidad baja, solo los cercanos.
    const far = Render.low() && !game.view.all &&
      Physics.groundDist(b, game.view.eye) > 650;
    if (!far) {
      if (b.details === undefined) {
        b.details = World.buildDetails(b);
      }
      Shaders.material([255, 255, 255]);
      model(b.details);
    }
    pop();
  }

  // Arma una sola vez los detalles de un edificio con buildGeometry():
  // cada parte guarda su color, y se dibujan todos con un solo model().
  // La calle queda hacia -side en x local; la altura es -y.
  static buildDetails(b) {
    const out = -b.side;
    const face = out * (b.w / 2);
    const dark = b.color.map((c) => c * 0.5);
    const trim = b.color.map((c) => min(255, c * 1.12 + 18));

    return buildGeometry(() => {
      const part = (x, y, z, w, h, d, rgb) => {
        push();
        translate(x, y, z);
        fill(rgb[0], rgb[1], rgb[2]);
        box(w, h, d);
        pop();
      };

      // Primer piso: locales con vitrina y aviso.
      part(face + out * 2, -17, 0, 6, 34, b.d - 8, dark);
      part(face + out * 5.2, -18, 0, 0.5, 20, b.d * 0.6, [60, 80, 95]);
      part(face + out * 4, -40, 0, 4, 9, b.d * 0.7, b.sign);

      if (b.historic && b.h < 280) {
        // Alero de teja y balcón de madera, como en La Candelaria.
        part(0, -b.h - 3, 0, b.w + 12, 7, b.d + 8, [165, 80, 55]);
        part(out * 8, -b.h - 8, 0, 4, 6, b.d + 8, [120, 70, 45]);
        part(face + out * 7, -76, 0, 14, 3, b.d * 0.5, [105, 65, 40]);
        part(face + out * 13, -84, 0, 2, 14, b.d * 0.5, [105, 65, 40]);
        for (let z = -b.d * 0.24; z <= b.d * 0.24; z += 8) {
          part(face + out * 13, -84, z, 2.5, 14, 1.5, [90, 55, 35]);
        }
      } else {
        // Cornisa y franjas cada pocos pisos.
        part(0, -b.h - 3, 0, b.w + 8, 6, b.d + 8, trim);
        for (let y = -132; y > -b.h + 30; y -= 126) {
          part(face + out * 1, y, 0, 3, 3, b.d + 2, trim);
        }
        // Balcones en algunos edificios.
        if (b.balconies) {
          let count = 0;
          for (let y = -98; y > -b.h + 40 && count < 5; y -= 84) {
            part(face + out * 6, y, 0, 12, 3, b.d * 0.5, [150, 150, 150]);
            part(face + out * 11.5, y - 5, 0, 1.5, 9, b.d * 0.5, [55, 58, 62]);
            count++;
          }
        }
      }

      // Tanque de agua en la azotea (típico en Bogotá).
      if (b.tank) {
        push();
        translate(b.tankX, -b.h - 12, b.tankZ);
        fill(70, 75, 80);
        cylinder(9, 18, 10, 1);
        translate(0, 13, 0);
        fill(110, 110, 110);
        box(16, 8, 16);
        pop();
      }

      if (b.graffiti !== undefined) {
        part(face + out * 1.5, -72, 0, 2, 30, b.d * 0.45, b.graffiti);
      }
    });
  }

  // Caja apoyada en el piso. 'place' es {x, z, angle}; (x, z) es la
  // posición de la caja respecto a ese lugar.
  drawBox(place, x, z, w, h, d, rgb) {
    push();
    translate(place.x, 0, place.z);
    rotateY(-place.angle);
    translate(x, -h / 2, z);
    Shaders.material(rgb);
    box(w, h, d);
    pop();
  }

  // Caja cuyo centro está a la altura y (negativa hacia arriba).
  drawBoxAt(place, x, y, z, w, h, d, rgb) {
    push();
    translate(place.x, 0, place.z);
    rotateY(-place.angle);
    translate(x, y, z);
    Shaders.material(rgb);
    box(w, h, d);
    pop();
  }

  drawShelter(shelter) {
    for (const x of [-45, 45]) {
      for (const z of [-45, 45]) {
        this.drawBox(shelter, x, z, 4, 70, 4, [230, 230, 230]);
      }
    }

    push();
    translate(shelter.x, -72, shelter.z);
    rotateY(-shelter.angle);
    Shaders.material([45, 130, 190]);
    box(105, 5, 105);
    pop();
  }

  drawTree(tree) {
    this.drawBox(tree, 0, 0, 8, 95, 8, [105, 75, 50]);
    push();
    translate(tree.x, -120, tree.z);
    Shaders.material([65, 125, 75]);
    sphere(30, 10, 8);
    translate(8, 14, 4);
    Shaders.material([80, 140, 80]);
    sphere(22, 8, 6);
    pop();
  }

  // Zona verde (parque real): pasto y árboles en vez de edificios.
  drawPark(park) {
    push();
    translate(park.x, -1.5, park.z);
    rotateY(-park.angle);
    Shaders.material([96, 140, 82], { pattern: Shaders.GRASS, repeat: 4 });
    box(150, 3, park.d);
    pop();
    for (const z of [-park.d / 3, park.d / 3]) {
      const tree = { x: 0, z: 0, angle: park.angle };
      const p = this.offset(park, park.side * 20, z);
      tree.x = p.x;
      tree.z = p.z;
      this.drawTree(tree);
    }
  }

  // Si el punto pos {x, z} está dentro de la base del edificio b
  // (agrandada en 'margin').
  contains(b, pos, margin = 0) {
    const dx = pos.x - b.x;
    const dz = pos.z - b.z;
    const c = Math.cos(b.angle);
    const s = Math.sin(b.angle);
    return Math.abs(c * dx + s * dz) < b.w / 2 + margin &&
      Math.abs(-s * dx + c * dz) < b.d / 2 + margin;
  }

  // Un punto a (x, z) en las coordenadas locales de 'place'.
  offset(place, x, z) {
    const c = Math.cos(place.angle);
    const s = Math.sin(place.angle);
    return { x: place.x + c * x - s * z, z: place.z + s * x + c * z };
  }

  // Lugar conocido (museo, iglesia, teatro...): un tótem con una franja
  // amarilla. Su nombre aparece en el HUD al pasar (ver ui.js).
  drawLandmark(landmark) {
    this.drawBox(landmark, 0, 0, 10, 70, 10, [40, 40, 45]);
    this.drawBoxAt(landmark, 0, -62, 0, 12, 10, 12, [245, 197, 24]);
  }

  // Placa de memoria: un panel tipo afiche (papel claro, borde rojo)
  // de cara a la calle.
  drawMilestone(m) {
    const face = -m.side;
    this.drawBox(m, 0, 0, 4, 60, 4, [40, 40, 45]);
    this.drawBoxAt(m, face * 3, -82, 0, 3, 52, 62, [214, 52, 44]);
    this.drawBoxAt(m, face * 5, -82, 0, 2, 44, 54, [243, 234, 216]);
    this.drawBoxAt(m, face * 6.5, -92, 0, 1, 6, 40, [20, 17, 15]);
    this.drawBoxAt(m, face * 6.5, -78, 0, 1, 4, 34, [120, 110, 100]);
  }

  // El lugar conocido más cercano por el que se está pasando.
  landmarkNear(s) {
    return this.landmarks.find((landmark) => abs(landmark.s - s) < 160);
  }

  drawStation(station) {
    this.drawBox(station, 0, 0, 110, 5, 50, [115, 115, 120]);
    this.drawBox(station, 0, 0, 125, 5, 60, [185, 45, 45]);
    for (const x of [-55, 55]) {
      this.drawBox(station, x, 0, 5, 45, 5, [70, 75, 80]);
    }
  }

  drawObstacle(obstacle) {
    this.drawBox(obstacle, 0, 0, obstacle.width,
      obstacle.height, obstacle.depth, obstacle.color);
    push();
    translate(obstacle.x, 0, obstacle.z);
    rotateY(-obstacle.angle);
    translate(0, -obstacle.height * 0.25, 0);
    Shaders.material([240, 205, 95]);
    box(obstacle.width * 0.78, 5, obstacle.depth + 2);
    pop();

    for (const x of [-obstacle.width * 0.3, obstacle.width * 0.3]) {
      push();
      translate(obstacle.x, 0, obstacle.z);
      rotateY(-obstacle.angle);
      translate(x, -obstacle.height / 2, 0);
      Shaders.material([45, 50, 55]);
      box(7, obstacle.height - 8, obstacle.depth + 4);
      pop();
    }
  }

  // La plaza de llegada de cada ciudad. "Adelante" (local -z) es hacia
  // donde llega la ruta.
  drawPlaza() {
    const p = this.plaza;

    push();
    translate(p.x, -0.5, p.z);
    Shaders.material([175, 165, 150], { pattern: Shaders.TILES, repeat: 14 });
    cylinder(World.PLAZA_RADIUS, 1, 40, 1);
    translate(0, -1, 0);
    Shaders.material([70, 190, 115], { unlit: true, alpha: 150 });
    cylinder(World.GOAL_RADIUS, 1, 32, 1);
    pop();

    if (this.config.plaza === "luces") {
      this.drawLuces(p);
    } else if (this.config.plaza === "sanfrancisco") {
      this.drawSanFrancisco(p);
    } else {
      this.drawBolivar(p);
    }
  }

  // Plaza de Bolívar (Bogotá): la Catedral Primada al fondo, el
  // Capitolio a un lado, el Palacio Liévano al otro y la estatua de
  // Bolívar en el centro.
  drawBolivar(p) {
    const stone = [205, 190, 160];
    const white = [232, 228, 218];

    // Estatua.
    this.drawBox(p, 0, 0, 24, 40, 24, [215, 210, 200]);
    this.drawBoxAt(p, 0, -58, 0, 9, 36, 9, [75, 90, 80]);

    // Catedral: fachada con dos torres y cúpulas.
    this.drawBox(p, 0, -470, 380, 190, 110, stone);
    for (const x of [-150, 150]) {
      this.drawBox(p, x, -470, 80, 320, 120, stone);
      push();
      const top = this.offset(p, x, -470);
      translate(top.x, -340, top.z);
      Shaders.material([120, 140, 130]);
      sphere(34, 12, 8);
      pop();
    }
    this.drawBoxAt(p, 0, -150, -414, 70, 110, 4, [90, 70, 55]);

    // Capitolio Nacional: largo, con columnas.
    this.drawBox(p, -470, 0, 110, 150, 520, white);
    for (let z = -220; z <= 220; z += 40) {
      this.drawBox(p, -406, z, 12, 120, 12, [245, 243, 236]);
    }
    // Palacio Liévano (Alcaldía).
    this.drawBox(p, 470, 0, 110, 170, 480, [225, 205, 160]);
  }

  // Parque de las Luces (Medellín): un bosque de postes de luz altos,
  // con los edificios Vásquez y Carré al fondo.
  drawLuces(p) {
    for (let x = -280; x <= 280; x += 70) {
      for (let z = -280; z <= 280; z += 70) {
        if (Math.hypot(x, z) > 320 || Math.hypot(x, z) < 110) {
          continue;
        }
        const pole = this.offset(p, x, z);
        push();
        translate(pole.x, -150, pole.z);
        Shaders.material([235, 238, 240]);
        box(5, 300, 5);
        translate(0, -152, 0);
        Shaders.material([255, 244, 200], { unlit: true });
        box(14, 6, 14);
        pop();
      }
    }
    const brick = [178, 92, 66];
    this.drawBox(p, -150, -470, 230, 230, 120, brick);
    this.drawBox(p, 150, -470, 230, 230, 120, [232, 226, 210]);
    // Biblioteca EPM, a un lado.
    this.drawBox(p, 460, 0, 120, 160, 300, [150, 155, 160]);
  }

  // Plazoleta de San Francisco (Cali): la iglesia con su torre mudéjar
  // de ladrillo y el edificio de la Gobernación.
  drawSanFrancisco(p) {
    const white = [240, 236, 226];
    this.drawBox(p, 0, -470, 300, 180, 120, white);
    this.drawBoxAt(p, 0, -150, -408, 60, 100, 4, [110, 80, 55]);

    // Torre mudéjar.
    push();
    const tower = this.offset(p, 210, -440);
    translate(tower.x, -160, tower.z);
    rotateY(-p.angle);
    Shaders.material([180, 90, 60], { pattern: Shaders.BRICK, repeat: [2, 8] });
    box(60, 320, 60);
    translate(0, -175, 0);
    Shaders.material([170, 80, 55]);
    cone(40, 50, 4, 1);
    pop();

    // Gobernación: una torre alta.
    this.drawBox(p, -470, 0, 140, 620, 200, [205, 210, 215]);
    // Palmas.
    for (const [x, z] of [[-200, 200], [200, 200], [-250, -150], [250, -150]]) {
      const palm = this.offset(p, x, z);
      push();
      translate(palm.x, -90, palm.z);
      Shaders.material([120, 95, 70]);
      box(7, 180, 7);
      translate(0, -95, 0);
      Shaders.material([70, 140, 70]);
      sphere(28, 8, 4);
      pop();
    }
  }
}

function createWorld(config) {
  return new World(config);
}
