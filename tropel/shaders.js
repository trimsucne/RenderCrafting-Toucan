// Shaders: iluminación, niebla, cielo y texturas procedurales.
//
// Todo el juego se dibuja con un solo shader. Desde cualquier draw():
//   Shaders.material([r, g, b]);               // color liso, 0 a 255
//   Shaders.material([r, g, b], { pattern: Shaders.TILES, repeat: 20 });
//   box(40);
//
// Importante: no usar lights() ni texture() de p5, porque p5 cambiaría
// este shader por el suyo. La luz se calcula aquí.
//
// Opciones de material():
//   pattern: patrón procedural
//   repeat: cuántas veces se repite (número o [en u, en v])
//   alpha: opacidad, 0 a 255      unlit: true para no calcular luz
//     (necesario en figuras sin normales, como beginShape())

class Shaders {
  // Patrones procedurales (uPattern en el fragment shader).
  static PLAIN = 0;
  static TILES = 1;
  static BRICK = 2;
  static GRASS = 3;
  static ASPHALT = 4;
  static WINDOWS = 5;
  static SKY = 6;
  static ROAD = 7;

  // Luces puntuales (las tanquetas).
  static MAX_POINTS = 2;

  static scene = undefined;

  // true mientras se dibuja desde el sol (ver render.js): los
  // materiales no importan.
  static shadowPass = false;

  // Texturas fotográficas CC0 (ambientCG), en img/tex. Se tiñen con el
  // color del material.
  static TEXTURES = ["plaster", "brick", "concrete", "asphalt", "paving"];
  static textures = {};

  static preload() {
    for (const name of Shaders.TEXTURES) {
      Shaders.textures[name] = loadImage(`img/tex/${name}.jpg`);
    }
  }

  static setup() {
    Shaders.scene = createShader(sceneVert, sceneFrag);
    for (const image of Object.values(Shaders.textures)) {
      Shaders.prepareTexture(image);
    }
  }

  // Que la textura se repita y tenga mipmaps (versiones más pequeñas
  // para lo lejano; sin ellas, de lejos "titila").
  static prepareTexture(image) {
    const renderer = p5.instance._renderer;
    const gl = renderer.GL;
    const texture = renderer.getTexture(image);
    texture.setWrapMode(REPEAT, REPEAT);
    gl.bindTexture(gl.TEXTURE_2D, texture.glTex);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.bindTexture(gl.TEXTURE_2D, null);
  }

  // Se llama una vez por frame, después de camera().
  // eye y target son los mismos puntos que recibió la cámara.
  static begin(eye, target, env) {
    const sh = Shaders.scene;
    shader(sh);
    noStroke();

    // Las normales están en el espacio de la cámara, así que las
    // direcciones también se pasan a ese espacio.
    const zAxis = p5.Vector.sub(eye, target).normalize();
    const xAxis = createVector(0, 1, 0).cross(zAxis).normalize();
    const yAxis = zAxis.cross(xAxis);
    const toView = (v) => [xAxis.dot(v), yAxis.dot(v), zAxis.dot(v)];

    sh.setUniform("uToLight", toView(createVector(...env.toLight).normalize()));
    sh.setUniform("uUp", toView(createVector(0, -1, 0)));
    sh.setUniform("uAmbient", env.ambient);
    sh.setUniform("uFogColor", env.sky.map((c) => c / 255));
    sh.setUniform("uSkyTop", env.skyTop.map((c) => c / 255));
    sh.setUniform("uFogNear", env.fogNear);
    sh.setUniform("uFogFar", env.fogFar);
    sh.setUniform("uWetness", env.wetness);
    sh.setUniform("uGas", env.gas || 0);
    Render.bindShadows(sh);

    // Una luz puntual sobre cada tanqueta.
    const positions = [];
    const strengths = [];
    for (let i = 0; i < Shaders.MAX_POINTS; i++) {
      const vehicle = game.vehicles[i];
      if (vehicle === undefined) {
        positions.push(0, 0, 0);
        strengths.push(0);
      } else {
        positions.push(...toView(createVector(vehicle.pos.x - eye.x,
          vehicle.pos.y - 85 - eye.y, vehicle.pos.z - eye.z)));
        strengths.push(0.7);
      }
    }
    sh.setUniform("uPointPos", positions);
    sh.setUniform("uPointStrength", strengths);
  }

  static material(rgb, options = {}) {
    if (Shaders.shadowPass) {
      return;
    }
    const {
      pattern = Shaders.PLAIN, repeat = 1, alpha = 255, unlit = false,
      tex = undefined, texRepeat = 1, dirt = false
    } = options;
    const pair = (v) => Array.isArray(v) ? v : [v, v];

    const sh = Shaders.scene;
    sh.setUniform("uPattern", pattern);
    sh.setUniform("uRepeat", pair(repeat));
    sh.setUniform("uUnlit", unlit ? 1 : 0);
    sh.setUniform("uTexOn", tex ? 1 : 0);
    if (tex) {
      sh.setUniform("uTex", Shaders.textures[tex]);
      sh.setUniform("uTexRepeat", pair(texRepeat));
    }
    sh.setUniform("uDirt", dirt ? 1 : 0);
    fill(rgb[0], rgb[1], rgb[2], alpha);
  }

  // Cielo con degradado: una esfera grande alrededor de la cámara. El
  // horizonte tiene el color de la niebla para que no se note el borde.
  static drawSky(eye) {
    if (Shaders.shadowPass) {
      return;
    }
    push();
    translate(eye.x, eye.y, eye.z);
    Shaders.material([255, 255, 255], { pattern: Shaders.SKY });
    sphere(Game.FAR * 0.8, 24, 12);
    pop();
  }

  // Sombra difusa en el piso, debajo de una persona o vehículo.
  // Con sombras proyectadas (calidad alta) no hace falta.
  static shadow(x, z, radius, strength = 1) {
    if (Shaders.shadowPass || Render.shadows()) {
      return;
    }
    push();
    translate(x, -0.6, z);
    Shaders.material([10, 12, 18], { alpha: 70 * strength, unlit: true });
    cylinder(radius, 0.2, 14, 1, false, false);
    pop();
  }
}

const sceneVert = `
  precision highp float;

  attribute vec3 aPosition;
  attribute vec3 aNormal;
  attribute vec2 aTexCoord;
  attribute vec4 aVertexColor;

  uniform mat4 uModelMatrix;
  uniform mat4 uModelViewMatrix;
  uniform mat4 uProjectionMatrix;
  uniform mat3 uNormalMatrix;
  uniform bool uUseVertexColor;
  uniform vec4 uMaterialColor;

  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec2 vTexCoord;
  varying vec4 vColor;

  void main() {
    vec4 viewPos = uModelViewMatrix * vec4(aPosition, 1.0);
    vViewPos = viewPos.xyz;
    vWorldPos = (uModelMatrix * vec4(aPosition, 1.0)).xyz;
    vWorldNormal = mat3(uModelMatrix) * aNormal;
    vNormal = uNormalMatrix * aNormal;
    vTexCoord = aTexCoord;
    // Modelos armados con buildGeometry() traen su color por vértice.
    vColor = uUseVertexColor ? aVertexColor : uMaterialColor;
    gl_Position = uProjectionMatrix * viewPos;
  }
`;

const sceneFrag = `
  precision highp float;

  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec2 vTexCoord;
  varying vec4 vColor;           // fill() o el color del vértice

  uniform sampler2D uShadowMap;
  uniform mat4 uLightP;
  uniform mat4 uLightV;
  uniform float uShadowOn;
  uniform float uShadowTexel;
  uniform sampler2D uTex;
  uniform float uTexOn;
  uniform vec2 uTexRepeat;
  uniform float uDirt;
  uniform vec3 uToLight;
  uniform vec3 uUp;
  uniform float uAmbient;
  uniform vec3 uFogColor;
  uniform vec3 uSkyTop;
  uniform float uFogNear;
  uniform float uFogFar;
  uniform float uPattern;
  uniform vec2 uRepeat;
  uniform float uUnlit;
  uniform float uWetness;
  uniform float uGas;
  uniform vec3 uPointPos[2];
  uniform float uPointStrength[2];

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  // Baldosas: oscurece las juntas de una cuadrícula.
  float tiles(vec2 uv) {
    vec2 cell = fract(uv);
    vec2 inside = step(vec2(0.04), cell);
    return mix(0.75, 1.0, inside.x * inside.y) *
      (0.94 + 0.06 * hash(floor(uv)));
  }

  float bricks(vec2 uv) {
    uv.y *= 2.0;
    uv.x += step(1.0, mod(floor(uv.y), 2.0)) * 0.5;
    vec2 cell = fract(uv);
    return mix(0.65, 1.0,
      step(0.035, cell.x) * step(0.06, cell.y));
  }

  float grass(vec2 uv) {
    return 0.86 + hash(floor(uv * 18.0)) * 0.14;
  }

  float asphalt(vec2 uv) {
    return 0.88 + hash(floor(uv * 45.0)) * 0.12;
  }

  // Fachada: ventanas en una cuadrícula, algunas con luz o cortinas.
  vec3 windows(vec2 uv, vec3 base) {
    vec2 cell = fract(uv);
    vec2 id = floor(uv);
    float frame = step(0.2, cell.x) * step(cell.x, 0.8) *
      step(0.22, cell.y) * step(cell.y, 0.78);
    float sill = step(0.78, cell.y) * step(cell.y, 0.84) *
      step(0.15, cell.x) * step(cell.x, 0.85);
    float h = hash(id);
    vec3 glass = mix(vec3(0.14, 0.18, 0.24), vec3(0.32, 0.38, 0.44), h);
    glass = mix(glass, vec3(0.85, 0.72, 0.45), step(0.9, h));
    vec3 wall = base * (0.92 + 0.08 * hash(id * 0.37));
    return mix(mix(wall, base * 1.15, sill), glass, frame);
  }

  // Calle: asfalto con línea central amarilla discontinua y bordes
  // blancos. u va de 0 (izquierda) a 1 (derecha); v avanza con la ruta.
  vec3 road(vec2 uv, vec3 base) {
    vec3 color = base * (0.88 + hash(floor(uv * vec2(60.0, 300.0))) * 0.12);
    float center = step(abs(uv.x - 0.5), 0.012) * step(fract(uv.y * 0.5), 0.5);
    float edge = step(abs(abs(uv.x - 0.5) - 0.46), 0.008);
    color = mix(color, vec3(0.93, 0.78, 0.3), center);
    return mix(color, vec3(0.9), edge * 0.85);
  }

  // 1 si el punto recibe sol, 0 si algo lo tapa (con bordes suaves:
  // promedio de 9 muestras, PCF).
  float sunlight(vec3 normal) {
    if (uShadowOn < 0.5) {
      return 1.0;
    }
    // Se corre un poco el punto hacia afuera para evitar "acné".
    vec3 pos = vWorldPos + normalize(vWorldNormal) * 1.5;
    vec4 clip = uLightP * uLightV * vec4(pos, 1.0);
    vec3 p = clip.xyz / clip.w * 0.5 + 0.5;
    if (p.x <= 0.0 || p.x >= 1.0 || p.y <= 0.0 || p.y >= 1.0 || p.z >= 1.0) {
      return 1.0;
    }
    float lit = 0.0;
    for (int x = -1; x <= 1; x++) {
      for (int y = -1; y <= 1; y++) {
        float depth = texture2D(uShadowMap, p.xy + vec2(x, y) * uShadowTexel).r;
        lit += p.z - 0.0015 > depth ? 0.0 : 1.0;
      }
    }
    // Hacia el borde del área de sombras se desvanecen.
    float fade = smoothstep(0.42, 0.5, max(abs(p.x - 0.5), abs(p.y - 0.5)));
    return mix(lit / 9.0, 1.0, fade);
  }

  void main() {
    vec3 base = vColor.rgb;
    vec2 uv = vTexCoord * uRepeat;

    // El cielo no recibe luz ni niebla.
    if (uPattern > 5.5 && uPattern < 6.5) {
      float t = clamp(dot(normalize(vViewPos), uUp), 0.0, 1.0);
      vec3 sky = mix(uFogColor, uSkyTop, pow(t, 0.55));
      gl_FragColor = vec4(mix(sky, vec3(0.55, 0.6, 0.45), uGas * 0.4), 1.0);
      return;
    }

    // Capa 1: textura fotográfica teñida con el color del material.
    if (uTexOn > 0.5) {
      base *= texture2D(uTex, vTexCoord * uTexRepeat).rgb * 1.25;
    }

    // Capa 2: el patrón (ventanas, líneas de la calle...).
    if (uPattern > 0.5 && uPattern < 1.5) {
      base *= tiles(uv);
    } else if (uPattern > 1.5 && uPattern < 2.5) {
      base *= bricks(uv);
    } else if (uPattern > 2.5 && uPattern < 3.5) {
      base *= grass(uv);
    } else if (uPattern > 3.5 && uPattern < 4.5) {
      base *= asphalt(uv);
    } else if (uPattern > 4.5 && uPattern < 5.5) {
      base = windows(uv, base);
    } else if (uPattern > 6.5) {
      base = road(uv, base);
    }

    // Capa 3: suciedad abajo en las fachadas (salpicaduras de la calle)
    // y un poco en el remate.
    if (uDirt > 0.5) {
      float low = smoothstep(0.0, -60.0, vWorldPos.y);
      base *= mix(0.72, 1.0, low);
      base *= 0.93 + 0.07 * hash(floor(vWorldPos.xz * 0.04));
    }

    // Capa 4: lo mojado se ve más oscuro.
    if (uUnlit < 0.5) {
      base *= 1.0 - 0.22 * uWetness;
    }

    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(-vViewPos);

    // Luz hemisférica: lo que mira al cielo recibe el color del cielo y
    // lo que mira al piso, un tono más cálido y oscuro.
    float up = dot(normal, uUp) * 0.5 + 0.5;
    vec3 hemi = mix(vec3(0.78, 0.72, 0.66), 0.55 + uSkyTop * 0.6, up);
    vec3 lit = base * uAmbient * hemi;

    // Sol: difusa (Lambert) y un brillo que crece con lo mojado.
    float diffuse = max(dot(normal, uToLight), 0.0);
    if (diffuse > 0.0) {
      diffuse *= sunlight(normal);
    }
    lit += base * (1.0 - uAmbient) * diffuse * vec3(1.0, 0.95, 0.86);
    vec3 halfwayDir = normalize(uToLight + viewDir);
    float specular = pow(max(dot(normal, halfwayDir), 0.0), 28.0);
    lit += vec3(specular * uWetness * 0.35) * (diffuse > 0.0 ? 1.0 : 0.3);

    // Luces de las tanquetas.
    for (int i = 0; i < 2; i++) {
      vec3 pointDelta = uPointPos[i] - vViewPos;
      float pointDistance = length(pointDelta);
      vec3 pointDir = pointDelta / max(pointDistance, 0.001);
      float pointDiffuse = max(dot(normal, pointDir), 0.0);
      float attenuation = 1.0 / (1.0 + pointDistance * pointDistance / 700000.0);
      lit += base * pointDiffuse * attenuation * uPointStrength[i] * 0.5;
      lit += vec3(pow(max(dot(normal, normalize(pointDir + viewDir)), 0.0), 20.0) *
        attenuation * uPointStrength[i] * 0.25);
    }

    if (uUnlit > 0.5) {
      lit = base;
    }

    // Niebla según la distancia a la cámara. El gas la vuelve amarillenta
    // y más cercana.
    float near = uFogNear * (1.0 - 0.5 * uGas);
    float far = uFogFar * (1.0 - 0.45 * uGas);
    float fog = smoothstep(near, far, length(vViewPos));
    vec3 fogColor = mix(uFogColor, vec3(0.78, 0.8, 0.66), uGas * 0.8);
    gl_FragColor = vec4(mix(lit, fogColor, fog), vColor.a);
  }
`;
