// Reglas: emoción, marcha, choques, victoria y derrota.

const RULES = {
  // Cambios en la emoción del jugador, por segundo.
  GAS: -22,
  TANQUETA: -30,
  RAIN: -4,
  RUN: -3,
  REST: 1.5,                     // Si no llueve ni está corriendo.
  SHELTER: 12,
  HEAT: -7,                      // Plástico puesto con sol.

  // Golpes de una vez (no por segundo).
  PAPABOMBA: -12,
  STONE: -6,
  CHANT: 15,
  LOSS: -4,                      // Cada persona que se va.

  // Cambios en la paciencia de los marchantes, por segundo.
  MARCHER_GAS: -40,
  MARCHER_TANQUETA: -80,
  MARCHER_RAIN: -6,              // Con aguacero completo.
  MARCHER_HEAT: -6,
  MARCHER_REST: 8,
  MARCHER_PAPABOMBA: -30,        // De una vez.
  MARCHER_STONE: -25,            // De una vez.
  MARCHER_CHANT: 30,             // De una vez.

  // Con el cántico, el gas afecta menos a la marcha.
  CHANT_GAS: 0.5,
  // Con la resistencia al gas (tras dialogar con el ESMAD).
  SHIELD_GAS: 0.4
};

// Aplica las reglas de un frame.
// Devuelve "WIN", "DIE" o undefined si la partida sigue.
function applyRules(dt) {
  game.elapsed += dt;
  resolveContacts(dt);
  game.player.updatePlace();
  updateEmotion(dt);
  updateMarch(dt);

  const active = game.crowd.active().length;
  const distance = max(0, game.player.place.s - game.scoreDistance);
  game.scoreDistance = max(game.scoreDistance, game.player.place.s);
  game.score += distance * 0.25 + active * dt;

  if (game.player.emotion <= 0 ||
      active < game.crowd.minimum) {
    return "DIE";
  }
  if (hasArrived()) {
    game.score = max(0, floor(game.score + game.player.emotion * 10 +
      active * 100 - game.elapsed * 2));
    return "WIN";
  }
  return undefined;
}

// El ESMAD y la tanqueta no dejan pasar al jugador ni a la marcha.
function resolveContacts(dt) {
  const player = game.player;
  const esmad = game.crowd.clashes.flatMap((clash) => clash.esmad);

  for (const person of [player, ...game.crowd.marchers]) {
    for (const agent of esmad) {
      Physics.pushOutOfCircle(person.pos, agent.pos, 2 * Person.RADIUS);
    }

    for (const vehicle of game.vehicles) {
      const hit = Physics.pushOutOfCircle(
        person.pos, vehicle.pos, Person.RADIUS + Tanqueta.RADIUS);

      if (hit && person === player) {
        player.emotion += RULES.TANQUETA * dt;
      } else if (hit) {
        person.patience += RULES.MARCHER_TANQUETA * dt;
      }
    }

    for (const vehicle of game.vehicles) {
      for (const drop of vehicle.spray) {
        if (drop.pos.y > -65) {
          Physics.pushOutOfCircle(person.pos, drop.pos, Person.RADIUS + 5);
        }
      }
    }

  }

  // Primero se separan los marchantes y después se acomoda a todos
  // dentro de la calle (una sola vez por persona).
  const marchers = game.crowd.active();
  for (let i = 0; i < marchers.length; i++) {
    for (let j = i + 1; j < marchers.length; j++) {
      Physics.separateCircles(
        marchers[i].pos, marchers[j].pos, 2 * Person.RADIUS);
    }
  }
  for (const person of [player, ...game.crowd.marchers]) {
    game.world.resolve(person.pos, Person.RADIUS, person.hop || 0);
  }
}

// Varias nubes juntas hacen el mismo daño que una.
function inGas(pos) {
  return game.clouds.some((cloud) => cloud.contains(pos));
}

function updateEmotion(dt) {
  const player = game.player;
  const rain = game.weather.rain;
  const covered = game.tarp.covering();
  let change = 0;

  // Debajo del plástico no llueve, pero con sol da calor.
  if (game.world.inShelter(player.pos)) {
    change += RULES.SHELTER;
  } else if (rain > 0 && !covered) {
    change += RULES.RAIN * rain;
  } else if (game.tarp.hot()) {
    change += RULES.HEAT;
  } else if (!player.running && rain === 0) {
    change += RULES.REST;
  }

  if (player.running) {
    change += RULES.RUN;
  }
  if (inGas(player.pos)) {
    change += RULES.GAS * (player.hasMask ? 0.65 : 1) *
      (game.shield > 0 ? RULES.SHIELD_GAS : 1);
  }

  if (change < 0) {
    change *= 1 - Custom.perk("resilience");
  }
  player.emotion = constrain(
    player.emotion + change * dt, 0, Player.MAX_EMOTION);
}

// Quien se queda sin paciencia se va de la marcha.
function updateMarch(dt) {
  const rain = game.weather.rain;
  const tarp = game.tarp;

  for (const marcher of game.crowd.active()) {
    const underTarp = tarp.covering() && tarp.slotOf(marcher) !== undefined;
    let change = RULES.MARCHER_REST * (1 + Custom.perk("rest"));
    if (inGas(marcher.pos)) {
      change = RULES.MARCHER_GAS *
        (game.megaphone.chanting() ? RULES.CHANT_GAS : 1) *
        (game.shield > 0 ? RULES.SHIELD_GAS : 1);
    } else if (rain > 0.1 && !underTarp) {
      change = RULES.MARCHER_RAIN * rain;
    } else if (underTarp && tarp.hot()) {
      change = RULES.MARCHER_HEAT;
    }

    marcher.patience = min(
      marcher.patience + change * dt, Marcher.MAX_PATIENCE);
    // Ver que alguien se va le baja la emoción al jugador.
    if (marcher.patience <= 0) {
      marcher.leaving = true;
      game.player.emotion = max(0, game.player.emotion +
        RULES.LOSS * (1 - Custom.perk("resilience")));
    }
  }
}

// Hay que llegar al centro de la plaza con suficientes personas.
function hasArrived() {
  const plaza = game.world.plaza;
  const arrived = game.crowd.active().filter((marcher) =>
    Physics.groundDist(marcher.pos, plaza) < World.PLAZA_RADIUS);

  return Physics.groundDist(game.player.pos, plaza) < World.GOAL_RADIUS &&
    arrived.length >= game.crowd.minimum;
}

// Papabomba: aturde al jugador y dispersa a quien esté cerca. El
// destello se ve desde lejos (game.flash, ver ui.js).
function applyBlast(pos) {
  const player = game.player;
  const d = Physics.groundDist(player.pos, pos);
  game.flash = max(game.flash, constrain(1 - d / 500, 0, 1));

  if (d < Blast.RADIUS) {
    player.emotion = max(0, player.emotion +
      RULES.PAPABOMBA * (1 - Custom.perk("resilience")));
    player.stun = 1.6;
  }

  for (const marcher of game.crowd.active()) {
    const dx = marcher.pos.x - pos.x;
    const dz = marcher.pos.z - pos.z;
    const dm = Math.hypot(dx, dz);
    if (dm < Blast.RADIUS) {
      marcher.patience += RULES.MARCHER_PAPABOMBA;
      // Salen corriendo hacia afuera.
      const push = (Blast.RADIUS - dm + 25) / max(dm, 1);
      marcher.pos.x += dx * push;
      marcher.pos.z += dz * push;
    }
  }
}

// Piedra de los encapuchados que cae sobre la marcha.
function applyStone(pos) {
  const radius = 32;
  if (Physics.groundDist(game.player.pos, pos) < radius) {
    game.player.emotion = max(0, game.player.emotion +
      RULES.STONE * (1 - Custom.perk("resilience")));
  }
  for (const marcher of game.crowd.active()) {
    if (Physics.groundDist(marcher.pos, pos) < radius) {
      marcher.patience += RULES.MARCHER_STONE;
    }
  }
}

// Cántico del megáfono: sube la emoción, la paciencia, y quienes se
// estaban yendo (y no van muy lejos) vuelven.
function chantEffect() {
  const player = game.player;
  const bonus = Custom.perk("chant");
  player.emotion = min(Player.MAX_EMOTION, player.emotion + RULES.CHANT + bonus);
  for (const marcher of game.crowd.marchers) {
    if (marcher.leaving &&
        Physics.groundDist(marcher.pos, player.pos) < 600) {
      marcher.comeBack();
    }
    marcher.patience = min(Marcher.MAX_PATIENCE,
      marcher.patience + RULES.MARCHER_CHANT + bonus);
  }
}
