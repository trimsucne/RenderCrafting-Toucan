// Diálogo con los líderes: el comandante del ESMAD (casco blanco) y el
// líder de los encapuchados (bandera roja y negra). Un rombo amarillo
// sobre la cabeza indica que se puede hablar con él (tecla E).
//
// Cada líder escucha una sola vez. La probabilidad de que salga bien
// depende de lo que se diga, de la emoción y del tamaño de la marcha.

const Dialog = {
  // Distancia para poder hablar.
  RADIUS: 80,

  OPTIONS: {
    esmad: {
      title: "Comandante del ESMAD",
      intro: "El comandante levanta la mano. La línea espera.",
      choices: [
        {
          text: "Somos una marcha pacífica. El Artículo 37 nos protege: " +
            "déjennos pasar.",
          base: 0.5
        },
        {
          text: "Pasamos por el carril libre, sin detenernos y sin tirar nada.",
          base: 0.4,
          // Más creíble si los capuchos ya se calmaron.
          calmBonus: 0.3
        },
        { text: "¡Abran paso o los pasamos por encima!", base: 0.08 }
      ],
      success: "El comandante habla por radio. La línea se corre hacia el " +
        "andén y abre un carril. Por un rato no lanzan nada.",
      failure: "«Circulen.» El comandante no cede y la línea se pone más " +
        "tensa: van a lanzar más seguido."
    },
    capuchos: {
      title: "Líder de los encapuchados",
      intro: "El líder baja la bandera y te mira.",
      choices: [
        {
          text: "Esta marcha es pacífica. Si tiran piedras, nos atacan a todos.",
          base: 0.55
        },
        {
          text: "Quítense la capucha y marchen con nosotros.",
          base: 0.35,
          joins: true
        },
        { text: "¡Lárguense de aquí!", base: 0.12 }
      ],
      success: "Se miran entre ellos y se retiran hacia el andén. " +
        "No van a tirar más piedras.",
      joined: "Se quitan la capucha y se unen a la marcha. Los demás se " +
        "retiran hacia el andén.",
      failure: "No les gusta. Van a tirar piedras con más fuerza."
    }
  },

  // El líder más cercano con quien todavía se puede hablar.
  nearest() {
    let best;
    let bestDist = Dialog.RADIUS;
    for (const leader of game.crowd.leaders()) {
      const d = Physics.groundDist(leader.pos, game.player.pos);
      if (!leader.talked && d < bestDist) {
        best = leader;
        bestDist = d;
      }
    }
    return best;
  },

  chance(leader, choice) {
    const { player, crowd } = game;
    const size = crowd.active().length / game.marchStart;
    let chance = choice.base +
      0.3 * (player.emotion / Player.MAX_EMOTION - 0.5) +
      0.2 * (size - 0.6);
    if (choice.calmBonus && leader.clash.capuchosCalm) {
      chance += choice.calmBonus;
    }
    chance += Custom.perk("dialog");
    return constrain(chance, 0.05, 0.95);
  },

  describe(chance) {
    if (chance >= 0.6) {
      return "Probabilidad alta";
    }
    return chance >= 0.35 ? "Probabilidad media" : "Probabilidad baja";
  },

  // Aplica lo que pasó. Devuelve el texto del resultado.
  resolve(leader, choice) {
    const clash = leader.clash;
    const options = Dialog.OPTIONS[leader.role];
    const ok = random() < Dialog.chance(leader, choice);
    leader.talked = true;

    if (leader.role === "esmad") {
      if (ok) {
        clash.open = true;
        clash.truce = Clash.TRUCE;
        clash.anger = 0;
      } else {
        clash.anger = 1;
        clash.nextLaunch = min(clash.nextLaunch, 0.8);
      }
      return { ok: ok, text: ok ? options.success : options.failure };
    }

    if (!ok) {
      clash.capuchosAngry = true;
      return { ok: false, text: options.failure };
    }
    clash.capuchosCalm = true;
    clash.anger = max(0, clash.anger - 0.5);
    if (choice.joins) {
      // Tres de ellos (no el líder) se unen a la marcha.
      const joining = clash.encapuchados
        .filter((p) => !p.isLeader)
        .sort((a, b) => Physics.groundDist(a.pos, game.player.pos) -
          Physics.groundDist(b.pos, game.player.pos))
        .slice(0, 3);
      for (const person of joining) {
        game.crowd.recruit(person.pos);
      }
      clash.encapuchados = clash.encapuchados.filter(
        (p) => !joining.includes(p));
      return { ok: true, text: options.joined };
    }
    return { ok: true, text: options.success };
  }
};

// Estado de diálogo: pausa la partida y muestra las opciones.
class DialogState {
  name = "talk";

  // leader: con quién se habla. paused: el PlayState al que se vuelve.
  constructor(leader, paused) {
    this.leader = leader;
    this.paused = paused;
    this.result = undefined;
  }

  enter() {
    CameraControl.release();
    Tutorial.hide();
    const options = Dialog.OPTIONS[this.leader.role];

    showScreen({
      kicker: "Diálogo",
      title: options.title,
      text: options.intro,
      buttons: [
        ...options.choices.map((choice, i) => ({
          label: `${i + 1}. ${choice.text}`,
          note: Dialog.describe(Dialog.chance(this.leader, choice)),
          primary: i === 0,
          plain: true,
          onClick: () => this.choose(choice)
        })),
        { label: "Mejor no", note: "ESC", onClick: () => startPlaying("RESUME") }
      ]
    });
  }

  choose(choice) {
    const result = Dialog.resolve(this.leader, choice);
    showScreen({
      kicker: result.ok ? "Salió bien" : "Salió mal",
      title: Dialog.OPTIONS[this.leader.role].title,
      text: result.text,
      buttons: [{ label: "Seguir marchando", primary: true,
        onClick: () => startPlaying("RESUME") }]
    });
  }

  draw() {
    game.draw();
  }

  keyPressed(key) {
    const choices = Dialog.OPTIONS[this.leader.role].choices;
    const number = Number(key);
    if (!this.leader.talked && number >= 1 && number <= choices.length) {
      this.choose(choices[number - 1]);
    } else if (key === "Escape") {
      startPlaying("RESUME");
    }
  }
}


// Piloto automático para probar que los niveles se pueden pasar
// (abrir con ?bot en la dirección). Camina por el lado libre, se aleja
// de los círculos de aviso, espera a la marcha, usa el plástico y el
// megáfono (con la tecla M). No dialoga ni hace trampa.
const Bot = {
  active: new URLSearchParams(window.location.search).has("bot"),

  // Dirección en la que camina {x, z} (o sin moverse).
  steer(player) {
    const route = game.world.route;
    const { s } = player.place;
    CameraControl.yaw = route.at(s).angle;

    // Plástico: se saca con lluvia y se guarda con sol.
    const rain = game.weather.rain;
    if ((rain > 0.2 && !game.tarp.on) || (rain < 0.03 && game.tarp.on)) {
      game.tarp.toggle();
    }

    // Espera a la marcha si se quedó atrás.
    const active = game.crowd.active();
    const behind = active.length === 0 ? 0 :
      active.reduce((sum, m) => sum + s - route.nearest(m.pos).s, 0) /
      active.length;
    if (behind > 230) {
      return { x: 0, z: 0 };
    }

    // Lado libre: el de aquí si hay un enfrentamiento u obstáculo cerca,
    // si no, el de más adelante. Lejos de donde va a caer algo.
    const crowd = game.crowd;
    let lateral = crowd.freeLateral(s + 40, crowd.freeLateral(s, 0));
    if (lateral === 0) {
      lateral = crowd.freeLateral(s + 140, 0);
    }
    for (const p of game.projectiles) {
      if (p.style.warn > 0) {
        const near = route.nearest(p.target);
        if (abs(near.s - s) < 200 && abs(near.lateral - lateral) < p.style.warn + 20) {
          lateral = near.lateral > 0 ?
            near.lateral - p.style.warn - 30 : near.lateral + p.style.warn + 30;
        }
      }
    }
    lateral = constrain(lateral, -World.HALF_WIDTH + 20, World.HALF_WIDTH - 20);

    const target = route.at(s + 90, lateral);
    return { x: target.x - player.pos.x, z: target.z - player.pos.z };
  }
};
