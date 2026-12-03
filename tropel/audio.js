// Audio: el cántico, los estallidos y el micrófono.
//
// El megáfono se carga gritando al micrófono: entre más fuerte (más
// decibeles), más rápido. Sin micrófono, mantener M lo carga despacio.
// Lleno, suena "¡Se vive, se siente, Colombia está presente!" y la marcha se anima.
// El navegador solo deja usar el micrófono con https o localhost, y
// después de un clic (botón "Activar micrófono").

const Sound = {
  ctx: undefined,
  chant: undefined,

  // Los navegadores no dejan sonar nada hasta que el usuario hace clic
  // o presiona una tecla; se llama en esos momentos.
  unlock() {
    if (Sound.ctx === undefined) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (Context === undefined) {
        return;
      }
      Sound.ctx = new Context();
      Sound.chant = new Audio("aud/se_vive_se_siente.mp3");
      Sound.chant.volume = 0.9;
    }
    if (Sound.ctx.state === "suspended") {
      Sound.ctx.resume();
    }
  },

  playChant() {
    if (Sound.chant === undefined) {
      return;
    }
    Sound.chant.currentTime = 0;
    Sound.chant.play().catch(() => {});
  },

  stopChant() {
    if (Sound.chant !== undefined) {
      Sound.chant.pause();
    }
  },

  pauseChant() {
    if (Sound.chant !== undefined && !Sound.chant.paused) {
      Sound.chant.pause();
      Sound.chantPaused = true;
    }
  },

  resumeChant() {
    if (Sound.chantPaused && Sound.chant !== undefined) {
      Sound.chant.play().catch(() => {});
    }
    Sound.chantPaused = false;
  },

  // Estallido de una papabomba: ruido blanco con un filtro que se va
  // cerrando. Suena más bajo entre más lejos.
  bang(pos) {
    const ctx = Sound.ctx;
    if (ctx === undefined || ctx.state !== "running") {
      return;
    }
    const d = Physics.groundDist(pos, game.player.pos);
    const volume = constrain(1 - d / 1100, 0.05, 1) * 0.8;
    const length = 0.6;

    const buffer = ctx.createBuffer(1, ctx.sampleRate * length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 3);
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(6000, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(200, ctx.currentTime + length);
    const gain = ctx.createGain();
    gain.gain.value = volume;

    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
  }
};


// Micrófono: mide el volumen (en decibeles respecto al máximo, dBFS:
// 0 es el máximo y el silencio está cerca de -100).
const Mic = {
  enabled: false,
  error: undefined,
  analyser: undefined,
  data: undefined,

  async enable() {
    Sound.unlock();
    if (Mic.enabled) {
      return true;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false
        }
      });
      const source = Sound.ctx.createMediaStreamSource(stream);
      Mic.analyser = Sound.ctx.createAnalyser();
      Mic.analyser.fftSize = 1024;
      Mic.data = new Float32Array(Mic.analyser.fftSize);
      source.connect(Mic.analyser);
      Mic.enabled = true;
      Mic.error = undefined;
    } catch (error) {
      Mic.error = error.name === "NotAllowedError" ?
        "Permiso denegado" : "No hay micrófono";
    }
    return Mic.enabled;
  },

  // Volumen actual en dBFS (RMS de la señal).
  level() {
    if (!Mic.enabled) {
      return -100;
    }
    Mic.analyser.getFloatTimeDomainData(Mic.data);
    let sum = 0;
    for (const sample of Mic.data) {
      sum += sample * sample;
    }
    const rms = Math.sqrt(sum / Mic.data.length);
    return 20 * Math.log10(rms + 1e-8);
  },

  // Volumen de 0 a 100 %: -60 dBFS (casi silencio) es 0 % y 0 dBFS (el
  // máximo del micrófono) es 100 %. Hablar fuerte cerca del micrófono
  // da un 50 %; gritar, un 80 %.
  percent() {
    return constrain(map(Mic.level(), -60, 0, 0, 100), 0, 100);
  },

  status() {
    if (Mic.enabled) {
      return "Micrófono activo";
    }
    return Mic.error ||
      (Touch.enabled ? "Usa el botón Megáfono" : "Usa la tecla M");
  }
};


// Megáfono de la partida: carga y cántico.
class Megaphone {
  // Desde qué volumen carga (VALID, en %) y hasta cuál mejora (MAX):
  // al 50 % carga despacio y al 80 % lo más rápido; más fuerte ya no
  // carga más (no hace falta forzar la voz). Carga por segundo:
  static VALID = 50;
  static MAX = 80;
  static SLOW_RATE = 8;
  static FAST_RATE = 34;

  // Carga por segundo manteniendo M.
  static KEY_RATE = 6;
  static KEY_M = 77;

  // Lo que dura el cántico (el audio), en segundos.
  static DURATION = 9.2;

  constructor() {
    this.charge = 0;
    this.chantTime = 0;
    this.level = -100;
  }

  chanting() {
    return this.chantTime > 0;
  }

  // Carga por segundo con un volumen de 'percent' (0 a 100).
  static rate(percent) {
    if (percent < Megaphone.VALID) {
      return 0;
    }
    return map(min(percent, Megaphone.MAX), Megaphone.VALID, Megaphone.MAX,
      Megaphone.SLOW_RATE, Megaphone.FAST_RATE);
  }

  update(dt) {
    this.level = Mic.percent();
    this.chantTime = max(0, this.chantTime - dt);
    if (this.chanting()) {
      return;
    }

    let gain = Megaphone.rate(this.level);
    if (keyIsDown(Megaphone.KEY_M) || Bot.active || Touch.megaphone) {
      gain += Megaphone.KEY_RATE;
    }
    this.charge = min(100, this.charge + gain * dt);

    if (this.charge >= 100) {
      this.start();
    }
  }

  // ¡Se vive, se siente, Colombia está presente! Anima a todos y trae de vuelta a quienes se
  // estaban yendo (ver chantEffect() en manager.js).
  start() {
    this.charge = 0;
    this.chantTime = Megaphone.DURATION;
    Sound.playChant();
    chantEffect();
    showBanner("¡Se vive, se siente, Colombia está presente!");
  }
}


// Pantalla para probar el micrófono: muestra el volumen en vivo y si
// alcanza para cargar el megáfono.
class MicTestState {
  name = "mic";

  enter() {
    const panel = document.createElement("div");
    panel.className = "mictest";
    panel.innerHTML = `
      <div class="mic-meter">
        <div class="mic-fill"></div>
        <span class="mic-mark" style="left: ${Megaphone.VALID}%"><b>${Megaphone.VALID} %</b>&nbsp;carga</span>
        <span class="mic-mark" style="left: ${Megaphone.MAX}%"><b>${Megaphone.MAX} %</b>&nbsp;máximo</span>
      </div>
      <p class="mic-reading"><strong class="mic-value">0 %</strong> <span class="mic-verdict"></span></p>
      <p class="mic-hint">Habla o grita «¡Se vive, se siente, Colombia está presente!». Desde el
      ${Megaphone.VALID} % el megáfono empieza a cargar, y entre más
      emoción, más rápido, hasta el ${Megaphone.MAX} %. Más fuerte ya no
      ayuda: no hace falta forzar la voz.</p>`;
    this.panel = panel;
    this.peak = 0;

    showScreen({
      kicker: Mic.status(),
      title: "Probar micrófono",
      content: panel,
      buttons: [
        Mic.enabled ?
          { label: "Micrófono activo", disabled: true, onClick: () => {} } :
          { label: "Activar micrófono", primary: true,
            onClick: () => Mic.enable().then(() => this.enter()) },
        { label: "Volver", primary: Mic.enabled, onClick: () => state.change("MENU") }
      ]
    });
  }

  draw() {
    drawBackdrop();
    const percent = Mic.percent();
    // El pico baja despacio para que se alcance a leer.
    this.peak = max(percent, this.peak - min(deltaTime, 50) * 0.04);
    const panel = this.panel;
    panel.querySelector(".mic-fill").style.width = `${this.peak}%`;
    panel.querySelector(".mic-value").textContent = `${round(this.peak)} %`;
    let verdict = "Muy bajo: todavía no carga.";
    let level = "low";
    if (!Mic.enabled) {
      verdict = "Activa el micrófono para medir.";
    } else if (this.peak >= Megaphone.MAX) {
      verdict = "¡Al máximo! Carga lo más rápido posible.";
      level = "max";
    } else if (this.peak >= Megaphone.VALID) {
      verdict = "Válido: carga. Más emoción, más rápido.";
      level = "ok";
    }
    panel.querySelector(".mic-verdict").textContent = verdict;
    panel.dataset.level = level;
  }

  keyPressed(key) {
  }
}
