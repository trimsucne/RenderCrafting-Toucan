const SIMULATION_STEPS = 5;
const SIMULATION_SCALE = 0.5;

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

  const simulationWidth = max(256, floor(width * SIMULATION_SCALE));
  const simulationHeight = max(256, floor(height * SIMULATION_SCALE));
  const framebufferOptions = {
    width: simulationWidth,
    height: simulationHeight,
    density: 1,
    depth: false,
    textureFiltering: NEAREST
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
  orbitControl();

  if (!simulationPaused) {
    for (let step = 0; step < SIMULATION_STEPS; step++) {
      updateSimulation();
    }
  }

  shader(phongShader);
  phongShader.setUniform("sTexture", frameA.color);
  phongShader.setUniform("uLightDir", [0.45, 0.7, 1.0]);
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
  frameA.begin();
  clear();
  background(0, 255, 0);
  noStroke();
  fill(0, 0, 255);

  const spotSize = min(frameA.width, frameA.height) * 0.09;
  ellipse(0, 0, spotSize, spotSize);
  for (let i = 0; i < 180; i++) {
    const x = random(-frameA.width / 2, frameA.width / 2);
    const y = random(-frameA.height / 2, frameA.height / 2);
    const size = random(2, 8);
    ellipse(x, y, size, size);
  }
  frameA.end();

  frameB.begin();
  clear();
  frameB.end();
}

function buildUI() {
  const ui = createDiv();
  ui.id("ui");
  createElement("h1", "Turing Patterns").parent(ui);
  createSpan("Gray–Scott reaction diffusion · frog model").parent(ui).addClass("subtitle");

  feedSlider = createControl(ui, "Feed rate", 0.01, 0.08, 0.055, 0.001);
  feedValue = feedSlider.valueLabel;
  killSlider = createControl(ui, "Kill rate", 0.03, 0.075, 0.062, 0.001);
  killValue = killSlider.valueLabel;

  const presets = createDiv().parent(ui).addClass("control-row");
  createSpan("Patterns").parent(presets).addClass("label");
  [
    { label: "Spots", feed: 0.035, kill: 0.065 },
    { label: "Coral", feed: 0.055, kill: 0.062 },
    { label: "Waves", feed: 0.025, kill: 0.06 }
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
  varying vec2 vTexCoord;

  vec2 stateAt(vec2 uv) {
    return texture2D(uPreviousState, uv).gb;
  }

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
    vec2 uv = vec2(vTexCoord.x, 1.0 - vTexCoord.y);
    vec2 ab = stateAt(uv);
    vec2 lap = laplacian(uv);
    float a = ab.x;
    float b = ab.y;
    float reaction = a * b * b;
    float nextA = a + (lap.x - reaction + uFeedRate * (1.0 - a));
    float nextB = b + (0.5 * lap.y + reaction - (uFeedRate + uKillRate) * b);
    gl_FragColor = vec4(0.0, clamp(nextA, 0.0, 1.0), clamp(nextB, 0.0, 1.0), 1.0);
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
    float chemicalB = texture2D(sTexture, vTexCoord).b;
    float pattern = smoothstep(0.07, 0.3, chemicalB);
    vec3 baseColor = mix(uPaletteDark, uPaletteLight, pattern);
    vec3 normal = normalize(vNormal);
    vec3 lightDir = normalize(uLightDir);
    float diffuseAmount = max(dot(normal, lightDir), 0.0);
    vec3 reflected = reflect(-lightDir, normal);
    float specularAmount = pow(max(dot(normalize(vEye), reflected), 0.0), uShininess);
    vec3 lighting = vec3(0.16) + uLightColor * diffuseAmount
      + uSpecularColor * specularAmount;
    gl_FragColor = vec4(baseColor * lighting, 1.0);
  }
`;
