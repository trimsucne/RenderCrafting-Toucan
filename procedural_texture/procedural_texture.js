// Square simulation texture: the model's UV space is square, so a window-sized
// (non-square) buffer would stretch the pattern.
const SIMULATION_SIZE = 1024;
const SIMULATION_STEPS = 8;   // Gray-Scott iterations per frame

let simulationShader;
let phongShader;
let animalModel;
let frameA;
let frameB;
let feedSlider;
let killSlider;
let feedValue;
let killValue;
let simulationPaused = false;
let rotationEnabled = true;
let rotationAmount = 0;
let currentPalette = 0;
let mouseOverUI = false;

const palettes = [
  { name: "Frog", dark: [0.035, 0.16, 0.07], light: [0.55, 0.9, 0.18] },
  { name: "Ocean", dark: [0.015, 0.08, 0.24], light: [0.12, 0.82, 0.9] },
  { name: "Sunset", dark: [0.24, 0.025, 0.08], light: [1.0, 0.48, 0.08] }
];

function preload() {
  animalModel = loadModel("model.obj", true);
}

function setup() {
  pixelDensity(1);
  createCanvas(windowWidth, windowHeight, WEBGL);
  noStroke();

  // FLOAT is essential: the default 8-bit buffer rounds away the tiny per-step
  // changes of the reaction-diffusion equations and the pattern freezes.
  const framebufferOptions = {
    width: SIMULATION_SIZE,
    height: SIMULATION_SIZE,
    density: 1,
    depth: false,
    antialias: false,
    format: FLOAT,
    textureFiltering: LINEAR
  };
  frameA = createFramebuffer(framebufferOptions);
  frameB = createFramebuffer(framebufferOptions);

  simulationShader = createShader(simulationVert, simulationFrag);
  phongShader = createShader(phongVert, phongFrag);

  initializeSimulation();
  buildUI();
}

function draw() {
  background(13, 19, 25);
  if (!mouseOverUI) {
    orbitControl();
  }

  if (!simulationPaused) {
    for (let step = 0; step < SIMULATION_STEPS; step++) {
      updateSimulation();
    }
  }

  shader(phongShader);
  phongShader.setUniform("sTexture", frameA.color);
  phongShader.setUniform("uLightDir", [0.5, -0.6, 1.0]);
  phongShader.setUniform("uLightColor", [1.0, 0.96, 0.88]);
  phongShader.setUniform("uSpecularColor", [0.8, 0.85, 0.9]);
  phongShader.setUniform("uShininess", 28.0);
  phongShader.setUniform("uPaletteDark", palettes[currentPalette].dark);
  phongShader.setUniform("uPaletteLight", palettes[currentPalette].light);

  push();
  rotateX(PI);
  if (rotationEnabled) {
    rotationAmount += 0.004;
  }
  rotateY(rotationAmount);
  scale(min(width, height) * 0.003);
  model(animalModel);
  pop();

  resetShader();
}

function updateSimulation() {
  frameB.begin();
  shader(simulationShader);
  simulationShader.setUniform("uPreviousState", frameA.color);
  simulationShader.setUniform("uFeedRate", Number(feedSlider.value()));
  simulationShader.setUniform("uKillRate", Number(killSlider.value()));
  simulationShader.setUniform("uResolution", [frameA.width, frameA.height]);
  rect(-frameB.width / 2, -frameB.height / 2, frameB.width, frameB.height);
  frameB.end();

  const previous = frameA;
  frameA = frameB;
  frameB = previous;
}

function initializeSimulation() {
  // State is stored as R = A (substrate), G = B (catalyst).
  // A = 1 everywhere, B = 0 except for random seeds where B = 1.
  frameA.begin();
  clear();
  background(255, 0, 0);
  noStroke();
  fill(0, 255, 0);
  const seeds = 450;
  for (let i = 0; i < seeds; i++) {
    const x = random(-frameA.width / 2, frameA.width / 2);
    const y = random(-frameA.height / 2, frameA.height / 2);
    const size = random(6, 18);
    ellipse(x, y, size, size);
  }
  frameA.end();

  frameB.begin();
  clear();
  background(255, 0, 0);
  frameB.end();
}

function buildUI() {
  const ui = createDiv();
  ui.id("ui");
  ui.mouseOver(() => (mouseOverUI = true));
  ui.mouseOut(() => (mouseOverUI = false));

  feedSlider = createControl(ui, "Feed rate", 0.01, 0.08, 0.055, 0.001);
  feedValue = feedSlider.valueLabel;
  killSlider = createControl(ui, "Kill rate", 0.03, 0.075, 0.062, 0.001);
  killValue = killSlider.valueLabel;

  const presets = createDiv().parent(ui).addClass("control-row");
  createSpan("Patterns").parent(presets).addClass("label");
  [
    { label: "Spots", feed: 0.0367, kill: 0.0649 },
    { label: "Coral", feed: 0.055, kill: 0.062 },
    { label: "Waves", feed: 0.029, kill: 0.057 }
  ].forEach((preset) => {
    createButton(preset.label).parent(presets).mousePressed(() => {
      feedSlider.value(preset.feed);
      killSlider.value(preset.kill);
      refreshSliderValues();
      initializeSimulation();
    });
  });

  const paletteRow = createDiv().parent(ui).addClass("control-row");
  createSpan("Color").parent(paletteRow).addClass("label");
  palettes.forEach((palette, index) => {
    const button = createButton(palette.name).parent(paletteRow).addClass("palette-button");
    button.style("background", paletteCss(palette.light));
    button.style("color", paletteCss(palette.dark));
    button.mousePressed(() => {
      currentPalette = index;
      document.querySelectorAll(".palette-button").forEach((element, buttonIndex) => {
        element.classList.toggle("selected", buttonIndex === index);
      });
    });
    if (index === currentPalette) {
      button.addClass("selected");
    }
  });

  const actions = createDiv().parent(ui).addClass("control-row");
  createButton("New pattern").parent(actions).mousePressed(initializeSimulation);
  const pauseButton = createButton("Pause").parent(actions);
  pauseButton.mousePressed(() => {
    simulationPaused = !simulationPaused;
    pauseButton.html(simulationPaused ? "Resume" : "Pause");
  });
  createButton("Toggle rotation").parent(actions).mousePressed(() => {
    rotationEnabled = !rotationEnabled;
  });
}

function createControl(parent, label, minValue, maxValue, initialValue, step) {
  const row = createDiv().parent(parent).addClass("control-row");
  createSpan(label).parent(row).addClass("label");
  const slider = createSlider(minValue, maxValue, initialValue, step).parent(row);
  const valueLabel = createSpan(Number(initialValue).toFixed(3)).parent(row).addClass("value");
  slider.input(refreshSliderValues);
  slider.valueLabel = valueLabel;
  return slider;
}

function refreshSliderValues() {
  feedValue.html(Number(feedSlider.value()).toFixed(3));
  killValue.html(Number(killSlider.value()).toFixed(3));
}

function paletteCss(color) {
  return `rgb(${color.map((channel) => round(channel * 255)).join(", ")})`;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

const simulationVert = `
  precision highp float;

  attribute vec3 aPosition;
  attribute vec2 aTexCoord;
  uniform mat4 uModelViewMatrix;
  uniform mat4 uProjectionMatrix;
  varying vec2 vTexCoord;

  void main() {
    vTexCoord = aTexCoord;
    gl_Position = uProjectionMatrix * uModelViewMatrix * vec4(aPosition, 1.0);
  }
`;

const simulationFrag = `
  precision highp float;

  uniform sampler2D uPreviousState;
  uniform float uFeedRate;
  uniform float uKillRate;
  uniform vec2 uResolution;

  // Fetch (A, B) with wrap-around edges so the pattern is seamless / tileable
  vec2 stateAt(vec2 uv) {
    return texture2D(uPreviousState, fract(uv)).rg;
  }

  // Karl Sims' 3x3 Laplacian kernel: center -1, edges 0.2, corners 0.05
  vec2 laplacian(vec2 uv) {
    vec2 texel = 1.0 / uResolution;
    vec2 sum = vec2(0.0);
    sum += stateAt(uv + texel * vec2(-1.0, -1.0)) * 0.05;
    sum += stateAt(uv + texel * vec2( 0.0, -1.0)) * 0.20;
    sum += stateAt(uv + texel * vec2( 1.0, -1.0)) * 0.05;
    sum += stateAt(uv + texel * vec2(-1.0,  0.0)) * 0.20;
    sum += stateAt(uv) * -1.0;
    sum += stateAt(uv + texel * vec2( 1.0,  0.0)) * 0.20;
    sum += stateAt(uv + texel * vec2(-1.0,  1.0)) * 0.05;
    sum += stateAt(uv + texel * vec2( 0.0,  1.0)) * 0.20;
    sum += stateAt(uv + texel * vec2( 1.0,  1.0)) * 0.05;
    return sum;
  }

  void main() {
    // gl_FragCoord maps 1:1 to the texel being written; this avoids the
    // vertical flip that the mesh UVs would introduce on every iteration.
    vec2 uv = gl_FragCoord.xy / uResolution;
    vec2 ab = stateAt(uv);
    vec2 lap = laplacian(uv);
    float a = ab.x;
    float b = ab.y;
    float reaction = a * b * b;

    const float DA = 1.0;
    const float DB = 0.5;
    float nextA = a + (DA * lap.x - reaction + uFeedRate * (1.0 - a));
    float nextB = b + (DB * lap.y + reaction - (uFeedRate + uKillRate) * b);
    gl_FragColor = vec4(clamp(nextA, 0.0, 1.0), clamp(nextB, 0.0, 1.0), 0.0, 1.0);
  }
`;

const phongVert = `
  precision highp float;

  attribute vec3 aPosition;
  attribute vec3 aNormal;
  attribute vec2 aTexCoord;
  uniform mat4 uModelViewMatrix;
  uniform mat4 uProjectionMatrix;
  uniform mat3 uNormalMatrix;
  varying vec2 vTexCoord;
  varying vec3 vNormal;
  varying vec3 vEye;

  void main() {
    vTexCoord = aTexCoord;
    vNormal = normalize(uNormalMatrix * aNormal);
    vec4 eyePosition = uModelViewMatrix * vec4(aPosition, 1.0);
    vEye = normalize(-eyePosition.xyz);
    gl_Position = uProjectionMatrix * eyePosition;
  }
`;

const phongFrag = `
  precision highp float;

  uniform sampler2D sTexture;
  uniform vec3 uLightDir;
  uniform vec3 uLightColor;
  uniform vec3 uSpecularColor;
  uniform vec3 uPaletteDark;
  uniform vec3 uPaletteLight;
  uniform float uShininess;
  varying vec2 vTexCoord;
  varying vec3 vNormal;
  varying vec3 vEye;

  void main() {
    // Reaction-diffusion texture -> ambient/diffuse material color
    float chemicalB = texture2D(sTexture, vTexCoord).g;
    float pattern = smoothstep(0.1, 0.3, chemicalB);
    vec3 baseColor = mix(uPaletteDark, uPaletteLight, pattern);

    // Phong = ambient + diffuse + specular (all in view space)
    vec3 normal = normalize(vNormal);
    vec3 lightDir = normalize(uLightDir);
    vec3 viewDir = normalize(vEye);

    float diffuseAmount = max(dot(normal, lightDir), 0.0);
    vec3 reflected = reflect(-lightDir, normal);
    float specularAmount = 0.0;
    if (diffuseAmount > 0.0) {
      specularAmount = pow(max(dot(viewDir, reflected), 0.0), uShininess);
    }

    vec3 ambient  = 0.18 * baseColor;
    vec3 diffuse  = 0.90 * baseColor * uLightColor * diffuseAmount;
    // The highlight is NOT tinted by the texture: it uses the specular/light color
    vec3 specular = 0.45 * uSpecularColor * uLightColor * specularAmount;

    gl_FragColor = vec4(ambient + diffuse + specular, 1.0);
  }
`;
