// Diálogo con los líderes: el comandante del ESMAD (casco blanco) y el
// líder de los encapuchados (bandera roja y negra). Un rombo amarillo
// sobre la cabeza indica que se puede hablar con él (tecla E).
//
// Cada líder escucha una sola vez. Cada frase tiene su recompensa (se
// muestra antes de elegir) y su probabilidad, que depende de lo que se
// diga, de la emoción y del tamaño de la marcha.

const Dialog = {
  // Distancia para poder hablar.
  RADIUS: 80,

  // Cuánto duran los efectos (segundos).
  SHIELD_TIME: 45,       // Resistencia al gas.
  SHORT_TRUCE: 12,

  // Cada frase: lo que se dice (say), lo que se gana si sale bien
  // (gain, se muestra antes de elegir), la probabilidad base y lo que
  // se cuenta después (result). Los efectos están en resolve().
  OPTIONS: {
    esmad: {
      title: "Comandante del ESMAD",
      intro: "El comandante levanta la mano y la línea espera. Si no le " +
        "convences, la línea se pone tensa y lanza más seguido.",
      choices: [
        {
          id: "peace",
          say: "Somos una marcha pacífica. El Artículo 37 nos protege: " +
            "déjennos pasar.",
          gain: "Abren un carril y no lanzan nada por 25 s.",
          base: 0.5,
          headline: "Abren paso",
          result: "El comandante habla por radio. La línea se corre hacia " +
            "el andén y abre un carril."
        },
        {
          id: "lane",
          say: "Pasamos por el carril libre, sin detenernos y sin tirar nada.",
          gain: "Abren un carril y la marcha resiste mejor los gases " +
            "durante 45 s.",
          extra: "Más fácil si ya calmaste a los encapuchados.",
          base: 0.4,
          calmBonus: 0.3,
          headline: "Trato hecho",
          result: "«Sin detenerse.» La línea se abre un poco y, si lanzan, " +
            "apuntan lejos de la marcha."
        },
        {
          id: "threat",
          say: "¡Abran paso o los pasamos por encima!",
          gain: "Retroceden y la marcha se crece: +30 de emoción y " +
            "paciencia para todos.",
          base: 0.1,
          headline: "Retroceden",
          result: "Nadie lo esperaba: la línea da un paso atrás y la " +
            "marcha estalla en aplausos."
        }
      ],
      failure: "«Circulen.» El comandante no cede y la línea se pone más " +
        "tensa.",
      failureGain: "El ESMAD lanza más seguido."
    },
    capuchos: {
      title: "Líder de los encapuchados",
      intro: "El líder baja la bandera y te mira. Si no te escucha, van a " +
        "tirar piedras con más fuerza.",
      choices: [
        {
          id: "peace",
          say: "Esta marcha es pacífica. Si tiran piedras, nos atacan a " +
            "todos.",
          gain: "Dejan de tirar piedras y el ESMAD se calma: lanza menos.",
          base: 0.55,
          headline: "Se retiran",
          result: "Se miran entre ellos y se retiran hacia el andén."
        },
        {
          id: "join",
          say: "Quítense la capucha y marchen con nosotros.",
          gain: "Tres se unen a la marcha y todos ganan +25 de emoción.",
          base: 0.35,
          headline: "Se unen a la marcha",
          result: "Se quitan la capucha y se unen a la marcha entre " +
            "aplausos. Los demás se retiran hacia el andén."
        },
        {
          id: "leave",
          say: "¡Lárguense de aquí!",
          gain: "Se van y el ESMAD baja la guardia: 12 s sin gases.",
          base: 0.12,
          headline: "Se van",
          result: "Se van sin decir nada. Al otro lado, el ESMAD baja los " +
            "escudos un momento."
        }
      ],
      failure: "No les gusta lo que dices.",
      failureGain: "Tiran piedras más seguido."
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

  // Posibilidad en palabras y en puntos (1 a 3).
  odds(chance) {
    if (chance >= 0.6) {
      return { word: "alta", dots: 3 };
    }
    return chance >= 0.35 ? { word: "media", dots: 2 } : { word: "baja", dots: 1 };
  },

  // Sube emoción y paciencia de todos.
  cheer(amount) {
    const player = game.player;
    player.emotion = min(Player.MAX_EMOTION, player.emotion + amount);
    for (const marcher of game.crowd.active()) {
      marcher.patience = min(Marcher.MAX_PATIENCE, marcher.patience + amount);
    }
  },

  // Aplica lo que pasó. Devuelve { ok, headline, text, gains }.
  resolve(leader, choice) {
    const clash = leader.clash;
    const options = Dialog.OPTIONS[leader.role];
    const ok = random() < Dialog.chance(leader, choice);
    leader.talked = true;

    if (!ok) {
      if (leader.role === "esmad") {
        clash.anger = 1;
        clash.nextLaunch = min(clash.nextLaunch, 0.8);
      } else {
        clash.capuchosAngry = true;
      }
      return { ok: false, headline: "No funcionó", text: options.failure,
        gains: [options.failureGain] };
    }

    const result = { ok: true, headline: choice.headline, text: choice.result,
      gains: [choice.gain] };

    if (leader.role === "esmad") {
      clash.open = true;
      clash.anger = 0;
      if (choice.id === "peace") {
        clash.truce = Clash.TRUCE;
      } else if (choice.id === "lane") {
        clash.truce = Dialog.SHORT_TRUCE;
        game.shield = Dialog.SHIELD_TIME;
      } else {
        Dialog.cheer(30);
      }
      return result;
    }

    clash.capuchosCalm = true;
    clash.anger = max(0, clash.anger - 0.5);
    if (choice.id === "join") {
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
      Dialog.cheer(25);
    } else if (choice.id === "leave") {
      clash.truce = max(clash.truce, Dialog.SHORT_TRUCE);
      clash.anger = 0;
    }
    return result;
  }
};

// Estado de diálogo: pausa la partida y muestra las opciones como
// tarjetas: lo que dices, lo que ganas si sale bien y qué tan probable es.
class DialogState {
  name = "talk";

  // leader: con quién se habla. paused: el PlayState al que se vuelve.
  constructor(leader, paused) {
    this.leader = leader;
    this.paused = paused;
  }

  enter() {
    CameraControl.release();
    Tutorial.hide();
    const options = Dialog.OPTIONS[this.leader.role];

    const list = document.createElement("div");
    list.className = "talk-options";
    options.choices.forEach((choice, i) => {
      const odds = Dialog.odds(Dialog.chance(this.leader, choice));
      const card = document.createElement("button");
      card.type = "button";
      card.className = "talk-option";
      card.innerHTML = `
        <span class="talk-key">${i + 1}</span>
        <span class="talk-say"></span>
        <span class="talk-gain"><b>Si sale bien:</b> <span></span></span>
        <span class="talk-odds" data-dots="${odds.dots}">
          <i></i><i></i><i></i> Posibilidad ${odds.word}
        </span>`;
      card.querySelector(".talk-say").textContent = `«${choice.say}»`;
      card.querySelector(".talk-gain span").textContent =
        choice.gain + (choice.extra ? ` ${choice.extra}` : "");
      card.addEventListener("click", (event) => {
        event.stopPropagation();
        this.choose(choice);
      });
      list.append(card);
    });

    showScreen({
      kicker: "Diálogo",
      title: options.title,
      text: options.intro,
      content: list,
      compact: true,
      buttons: [{ label: "Mejor no", note: Touch.enabled ? "" : "ESC",
        onClick: () => startPlaying("RESUME") }]
    });
  }

  choose(choice) {
    if (this.leader.talked) {
      return;
    }
    const result = Dialog.resolve(this.leader, choice);
    const gains = document.createElement("ul");
    gains.className = "gains";
    gains.dataset.ok = result.ok ? "yes" : "no";
    for (const gain of result.gains) {
      const item = document.createElement("li");
      item.textContent = gain;
      gains.append(item);
    }
    showScreen({
      kicker: result.ok ? "¡Salió bien!" : "Salió mal",
      title: result.headline,
      text: result.text,
      content: gains,
      compact: true,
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
