// Render: calidad gráfica, sombras del sol y posprocesado.
//
// Calidad (se elige en el menú y se guarda en el navegador):
//   alta:  sombras proyectadas (shadow map) + posprocesado
//   media: posprocesado, sin sombras proyectadas (sombras difusas)
//   baja:  nada extra y menos píxeles (para equipos lentos y celulares)
//
// Sombras: se dibuja la escena una vez desde el sol (cámara ortográfica
// que sigue al jugador) en un framebuffer de profundidad. En la pasada
// normal, el shader compara la profundidad de cada punto con ese mapa:
// si algo lo tapa, el punto queda en sombra.
//
// Posprocesado (filter): suaviza bordes (FXAA), un brillo suave en lo
// muy iluminado, color tipo cine, viñeta y visión borrosa en el gas.

const Render = {
  QUALITIES: ["alta", "media", "baja"],
  LABELS: { alta: "Alta", media: "Media", baja: "Baja" },

  // Medio lado del área con sombras (alrededor del jugador) y
  // resolución del mapa de sombras.
  SHADOW_RADIUS: 700,
  SHADOW_SIZE: 2048,

  quality: "alta",
  sceneFB: undefined,
  shadowFB: undefined,
  post: undefined,
  depth: undefined,
  light: undefined,

  setup() {
    Render.quality = Store.get("quality", Render.defaultQuality());
    Render.post = createShader(postVert, postFrag);
    Render.depth = createShader(depthVert, depthFrag);
    Render.apply();
  },

  // En celulares se empieza en baja.
  defaultQuality() {
    const touch = window.matchMedia && matchMedia("(pointer: coarse)").matches;
    return touch ? "baja" : "alta";
  },

  setQuality(quality) {
    Render.quality = quality;
    Store.set("quality", quality);
    Render.apply();
  },

  apply() {
    pixelDensity(Render.quality === "baja" ? 1 : min(2, displayDensity()));
    if (Render.quality !== "baja" && Render.sceneFB === undefined) {
      // Toma el tamaño del canvas y lo sigue si cambia.
      Render.sceneFB = createFramebuffer({ depth: true });
    }
    if (Render.quality === "alta" && Render.shadowFB === undefined) {
      Render.shadowFB = createFramebuffer({
        width: Render.SHADOW_SIZE,
        height: Render.SHADOW_SIZE,
        density: 1,
        depth: true,
        depthFormat: FLOAT,
        textureFiltering: NEAREST
      });
    }
  },

  shadows() {
    return Render.quality === "alta";
  },

  // En calidad baja se dibuja menos (niebla más cerca, menos gotas, sin
  // detalles lejanos).
  low() {
    return Render.quality === "baja";
  },

  // Si el juego va lento varios segundos seguidos, baja la calidad un
  // nivel (y avisa). Se llama en cada frame de la partida.
  monitor() {
    const now = millis();
    if (Render.watch === undefined) {
      Render.watch = { start: now, frames: 0 };
    }
    Render.watch.frames++;
    const elapsed = now - Render.watch.start;
    if (elapsed < 4000) {
      return;
    }
    const fps = Render.watch.frames * 1000 / elapsed;
    Render.watch = { start: now, frames: 0 };
    if (fps < Render.MIN_FPS && Render.quality !== "baja") {
      const next = Render.QUALITIES[Render.QUALITIES.indexOf(Render.quality) + 1];
      Render.setQuality(next);
      showToast(`Calidad ${Render.LABELS[next]} para que vaya fluido`);
    }
  },

  // Cuadros por segundo por debajo de los cuales se baja la calidad.
  MIN_FPS: 24,

  // Dibuja desde el sol lo que proyecta sombra. center: alrededor de
  // dónde (el jugador). toLight: dirección hacia el sol. drawCasters():
  // dibuja la escena (los materiales se ignoran en esta pasada).
  shadowPass(center, toLight, drawCasters) {
    if (!Render.shadows()) {
      Render.light = undefined;
      return;
    }
    const fb = Render.shadowFB;
    const r = Render.SHADOW_RADIUS;
    const dir = createVector(...toLight).normalize();
    const eye = p5.Vector.add(center, p5.Vector.mult(dir, 2000));

    fb.begin();
    clear();
    ortho(-r, r, -r, r, 100, 4000);
    // Si el sol está casi encima, otro "arriba" evita una cámara rota.
    const up = abs(dir.y) > 0.95 ? [0, 0, 1] : [0, 1, 0];
    camera(eye.x, eye.y, eye.z, center.x, center.y, center.z, ...up);
    const renderer = p5.instance._renderer;
    Render.light = {
      projection: renderer.uPMatrix.copy().mat4,
      view: renderer.uViewMatrix.copy().mat4
    };

    shader(Render.depth);
    noStroke();
    Shaders.shadowPass = true;
    drawCasters();
    Shaders.shadowPass = false;
    fb.end();
  },

  // Uniforms de sombra para el shader de la escena.
  bindShadows(sh) {
    if (Render.light === undefined) {
      sh.setUniform("uShadowOn", 0);
      return;
    }
    sh.setUniform("uShadowOn", 1);
    sh.setUniform("uShadowMap", Render.shadowFB.depth);
    sh.setUniform("uLightP", Render.light.projection);
    sh.setUniform("uLightV", Render.light.view);
    sh.setUniform("uShadowTexel", 1 / Render.SHADOW_SIZE);
  },

  // La escena se dibuja en un framebuffer para poder procesarla después.
  beginScene() {
    if (Render.quality !== "baja") {
      Render.sceneFB.begin();
    }
  },

  // Al final del frame: la imagen pasa por el shader de posprocesado y
  // se dibuja en el canvas como un rectángulo que lo cubre todo.
  endScene(gas) {
    if (Render.quality === "baja") {
      return;
    }
    Render.sceneFB.end();
    clear();
    shader(Render.post);
    Render.post.setUniform("tex0", Render.sceneFB.color);
    Render.post.setUniform("texelSize", [1 / width, 1 / height]);
    Render.post.setUniform("uGas", gas);
    noStroke();
    plane(1, 1);
  }
};

// Pasada de sombras: solo importa la profundidad.
const depthVert = `
  precision highp float;
  attribute vec3 aPosition;
  uniform mat4 uModelViewMatrix;
  uniform mat4 uProjectionMatrix;
  void main() {
    gl_Position = uProjectionMatrix * uModelViewMatrix * vec4(aPosition, 1.0);
  }
`;

const depthFrag = `
  precision highp float;
  void main() {
    gl_FragColor = vec4(1.0);
  }
`;

// Rectángulo que cubre la pantalla (plane(1, 1) va de -0,5 a 0,5).
const postVert = `
  precision highp float;
  attribute vec3 aPosition;
  varying vec2 vTexCoord;
  void main() {
    vTexCoord = vec2(aPosition.x + 0.5, 0.5 - aPosition.y);
    gl_Position = vec4(aPosition.xy * 2.0, 0.0, 1.0);
  }
`;

// Posprocesado sobre la imagen ya dibujada (tex0).
const postFrag = `
  precision highp float;
  varying vec2 vTexCoord;
  uniform sampler2D tex0;
  uniform vec2 texelSize;
  uniform float uGas;

  float luma(vec3 c) {
    return dot(c, vec3(0.299, 0.587, 0.114));
  }

  // FXAA simplificado: donde hay un borde marcado, mezcla a lo largo
  // del borde para quitar los "serruchos".
  vec3 fxaa(vec2 uv) {
    vec3 rgbM = texture2D(tex0, uv).rgb;
    float lNW = luma(texture2D(tex0, uv + vec2(-1.0, -1.0) * texelSize).rgb);
    float lNE = luma(texture2D(tex0, uv + vec2(1.0, -1.0) * texelSize).rgb);
    float lSW = luma(texture2D(tex0, uv + vec2(-1.0, 1.0) * texelSize).rgb);
    float lSE = luma(texture2D(tex0, uv + vec2(1.0, 1.0) * texelSize).rgb);
    float lM = luma(rgbM);
    float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
    float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
    if (lMax - lMin < max(0.04, lMax * 0.12)) {
      return rgbM;
    }
    vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
    float reduce = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);
    float rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + reduce);
    dir = clamp(dir * rcp, -8.0, 8.0) * texelSize;
    vec3 a = 0.5 * (texture2D(tex0, uv - dir / 6.0).rgb +
                    texture2D(tex0, uv + dir / 6.0).rgb);
    vec3 b = a * 0.5 + 0.25 * (texture2D(tex0, uv - dir * 0.5).rgb +
                               texture2D(tex0, uv + dir * 0.5).rgb);
    float lB = luma(b);
    return (lB < lMin || lB > lMax) ? a : b;
  }

  void main() {
    vec2 uv = vTexCoord;
    vec3 color = fxaa(uv);

    // Brillo suave: lo muy claro (cielo, luces, destellos) se riega un
    // poco alrededor.
    vec3 glow = vec3(0.0);
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.785398;
      vec2 offset = vec2(cos(a), sin(a)) * texelSize * 9.0;
      vec3 s = texture2D(tex0, uv + offset).rgb;
      glow += max(s - 0.8, 0.0);
    }
    color += glow * 0.12;

    // Gas: la vista se emborrona hacia los bordes.
    if (uGas > 0.01) {
      vec3 blur = vec3(0.0);
      for (int i = 0; i < 8; i++) {
        float a = float(i) * 0.785398;
        blur += texture2D(tex0, uv + vec2(cos(a), sin(a)) * texelSize * 6.0).rgb;
      }
      float edge = smoothstep(0.15, 0.7, distance(uv, vec2(0.5)));
      color = mix(color, blur / 8.0, uGas * (0.4 + 0.6 * edge));
    }

    // Color: un poco más de contraste y saturación, sombras frías y
    // luces cálidas.
    float l = luma(color);
    color = mix(vec3(l), color, 1.1);
    color = (color - 0.5) * 1.06 + 0.5;
    color += vec3(0.02, 0.01, -0.01) * smoothstep(0.5, 1.0, l);
    color += vec3(-0.01, 0.0, 0.015) * (1.0 - smoothstep(0.0, 0.4, l));

    // Viñeta.
    float v = smoothstep(0.95, 0.35, distance(uv, vec2(0.5)) * 1.1);
    color *= mix(0.82, 1.0, v);

    gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
  }
`;
