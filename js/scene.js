import * as THREE from '../vendor/three.module.min.js';

/**
 * Sony WH-1000XM6 Real-Time 3D WebGL Engine
 * Procedural studio softbox environment, 5-layer articulated headphone assembly,
 * custom GLSL harmonic shaders, micro-particles, scroll choreography & drag orbit.
 */

export const FINISH_PRESETS = {
  obsidian: {
    name: 'Obsidian Matte',
    shellHex: '#16181D',
    padHex: '#121418',
    metalHex: '#3B404B',
    accentHex: '#E87B35',
    metalness: 0.28,
    roughness: 0.48,
    clearcoat: 0.18
  },
  silver: {
    name: 'Platinum Silver',
    shellHex: '#D4D7DD',
    padHex: '#B6BBC4',
    metalHex: '#E6E9EF',
    accentHex: '#38BDF8',
    metalness: 0.62,
    roughness: 0.30,
    clearcoat: 0.32
  },
  midnight: {
    name: 'Midnight Blue',
    shellHex: '#162238',
    padHex: '#131D2E',
    metalHex: '#506488',
    accentHex: '#60A5FA',
    metalness: 0.36,
    roughness: 0.40,
    clearcoat: 0.24
  },
  champagne: {
    name: 'Smoky Titanium',
    shellHex: '#8E8377',
    padHex: '#6B6259',
    metalHex: '#D0C2B2',
    accentHex: '#F5C27B',
    metalness: 0.78,
    roughness: 0.24,
    clearcoat: 0.38
  }
};

export const EDITION_PRESETS = {
  standard: {
    name: 'WH-1000XM6 Standard',
    price: '$449',
    cupScale: new THREE.Vector3(1.0, 1.0, 1.0),
    bandWidthScale: 1.0,
    dockScale: 1.0,
    trimMetalBoost: 0.0
  },
  mastering: {
    name: 'WH-1000XM6 Spatial Mastering',
    price: '$549',
    cupScale: new THREE.Vector3(1.14, 1.04, 1.04),
    bandWidthScale: 1.12,
    dockScale: 1.15,
    trimMetalBoost: 0.14
  },
  monolith: {
    name: 'WH-1000XM6 Atelier Monolith',
    price: '$799',
    cupScale: new THREE.Vector3(1.08, 1.07, 1.06),
    bandWidthScale: 1.24,
    dockScale: 1.32,
    trimMetalBoost: 0.28
  }
};

export const LAYER_SPECS = {
  all: {
    subsystem: 'FULL ACOUSTIC ASSEMBLY',
    material: 'CARBON COMPOSITE / TI-6AL-4V',
    tolerance: '±0.02 MM CNC MATCHED',
    notes: 'Five nested acoustic and mechanical planes operating in phase-locked silence. Select any subsystem above to isolate and inspect internal geometry.'
  },
  '01': {
    subsystem: '01 // OUTER CARBON SHELL & ARCH',
    material: 'RECYCLED CARBON-FIBER POLYMER',
    tolerance: '±0.03 MM INJECTION MOLDED',
    notes: 'Wide asymmetrical crown arch and flush capacitive touch faceplates paired with a distinct concave circular power button and pill NC/AMB key.'
  },
  '02': {
    subsystem: '02 // FOLDING HINGES & 12-MIC MATRIX',
    material: 'ANODIZED TITANIUM & SS MESH',
    tolerance: '±0.015 MM CLEVIS PIVOT',
    notes: 'Reintroduced inward-folding titanium hinges paired with stepless slider arms and twelve flush beamforming microphone acoustic grilles.'
  },
  '03': {
    subsystem: '03 // QN3 PROCESSOR & 30MM DRIVERS',
    material: 'CARBON-DOME / CU VOICE COIL',
    tolerance: '12° ANGLED ACOUSTIC BAFFLE',
    notes: 'Dual-core HD Noise Canceling Processor QN3 drives angled 30mm woven carbon-fiber dome transducers with counter-rotating phase rings.'
  },
  '04': {
    subsystem: '04 // EARPADS & HARMONIC CORE',
    material: 'MEMORY FOAM / TRANSMISSIVE GLASS',
    tolerance: '0.28 N/MM CLAMP CALIBRATION',
    notes: 'Seamless slow-rebound leatherette ear cushions isolate the ear canal while the internal GLSL harmonic lens visualizes phase cancellation.'
  },
  '05': {
    subsystem: '05 // MAGNETIC INDUCTION DOCK',
    material: 'CNC BEAD-BLASTED ALUMINUM',
    tolerance: '±0.05 MM RADIAL BEVEL',
    notes: 'Floating magnetic levitation ring featuring 60 precision radial degree ticks, frosted glass diffuser ring, and Qi-resonant power coupling.'
  }
};

export class HeadphoneScene {
  constructor({ canvas, stageEl, onProgress, onReady }) {
    this.canvas = canvas;
    this.stageEl = stageEl;
    this.onProgress = onProgress || (() => {});
    this.onReady = onReady || (() => {});

    this.clock = new THREE.Clock();
    this.isDisposed = false;
    this.isLightTheme = false;
    this.isFolded = false;
    this.foldAmount = 0;
    this.targetFoldAmount = 0;

    // Scroll & camera interpolation state
    this.scrollTarget = 0;
    this.scrollSmooth = 0;
    this.scrollVelocity = 0;
    this.prevScrollSmooth = 0;

    // Explode & Layer isolation state
    this.explodeSyncScroll = true;
    this.manualExplode = 0.85;
    this.explodeSmooth = 0;
    this.isolatedLayer = 'all';

    // Pointer / Drag orbit state
    this.dragOrbit = { x: 0, y: 0 };
    this.targetDragOrbit = { x: 0, y: 0 };
    this.pointerParallax = { x: 0, y: 0 };
    this.isDragging = false;
    this.pointerDownPos = { x: 0, y: 0 };
    this.lastPointerPos = { x: 0, y: 0 };

    // Audio modulation (0..1)
    this.audioEnergy = 0;

    // Material & Edition morph targets
    this.currentFinish = {
      shellColor: new THREE.Color(FINISH_PRESETS.obsidian.shellHex),
      padColor: new THREE.Color(FINISH_PRESETS.obsidian.padHex),
      metalColor: new THREE.Color(FINISH_PRESETS.obsidian.metalHex),
      accentColor: new THREE.Color(FINISH_PRESETS.obsidian.accentHex),
      metalness: FINISH_PRESETS.obsidian.metalness,
      roughness: FINISH_PRESETS.obsidian.roughness,
      clearcoat: FINISH_PRESETS.obsidian.clearcoat
    };
    this.targetFinish = {
      shellColor: new THREE.Color(FINISH_PRESETS.obsidian.shellHex),
      padColor: new THREE.Color(FINISH_PRESETS.obsidian.padHex),
      metalColor: new THREE.Color(FINISH_PRESETS.obsidian.metalHex),
      accentColor: new THREE.Color(FINISH_PRESETS.obsidian.accentHex),
      metalness: FINISH_PRESETS.obsidian.metalness,
      roughness: FINISH_PRESETS.obsidian.roughness,
      clearcoat: FINISH_PRESETS.obsidian.clearcoat
    };

    this.currentEdition = {
      cupScale: EDITION_PRESETS.standard.cupScale.clone(),
      bandWidthScale: EDITION_PRESETS.standard.bandWidthScale,
      dockScale: EDITION_PRESETS.standard.dockScale,
      trimMetalBoost: EDITION_PRESETS.standard.trimMetalBoost
    };
    this.targetEdition = {
      cupScale: EDITION_PRESETS.standard.cupScale.clone(),
      bandWidthScale: EDITION_PRESETS.standard.bandWidthScale,
      dockScale: EDITION_PRESETS.standard.dockScale,
      trimMetalBoost: EDITION_PRESETS.standard.trimMetalBoost
    };

    // Registries for animation & layer isolation
    this.layerGroups = { '01': [], '02': [], '03': [], '04': [], '05': [] };
    this.explodeItems = [];
    this.kineticRings = [];
    this.shaderMaterials = [];
    this.sideRigs = [];

    this._init();
  }

  async _init() {
    this.onProgress(12, 'CREATING WEBGL RENDERER');
    this._setupRenderer();

    this.onProgress(30, 'BUILDING VIRTUAL SOFTBOX');
    this._setupSceneAndLighting();

    this.onProgress(52, 'GENERATING CARBON & QN3 TEXTURES');
    this._createProceduralTextures();
    this._createMaterials();

    this.onProgress(76, 'ASSEMBLING WH-1000XM6 LAYERS');
    this._buildHeadphones();
    this._buildEnvironmentParticles();
    this._buildBackgroundOrbits();

    this.onProgress(92, 'COMPILING GLSL HARMONIC SHADERS');
    this._bindEvents();
    this.resize();

    // Warm-up render so shaders & PMREM upload cleanly before curtain lifts
    this.renderer.compile(this.scene, this.camera);
    this.renderer.render(this.scene, this.camera);

    this.onProgress(100, 'STUDIO READY');
    this._animate();
    this.onReady();
  }

  _setupRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
  }

  _setupSceneAndLighting() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      36,
      window.innerWidth / window.innerHeight,
      0.1,
      60
    );
    this.camera.position.set(0, 0.15, 5.4);

    // Procedural PMREM Virtual Softbox Studio (zero external HDRI)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();

    const studio = new THREE.Scene();
    studio.background = new THREE.Color('#07090E');

    const overheadStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 3.2),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 3.55, 3.9) })
    );
    overheadStrip.position.set(0, 6.2, 0.5);
    overheadStrip.rotation.x = Math.PI / 2;
    studio.add(overheadStrip);

    const keyPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(7.5, 7.5),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.9, 2.65, 2.35) })
    );
    keyPanel.position.set(5.8, 2.2, 4.5);
    keyPanel.lookAt(0, 0, 0);
    studio.add(keyPanel);

    const coolRimPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(6.5, 8.0),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 2.35, 3.1) })
    );
    coolRimPanel.position.set(-5.8, 1.5, -3.5);
    coolRimPanel.lookAt(0, 0, 0);
    studio.add(coolRimPanel);

    const floorBounce = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 16),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.28, 0.25, 0.24) })
    );
    floorBounce.position.set(0, -5.0, 0);
    floorBounce.rotation.x = -Math.PI / 2;
    studio.add(floorBounce);

    this.envRenderTarget = pmrem.fromScene(studio, 0.038);
    this.scene.environment = this.envRenderTarget.texture;
    this.scene.environmentIntensity = 1.08;
    pmrem.dispose();

    // Direct Accent & Key Rig Lights
    this.ambientLight = new THREE.AmbientLight('#B8C4D8', 0.36);
    this.scene.add(this.ambientLight);

    this.keyLight = new THREE.DirectionalLight('#FFF5E8', 1.9);
    this.keyLight.position.set(3.8, 4.4, 4.2);
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight('#A6C8FF', 0.85);
    this.fillLight.position.set(-4.2, 1.4, 2.5);
    this.scene.add(this.fillLight);

    this.accentRimLight = new THREE.PointLight('#E87B35', 4.2, 11, 1.6);
    this.accentRimLight.position.set(-2.2, -0.4, -2.5);
    this.scene.add(this.accentRimLight);

    this.accentFrontLight = new THREE.PointLight('#E87B35', 1.4, 8, 1.8);
    this.accentFrontLight.position.set(1.8, -1.3, 2.2);
    this.scene.add(this.accentFrontLight);

    // Master Pivot for Scroll & Drag Manipulation
    this.heroAnchor = new THREE.Group();
    this.scene.add(this.heroAnchor);

    this.dragGroup = new THREE.Group();
    this.heroAnchor.add(this.dragGroup);

    this.productRoot = new THREE.Group();
    this.dragGroup.add(this.productRoot);
  }

  _createProceduralTextures() {
    // 1. Carbon-composite matte micro-grain bump texture
    this.carbonGrainTex = this._makeCanvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 6000; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const v = 114 + Math.floor(Math.random() * 28);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, 2, 2);
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.035)';
      ctx.lineWidth = 1;
      for (let y = 0; y < h; y += 6) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    }, true, 6, 6);

    // 2. Soft leatherette grain bump texture
    this.leatherBumpTex = this._makeCanvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#7E7E7E';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 4200; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const r = 1 + Math.random() * 2.1;
        const v = 104 + Math.floor(Math.random() * 44);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }, true, 5, 5);

    // 3. Micro-perforated microphone acoustic grille texture
    this.micGrilleTex = this._makeCanvasTexture(128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#252932';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#07080B';
      for (let y = 8; y < h; y += 12) {
        const offset = ((y / 12) % 2) * 6;
        for (let x = 8 + offset; x < w; x += 12) {
          ctx.beginPath();
          ctx.arc(x, y, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });

    // 4. Woven carbon-fiber 30mm driver dome texture
    this.driverWeaveTex = this._makeCanvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#15181F';
      ctx.fillRect(0, 0, w, h);
      const cell = 12;
      for (let y = 0; y < h; y += cell) {
        for (let x = 0; x < w; x += cell) {
          const alt = ((x / cell + y / cell) % 2) === 0;
          ctx.fillStyle = alt ? '#232833' : '#191D26';
          ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
        }
      }
      // Subtle concentric acoustic ribs
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 2;
      for (let r = 24; r < 120; r += 18) {
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
        ctx.stroke();
      }
    });

    // 5. QN3 Processor PCB + etched titanium silicon cap texture
    this.qn3BoardTex = this._makeCanvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#0D1219';
      ctx.fillRect(0, 0, w, h);

      // Gold micro traces
      ctx.strokeStyle = 'rgba(222, 168, 86, 0.55)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 16; i++) {
        const angle = (i / 16) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(w / 2 + Math.cos(angle) * 44, h / 2 + Math.sin(angle) * 44);
        ctx.lineTo(w / 2 + Math.cos(angle) * 108, h / 2 + Math.sin(angle) * 108);
        ctx.stroke();
      }

      // QN3 die package square
      ctx.fillStyle = '#2A303B';
      ctx.fillRect(74, 74, 108, 108);
      ctx.strokeStyle = '#C9A46B';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(74, 74, 108, 108);

      ctx.fillStyle = '#E8ECF2';
      ctx.font = 'bold 26px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('SONY', w / 2, 114);
      ctx.fillStyle = '#E87B35';
      ctx.font = 'bold 30px monospace';
      ctx.fillText('QN3', w / 2, 148);
      ctx.fillStyle = '#9CA3AF';
      ctx.font = '12px monospace';
      ctx.fillText('HD NC PROC', w / 2, 168);
    });

    // 6. SONY Slider Micro-Badge Texture
    this.sonyBadgeTex = this._makeCanvasTexture(256, 64, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#D4C5AE';
      ctx.font = '700 32px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('S O N Y', w / 2, h / 2 + 2);
    });

    // 7. Radial soft studio floor shadow texture
    this.floorShadowTex = this._makeCanvasTexture(256, 256, (ctx, w, h) => {
      const grad = ctx.createRadialGradient(w / 2, h / 2, 12, w / 2, h / 2, w / 2);
      grad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
      grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.25)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    });
  }

  _makeCanvasTexture(width, height, drawFn, repeat = false, rx = 1, ry = 1) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    drawFn(ctx, width, height);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    if (repeat) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(rx, ry);
    }
    return tex;
  }

  _createMaterials() {
    this.matShell = new THREE.MeshPhysicalMaterial({
      color: this.currentFinish.shellColor,
      metalness: this.currentFinish.metalness,
      roughness: this.currentFinish.roughness,
      clearcoat: this.currentFinish.clearcoat,
      clearcoatRoughness: 0.36,
      bumpMap: this.carbonGrainTex,
      bumpScale: 0.004
    });

    this.matTouchPanel = new THREE.MeshPhysicalMaterial({
      color: this.currentFinish.shellColor,
      metalness: this.currentFinish.metalness + 0.06,
      roughness: Math.max(0.18, this.currentFinish.roughness - 0.1),
      clearcoat: 0.35,
      clearcoatRoughness: 0.25,
      bumpMap: this.carbonGrainTex,
      bumpScale: 0.002
    });

    this.matPad = new THREE.MeshStandardMaterial({
      color: this.currentFinish.padColor,
      metalness: 0.04,
      roughness: 0.66,
      bumpMap: this.leatherBumpTex,
      bumpScale: 0.009
    });

    this.matMetal = new THREE.MeshStandardMaterial({
      color: this.currentFinish.metalColor,
      metalness: 0.90,
      roughness: 0.22
    });

    this.matAccentMetal = new THREE.MeshStandardMaterial({
      color: this.currentFinish.accentColor,
      metalness: 0.85,
      roughness: 0.24
    });

    this.matEmissiveAccent = new THREE.MeshStandardMaterial({
      color: this.currentFinish.accentColor,
      emissive: this.currentFinish.accentColor,
      emissiveIntensity: 1.4,
      roughness: 0.25,
      metalness: 0.2
    });

    this.matMicGrille = new THREE.MeshStandardMaterial({
      map: this.micGrilleTex,
      metalness: 0.72,
      roughness: 0.35
    });

    this.matDriverCone = new THREE.MeshStandardMaterial({
      map: this.driverWeaveTex,
      metalness: 0.38,
      roughness: 0.44
    });

    this.matCopperCoil = new THREE.MeshStandardMaterial({
      color: '#D87A3C',
      metalness: 0.92,
      roughness: 0.18
    });

    this.matQn3Pcb = new THREE.MeshStandardMaterial({
      map: this.qn3BoardTex,
      metalness: 0.42,
      roughness: 0.38
    });

    this.matScrim = new THREE.MeshStandardMaterial({
      color: '#0D0F14',
      roughness: 0.88,
      metalness: 0.05,
      transparent: true,
      opacity: 0.86
    });

    this.matGlassLens = new THREE.MeshPhysicalMaterial({
      color: '#DCE7F5',
      transmission: 0.86,
      opacity: 1,
      transparent: true,
      roughness: 0.06,
      ior: 1.48,
      thickness: 0.32,
      metalness: 0.0
    });

    this.matSonyBadge = new THREE.MeshBasicMaterial({
      map: this.sonyBadgeTex,
      transparent: true,
      opacity: 0.92
    });

    this.matHarmonicCore = this._createHarmonicShaderMaterial();
  }

  _createHarmonicShaderMaterial() {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uAccent: { value: this.currentFinish.accentColor.clone() },
        uEnergy: { value: 0.2 },
        uOpacity: { value: 0.9 }
      },
      vertexShader: `
        uniform float uTime;
        uniform float uEnergy;
        varying vec3 vNormal;
        varying vec3 vPos;
        varying float vWave;

        void main() {
          vec3 p = position;
          float wave = sin(p.x * 9.0 + uTime * 2.8)
                     * cos(p.y * 9.0 - uTime * 2.2)
                     * sin(p.z * 9.0 + uTime * 1.9);
          float amp = 0.018 + uEnergy * 0.045;
          p += normal * wave * amp;
          vWave = wave;
          vNormal = normalize(normalMatrix * normal);
          vPos = (modelViewMatrix * vec4(p, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uAccent;
        uniform float uEnergy;
        uniform float uOpacity;
        varying vec3 vNormal;
        varying vec3 vPos;
        varying float vWave;

        void main() {
          vec3 viewDir = normalize(-vPos);
          float fresnel = pow(1.0 - abs(dot(viewDir, normalize(vNormal))), 2.1);
          float bands = 0.5 + 0.5 * sin(vWave * 10.0 - uTime * 3.5);
          vec3 deepTone = vec3(0.06, 0.08, 0.13);
          vec3 color = mix(deepTone, uAccent, clamp(fresnel * 0.9 + bands * (0.35 + uEnergy * 0.45), 0.0, 1.0));
          float alpha = clamp((0.36 + fresnel * 0.64) * uOpacity, 0.0, 1.0);
          gl_FragColor = vec4(color, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.shaderMaterials.push(mat);
    return mat;
  }

  /**
   * Builds a smooth lofted arch geometry with rounded-rectangle cross-section
   * matching the Sony WH-1000XM6's wide contoured headband silhouette.
   */
  _createLoftedBandGeometry(curve, segments, profileFn) {
    const ringPts = 28;
    const positions = [];
    const uvs = [];
    const indices = [];

    const frames = curve.computeFrenetFrames(segments, false);
    const up = new THREE.Vector3(0, 0, 1);

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const center = curve.getPointAt(t);
      const tangent = frames.tangents[i].clone().normalize();
      // Normal in XY plane pointing inward/outward cleanly without Frenet flip
      const radial = new THREE.Vector3(-tangent.y, tangent.x, 0).normalize();
      const binormal = up;

      const { width, thickness, crownFlatness } = profileFn(t);

      for (let j = 0; j <= ringPts; j++) {
        const theta = (j / ringPts) * Math.PI * 2;
        const cosA = Math.cos(theta);
        const sinA = Math.sin(theta);

        // Superellipse exponent shapes sleek flat-crowned headband profile
        const exp = crownFlatness;
        const rx = Math.sign(cosA) * Math.pow(Math.abs(cosA), exp) * (thickness * 0.5);
        const rz = Math.sign(sinA) * Math.pow(Math.abs(sinA), exp) * (width * 0.5);

        const pt = center.clone()
          .addScaledVector(radial, rx)
          .addScaledVector(binormal, rz);

        positions.push(pt.x, pt.y, pt.z);
        uvs.push(t, j / ringPts);
      }
    }

    const row = ringPts + 1;
    for (let i = 0; i < segments; i++) {
      for (let j = 0; j < ringPts; j++) {
        const a = i * row + j;
        const b = (i + 1) * row + j;
        const c = (i + 1) * row + (j + 1);
        const d = i * row + (j + 1);
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return geom;
  }

  _registerLayer(layerId, object3d) {
    object3d.userData.layerId = layerId;
    this.layerGroups[layerId].push(object3d);
  }

  _registerExplode(object3d, offsetVec, radialFlare = null) {
    this.explodeItems.push({
      object: object3d,
      basePos: object3d.position.clone(),
      offset: offsetVec.clone(),
      radialFlare: radialFlare ? radialFlare.clone() : null
    });
  }

  _buildHeadphones() {
    // ------------------------------------------------------------------
    // 1. HEADBAND ARCH & UNDERSIDE CUSHION (LAYER 01 & LAYER 04)
    // ------------------------------------------------------------------
    this.headbandGroup = new THREE.Group();
    this.productRoot.add(this.headbandGroup);

    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.94, 0.36, 0),
      new THREE.Vector3(-0.96, 0.78, 0),
      new THREE.Vector3(-0.66, 1.24, 0),
      new THREE.Vector3(0.0, 1.43, 0),
      new THREE.Vector3(0.66, 1.24, 0),
      new THREE.Vector3(0.96, 0.78, 0),
      new THREE.Vector3(0.94, 0.36, 0)
    ]);

    const outerBandGeom = this._createLoftedBandGeometry(archCurve, 96, (t) => {
      const crownBell = Math.sin(t * Math.PI);
      return {
        width: 0.145 + 0.195 * Math.pow(crownBell, 0.7),
        thickness: 0.068 + 0.028 * crownBell,
        crownFlatness: 0.65
      };
    });

    const outerBandMesh = new THREE.Mesh(outerBandGeom, this.matShell);
    this._registerLayer('01', outerBandMesh);
    this._registerExplode(outerBandMesh, new THREE.Vector3(0, 0.46, 0));
    this.headbandGroup.add(outerBandMesh);

    // Metallic End Collars at Headband Tips
    [-1, 1].forEach((side) => {
      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.056, 0.052, 0.08, 24),
        this.matMetal
      );
      collar.position.set(side * 0.94, 0.36, 0);
      collar.scale.set(0.85, 1, 1.45);
      this._registerLayer('01', collar);
      this._registerExplode(collar, new THREE.Vector3(side * 0.12, 0.36, 0));
      this.headbandGroup.add(collar);
    });

    // Plush Underside Crown Cushion Pad (Layer 04)
    const cushionCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.88, 0.74, 0),
      new THREE.Vector3(-0.61, 1.18, 0),
      new THREE.Vector3(0.0, 1.365, 0),
      new THREE.Vector3(0.61, 1.18, 0),
      new THREE.Vector3(0.88, 0.74, 0)
    ]);
    const cushionGeom = this._createLoftedBandGeometry(cushionCurve, 72, (t) => {
      const crownBell = Math.sin(t * Math.PI);
      return {
        width: 0.15 + 0.15 * crownBell,
        thickness: 0.055 + 0.032 * crownBell,
        crownFlatness: 0.95
      };
    });
    const crownCushionMesh = new THREE.Mesh(cushionGeom, this.matPad);
    this._registerLayer('04', crownCushionMesh);
    this._registerExplode(crownCushionMesh, new THREE.Vector3(0, 0.22, 0));
    this.headbandGroup.add(crownCushionMesh);

    // ------------------------------------------------------------------
    // 2. LEFT & RIGHT SLIDERS, FOLDING HINGES, YOKES & EARCUP ASSEMBLIES
    // ------------------------------------------------------------------
    [-1, 1].forEach((side) => {
      this._buildSideAssembly(side);
    });

    // ------------------------------------------------------------------
    // 3. LAYER 05: FLOATING MAGNETIC INDUCTION LEVITATION DOCK
    // ------------------------------------------------------------------
    this._buildInductionDock();
  }

  _buildSideAssembly(side) {
    const sideMount = new THREE.Group();
    sideMount.position.set(side * 0.94, 0.36, 0);
    this.productRoot.add(sideMount);

    // Stepless Metallic Slider Arm (Layer 02)
    const sliderGroup = new THREE.Group();
    sideMount.add(sliderGroup);

    const sliderBlade = new THREE.Mesh(
      new THREE.BoxGeometry(0.042, 0.30, 0.115),
      this.matMetal
    );
    sliderBlade.position.set(0, -0.14, 0);
    sliderGroup.add(sliderBlade);

    // Laser-etched SONY wordmark on outer face of slider
    const badgePlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.088, 0.022),
      this.matSonyBadge
    );
    badgePlane.position.set(side * 0.022, -0.11, 0);
    badgePlane.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    sliderGroup.add(badgePlane);

    this._registerLayer('02', sliderGroup);
    this._registerExplode(sliderGroup, new THREE.Vector3(side * 0.22, 0.16, 0));

    // Exposed Titanium Folding Hinge Knuckle (Fold Pivot)
    const foldPivot = new THREE.Group();
    foldPivot.position.set(0, -0.29, 0);
    sideMount.add(foldPivot);

    const hingeBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.048, 0.135, 24),
      this.matMetal
    );
    hingeBarrel.rotation.x = Math.PI / 2;
    foldPivot.add(hingeBarrel);

    // Exposed Machined Hinge Pins (signature XM6 visual detail)
    [-0.071, 0.071].forEach((zOff) => {
      const pin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 0.012, 18),
        this.matAccentMetal
      );
      pin.rotation.x = Math.PI / 2;
      pin.position.set(0, 0, zOff);
      foldPivot.add(pin);
    });

    // Swivel Yoke Pivot inside Fold Pivot
    const swivelPivot = new THREE.Group();
    swivelPivot.position.set(0, -0.04, 0);
    foldPivot.add(swivelPivot);

    // Curved Y-Fork Yoke Arm embracing the Earcup
    const yokeStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.036, 0.16, 18),
      this.matShell
    );
    yokeStem.position.set(side * 0.02, -0.07, 0);
    yokeStem.rotation.z = side * 0.18;
    swivelPivot.add(yokeStem);

    const yokeArcCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.04, -0.13, 0),
      new THREE.Vector3(side * 0.16, -0.28, -0.32),
      new THREE.Vector3(side * 0.16, -0.49, -0.45),
      new THREE.Vector3(side * 0.06, -0.54, -0.39)
    ]);
    const yokeArm = new THREE.Mesh(
      new THREE.TubeGeometry(yokeArcCurve, 28, 0.026, 12, false),
      this.matMetal
    );
    swivelPivot.add(yokeArm);

    const yokeArcCurveFront = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.04, -0.13, 0),
      new THREE.Vector3(side * 0.16, -0.28, 0.32),
      new THREE.Vector3(side * 0.16, -0.49, 0.45),
      new THREE.Vector3(side * 0.06, -0.54, 0.39)
    ]);
    const yokeArmFront = new THREE.Mesh(
      new THREE.TubeGeometry(yokeArcCurveFront, 28, 0.026, 12, false),
      this.matMetal
    );
    swivelPivot.add(yokeArmFront);

    this._registerLayer('02', hingeBarrel);
    this._registerLayer('02', yokeArm);
    this._registerLayer('02', yokeArmFront);

    // Earcup Anchor centered inside the yoke
    const cupAnchor = new THREE.Group();
    cupAnchor.position.set(-side * 0.06, -0.53, 0);
    // Natural ergonomic inward clamp tilt
    cupAnchor.rotation.z = side * 0.11;
    swivelPivot.add(cupAnchor);

    // ------------------------------------------------------------------
    // EARCUP LAYER 04: MEMORY-FOAM EARPAD & HARMONIC GLSL CORE
    // ------------------------------------------------------------------
    const earpadGroup = new THREE.Group();
    cupAnchor.add(earpadGroup);

    // Sculpted Plush Ovoid Cushion
    const padGeom = new THREE.TorusGeometry(0.36, 0.115, 28, 56);
    const padMesh = new THREE.Mesh(padGeom, this.matPad);
    padMesh.rotation.y = Math.PI / 2;
    padMesh.scale.set(0.92, 1.24, 1.05);
    padMesh.position.set(-side * 0.13, 0, 0);
    earpadGroup.add(padMesh);

    // Inner Acoustic Breathable Scrim
    const scrimMesh = new THREE.Mesh(
      new THREE.CircleGeometry(0.34, 40),
      this.matScrim
    );
    scrimMesh.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    scrimMesh.scale.set(0.92, 1.24, 1);
    scrimMesh.position.set(-side * 0.11, 0, 0);
    earpadGroup.add(scrimMesh);

    // Custom GLSL Harmonic Core encased behind Transmissive Physical Lens
    const harmonicSphere = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.145, 4),
      this.matHarmonicCore
    );
    harmonicSphere.position.set(side * 0.02, 0, 0);
    harmonicSphere.scale.set(0.62, 1.05, 0.92);
    earpadGroup.add(harmonicSphere);

    const glassLens = new THREE.Mesh(
      new THREE.SphereGeometry(0.175, 32, 24),
      this.matGlassLens
    );
    glassLens.position.set(side * 0.02, 0, 0);
    glassLens.scale.set(0.45, 1.02, 0.9);
    earpadGroup.add(glassLens);

    this._registerLayer('04', earpadGroup);
    this._registerExplode(earpadGroup, new THREE.Vector3(-side * 0.12, 0, 0));

    // ------------------------------------------------------------------
    // EARCUP LAYER 03: 30MM CARBON DRIVER, QN3 PROCESSOR & KINETIC RINGS
    // ------------------------------------------------------------------
    const driverGroup = new THREE.Group();
    cupAnchor.add(driverGroup);

    // Acoustic Baffle Plate (angled 12° toward listener)
    const baffle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.355, 0.355, 0.025, 40),
      this.matShell
    );
    baffle.rotation.z = Math.PI / 2;
    baffle.scale.set(1.20, 1.0, 0.90);
    baffle.position.set(-side * 0.02, 0, 0);
    driverGroup.add(baffle);

    // 30mm Carbon-Fiber Dome Driver Unit
    const driverPivot = new THREE.Group();
    driverPivot.position.set(side * 0.015, 0, 0);
    driverPivot.rotation.y = side * 0.18;
    driverGroup.add(driverPivot);

    const driverBasket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.16, 0.055, 32, 1, true),
      this.matMetal
    );
    driverBasket.rotation.z = Math.PI / 2;
    driverPivot.add(driverBasket);

    const driverDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.45),
      this.matDriverCone
    );
    driverDome.rotation.z = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    driverDome.position.set(-side * 0.04, 0, 0);
    driverPivot.add(driverDome);

    const voiceCoil = new THREE.Mesh(
      new THREE.TorusGeometry(0.092, 0.018, 16, 40),
      this.matCopperCoil
    );
    voiceCoil.rotation.y = Math.PI / 2;
    voiceCoil.position.set(side * 0.02, 0, 0);
    driverPivot.add(voiceCoil);

    // QN3 Processor Board behind Driver
    const qn3Board = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, 0.34, 0.28),
      this.matQn3Pcb
    );
    qn3Board.position.set(side * 0.085, 0, 0);
    driverGroup.add(qn3Board);

    // Counter-Rotating Phase Cancellation Kinetic Gimbal Rings
    const phaseRingA = new THREE.Mesh(
      new THREE.TorusGeometry(0.275, 0.008, 12, 56),
      this.matAccentMetal
    );
    phaseRingA.rotation.y = Math.PI / 2;
    phaseRingA.position.set(side * 0.04, 0, 0);
    driverGroup.add(phaseRingA);
    this.kineticRings.push({ mesh: phaseRingA, speed: 0.7 * side, axis: 'x' });

    const phaseRingB = new THREE.Mesh(
      new THREE.TorusGeometry(0.23, 0.006, 12, 48),
      this.matMetal
    );
    phaseRingB.rotation.y = Math.PI / 2;
    phaseRingB.position.set(side * 0.06, 0, 0);
    driverGroup.add(phaseRingB);
    this.kineticRings.push({ mesh: phaseRingB, speed: -1.1 * side, axis: 'x' });

    this._registerLayer('03', driverGroup);
    this._registerExplode(driverGroup, new THREE.Vector3(side * 0.40, 0, 0));

    // ------------------------------------------------------------------
    // EARCUP LAYER 02: 6 PRECISION MICROPHONE CAPSULES PER CUP (12 TOTAL)
    // ------------------------------------------------------------------
    const micAngles = [0.25, 0.95, 2.05, 3.05, 4.15, 5.25];
    micAngles.forEach((ang) => {
      const micCap = new THREE.Group();
      const ry = Math.sin(ang) * 0.43;
      const rz = Math.cos(ang) * 0.32;
      micCap.position.set(side * 0.145, ry, rz);

      const bezel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.04, 0.018, 18),
        this.matMetal
      );
      bezel.rotation.z = Math.PI / 2;
      micCap.add(bezel);

      const grille = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.028, 0.021, 18),
        this.matMicGrille
      );
      grille.rotation.z = Math.PI / 2;
      micCap.add(grille);

      // Look outward slightly from cup rim
      micCap.lookAt(side * 0.5, ry * 1.4, rz * 1.4);

      cupAnchor.add(micCap);
      this._registerLayer('02', micCap);

      const radialDir = new THREE.Vector3(side * 0.68, Math.sin(ang) * 0.35, Math.cos(ang) * 0.35);
      this._registerExplode(micCap, radialDir);
    });

    // ------------------------------------------------------------------
    // EARCUP LAYER 01: SMOOTH OVOID SHELL, FLUSH TOUCH PANEL & XM6 BUTTONS
    // ------------------------------------------------------------------
    const outerShellGroup = new THREE.Group();
    cupAnchor.add(outerShellGroup);

    // Lathe outer shell profile (revolved smooth ovoid)
    const lathePts = [
      new THREE.Vector2(0.455, 0.0),
      new THREE.Vector2(0.462, 0.055),
      new THREE.Vector2(0.425, 0.125),
      new THREE.Vector2(0.345, 0.180),
      new THREE.Vector2(0.220, 0.205),
      new THREE.Vector2(0.001, 0.212)
    ];
    const shellGeom = new THREE.LatheGeometry(lathePts, 56);
    const shellMesh = new THREE.Mesh(shellGeom, this.matShell);
    shellMesh.rotation.z = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    shellMesh.scale.set(1.24, 1.05, 0.94);
    outerShellGroup.add(shellMesh);

    // Flush Capacitive Touch Outer Faceplate + Micro-Chamfer Groove Ring
    const seamRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.325, 0.006, 10, 56),
      this.matMetal
    );
    seamRing.rotation.y = Math.PI / 2;
    seamRing.scale.set(0.92, 1.22, 1);
    seamRing.position.set(side * 0.204, 0, 0);
    outerShellGroup.add(seamRing);

    const touchPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.016, 48),
      this.matTouchPanel
    );
    touchPlate.rotation.z = Math.PI / 2;
    touchPlate.scale.set(1.22, 1, 0.92);
    touchPlate.position.set(side * 0.212, 0, 0);
    outerShellGroup.add(touchPlate);

    // Cup Perimeter Rim Collar
    const cupRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.456, 0.012, 14, 56),
      this.matMetal
    );
    cupRim.rotation.y = Math.PI / 2;
    cupRim.scale.set(0.94, 1.24, 1);
    cupRim.position.set(0, 0, 0);
    outerShellGroup.add(cupRim);

    // Tactile XM6 Controls: Left Earcup (Circular Power + Pill NC/AMB + 3.5mm Jack)
    if (side === -1) {
      // Iconic XM6 Concave Circular Power Button
      const powerRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.036, 0.007, 12, 28),
        this.matMetal
      );
      powerRing.position.set(side * 0.14, -0.34, -0.28);
      powerRing.lookAt(side * 0.8, -0.7, -0.7);
      outerShellGroup.add(powerRing);

      const powerButton = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 0.018, 24),
        this.matShell
      );
      powerButton.position.set(side * 0.138, -0.34, -0.28);
      powerButton.rotation.x = Math.PI / 2;
      powerButton.lookAt(side * 0.8, -0.7, -0.7);
      outerShellGroup.add(powerButton);

      // Pinpoint LED status dot beside power button
      const ledDot = new THREE.Mesh(
        new THREE.SphereGeometry(0.009, 12, 12),
        this.matEmissiveAccent
      );
      ledDot.position.set(side * 0.155, -0.275, -0.31);
      outerShellGroup.add(ledDot);

      // Elongated Pill-Shaped NC / AMB Button
      const ncBtn = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.018, 0.068, 8, 16),
        this.matMetal
      );
      ncBtn.position.set(side * 0.138, -0.435, -0.21);
      ncBtn.rotation.set(0.55, 0.25, 0.45);
      outerShellGroup.add(ncBtn);

      // 3.5mm Aux Jack Collar
      const auxJack = new THREE.Mesh(
        new THREE.TorusGeometry(0.025, 0.006, 10, 24),
        this.matMetal
      );
      auxJack.position.set(side * 0.075, -0.54, 0.07);
      auxJack.rotation.x = Math.PI / 2;
      outerShellGroup.add(auxJack);
    } else {
      // Right Earcup: USB-C Charging Port Bezel
      const usbBezel = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.016, 0.042, 8, 16),
        this.matMetal
      );
      usbBezel.position.set(side * 0.085, -0.54, -0.02);
      usbBezel.rotation.z = Math.PI / 2;
      outerShellGroup.add(usbBezel);
    }

    this._registerLayer('01', outerShellGroup);
    this._registerExplode(outerShellGroup, new THREE.Vector3(side * 0.94, 0, 0));

    this.sideRigs.push({
      side,
      sideMount,
      foldPivot,
      swivelPivot,
      cupAnchor,
      baseMountX: side * 0.94
    });
  }

  _buildInductionDock() {
    this.dockGroup = new THREE.Group();
    this.dockGroup.position.set(0, -1.36, 0);
    this.productRoot.add(this.dockGroup);

    // Anodized Aluminum Induction Plinth Ring
    const mainRing = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 1.24, 0.055, 72, 1, true),
      this.matMetal
    );
    this.dockGroup.add(mainRing);

    const topBevel = new THREE.Mesh(
      new THREE.TorusGeometry(1.18, 0.024, 16, 72),
      this.matShell
    );
    topBevel.rotation.x = Math.PI / 2;
    topBevel.position.y = 0.026;
    this.dockGroup.add(topBevel);

    // 60 Precision Radial Precision Ticks (InstancedMesh for crispness & speed)
    const tickGeom = new THREE.BoxGeometry(0.008, 0.006, 0.055);
    const ticks = new THREE.InstancedMesh(tickGeom, this.matAccentMetal, 60);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const rad = i % 5 === 0 ? 1.07 : 1.09;
      dummy.position.set(Math.sin(a) * rad, 0.032, Math.cos(a) * rad);
      dummy.rotation.set(0, a, 0);
      dummy.scale.set(1, 1, i % 5 === 0 ? 1.35 : 0.8);
      dummy.updateMatrix();
      ticks.setMatrixAt(i, dummy.matrix);
    }
    this.dockGroup.add(ticks);

    // Frosted Glass Diffuser & Emissive Halo Ring
    const glassRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.032, 16, 72),
      this.matGlassLens
    );
    glassRing.rotation.x = Math.PI / 2;
    glassRing.position.y = 0.015;
    this.dockGroup.add(glassRing);

    const haloRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.009, 12, 72),
      this.matEmissiveAccent
    );
    haloRing.rotation.x = Math.PI / 2;
    haloRing.position.y = 0.012;
    this.dockGroup.add(haloRing);

    // Soft Grounded Shadow Disk
    const shadowDisk = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 3.2),
      new THREE.MeshBasicMaterial({
        map: this.floorShadowTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false
      })
    );
    shadowDisk.rotation.x = -Math.PI / 2;
    shadowDisk.position.y = -0.04;
    this.dockGroup.add(shadowDisk);

    this._registerLayer('05', this.dockGroup);
    this._registerExplode(this.dockGroup, new THREE.Vector3(0, -0.34, 0));
  }

  _buildEnvironmentParticles() {
    const count = 1200;
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const phases = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const r = 1.8 + Math.random() * 6.5;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = (Math.random() - 0.5) * 6.5;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta) - 0.8;
      scales[i] = 0.4 + Math.random() * 1.4;
      phases[i] = Math.random() * Math.PI * 2;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geom.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.particleMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uAccent: { value: this.currentFinish.accentColor.clone() },
        uVelocity: { value: 0 },
        uEnergy: { value: 0 },
        uOpacity: { value: 0.65 }
      },
      vertexShader: `
        attribute float aScale;
        attribute float aPhase;
        uniform float uTime;
        uniform float uPixelRatio;
        uniform float uVelocity;
        uniform float uEnergy;
        varying float vAlpha;

        void main() {
          vec3 p = position;
          float t = uTime * 0.32 + aPhase;
          p.y += sin(t) * 0.18 + uVelocity * 1.6;
          p.x += cos(t * 0.8) * 0.14;
          p.z += sin(t * 0.6) * 0.12;

          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = (aScale * (11.0 + uEnergy * 8.0) * uPixelRatio) / max(1.0, -mv.z);
          vAlpha = 0.25 + 0.55 * (0.5 + 0.5 * sin(t * 1.5));
        }
      `,
      fragmentShader: `
        uniform vec3 uAccent;
        uniform float uOpacity;
        varying float vAlpha;

        void main() {
          float dist = length(gl_PointCoord - vec2(0.5));
          if (dist > 0.5) discard;
          float soft = smoothstep(0.5, 0.05, dist);
          vec3 tint = mix(vec3(0.75, 0.80, 0.88), uAccent, 0.52);
          gl_FragColor = vec4(tint, soft * vAlpha * uOpacity);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    this.particles = new THREE.Points(geom, this.particleMaterial);
    this.scene.add(this.particles);
  }

  _buildBackgroundOrbits() {
    this.orbitRingsGroup = new THREE.Group();
    this.orbitRingsGroup.position.set(0, 0, -2.5);
    this.scene.add(this.orbitRingsGroup);

    const configs = [
      { r: 3.8, tiltX: 1.15, tiltY: 0.3, opacity: 0.10 },
      { r: 5.1, tiltX: 0.85, tiltY: -0.45, opacity: 0.08 },
      { r: 6.4, tiltX: 1.35, tiltY: 0.18, opacity: 0.06 }
    ];

    this.orbitLines = [];
    configs.forEach((cfg) => {
      const pts = [];
      const segs = 128;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * cfg.r, Math.sin(a) * cfg.r, 0));
      }
      const geom = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({
        color: '#9CA3AF',
        transparent: true,
        opacity: cfg.opacity
      });
      const line = new THREE.Line(geom, mat);
      line.rotation.set(cfg.tiltX, cfg.tiltY, 0);
      this.orbitRingsGroup.add(line);
      this.orbitLines.push(line);
    });
  }

  _bindEvents() {
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);

    this._onPointerMove = (e) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = -(e.clientY / window.innerHeight) * 2 + 1;
      this.pointerParallax.x = nx;
      this.pointerParallax.y = ny;

      if (this.isDragging) {
        const dx = e.clientX - this.lastPointerPos.x;
        const dy = e.clientY - this.lastPointerPos.y;
        this.targetDragOrbit.y += dx * 0.0085;
        this.targetDragOrbit.x = THREE.MathUtils.clamp(
          this.targetDragOrbit.x + dy * 0.0065,
          -0.85,
          0.85
        );
        this.lastPointerPos = { x: e.clientX, y: e.clientY };
      }
    };

    this._onPointerDown = (e) => {
      // Preserve normal clicks on interactive UI controls/buttons/inputs
      if (e.target.closest('button, a, input, label, .glass-card, .topbar, .modal')) {
        return;
      }
      this.isDragging = true;
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
      this.lastPointerPos = { x: e.clientX, y: e.clientY };
      document.body.classList.add('is-dragging-stage');
    };

    this._onPointerUp = () => {
      this.isDragging = false;
      document.body.classList.remove('is-dragging-stage');
    };

    window.addEventListener('pointermove', this._onPointerMove, { passive: true });
    window.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
  }

  // ------------------------------------------------------------------
  // PUBLIC CONTROLS API
  // ------------------------------------------------------------------
  setScrollProgress(norm) {
    this.scrollTarget = THREE.MathUtils.clamp(norm, 0, 1);
  }

  resetOrbit() {
    this.targetDragOrbit.x = 0;
    this.targetDragOrbit.y = 0;
  }

  setFolded(folded) {
    this.isFolded = Boolean(folded);
    this.targetFoldAmount = this.isFolded ? 1 : 0;
  }

  setExplodeSyncScroll(synced) {
    this.explodeSyncScroll = Boolean(synced);
  }

  setManualExplode(val01) {
    this.manualExplode = THREE.MathUtils.clamp(val01, 0, 1);
  }

  setIsolatedLayer(layerId) {
    this.isolatedLayer = layerId || 'all';
  }

  setFinish(key) {
    const preset = FINISH_PRESETS[key];
    if (!preset) return;
    this.targetFinish.shellColor.set(preset.shellHex);
    this.targetFinish.padColor.set(preset.padHex);
    this.targetFinish.metalColor.set(preset.metalHex);
    this.targetFinish.accentColor.set(preset.accentHex);
    this.targetFinish.metalness = preset.metalness;
    this.targetFinish.roughness = preset.roughness;
    this.targetFinish.clearcoat = preset.clearcoat;
  }

  setEdition(key) {
    const preset = EDITION_PRESETS[key];
    if (!preset) return;
    this.targetEdition.cupScale.copy(preset.cupScale);
    this.targetEdition.bandWidthScale = preset.bandWidthScale;
    this.targetEdition.dockScale = preset.dockScale;
    this.targetEdition.trimMetalBoost = preset.trimMetalBoost;
  }

  setLightTheme(isLight) {
    this.isLightTheme = Boolean(isLight);
    if (this.isLightTheme) {
      this.renderer.toneMappingExposure = 1.05;
      this.scene.environmentIntensity = 1.25;
      this.ambientLight.intensity = 0.65;
      this.particleMaterial.uniforms.uOpacity.value = 0.35;
      this.orbitLines.forEach((l) => { l.material.color.set('#374151'); });
    } else {
      this.renderer.toneMappingExposure = 1.12;
      this.scene.environmentIntensity = 1.08;
      this.ambientLight.intensity = 0.36;
      this.particleMaterial.uniforms.uOpacity.value = 0.65;
      this.orbitLines.forEach((l) => { l.material.color.set('#9CA3AF'); });
    }
  }

  setAudioEnergy(energy01) {
    this.audioEnergy = THREE.MathUtils.clamp(energy01, 0, 1);
  }

  captureSnapshotDataURL() {
    this.renderer.render(this.scene, this.camera);
    return this.canvas.toDataURL('image/png');
  }

  getExplodePercentage() {
    return Math.round(this.explodeSmooth * 100);
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    if (this.particleMaterial) {
      this.particleMaterial.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio || 1, 2);
    }
  }

  // ------------------------------------------------------------------
  // KEYFRAMED CHOREOGRAPHY INTERPOLATOR (5 SCENES)
  // ------------------------------------------------------------------
  _sampleChoreography(s) {
    const isMobile = window.innerWidth < 960;

    // Desktop keyframes keep product cleanly opposite the UI card
    // Mobile centers product in the upper studio showcase window
    const keys = isMobile
      ? [
          { t: 0.00, x: 0.0, y: 0.52, camZ: 5.7, camY: 0.15, rotY: -0.45, rotX: 0.10, explode: 0.0 },
          { t: 0.25, x: 0.0, y: 0.42, camZ: 4.1, camY: 0.18, rotY: 0.85,  rotX: 0.18, explode: 0.0 },
          { t: 0.50, x: 0.0, y: 0.48, camZ: 5.9, camY: 0.25, rotY: -0.58, rotX: 0.22, explode: 1.0 },
          { t: 0.75, x: 0.0, y: 0.45, camZ: 4.6, camY: 0.08, rotY: 0.72,  rotX: 0.12, explode: 0.08 },
          { t: 1.00, x: 0.0, y: 0.48, camZ: 5.8, camY: 0.20, rotY: -0.32, rotX: 0.16, explode: 0.0 }
        ]
      : [
          { t: 0.00, x: 0.76,  y: 0.05, camZ: 4.95, camY: 0.10, rotY: -0.42, rotX: 0.10, explode: 0.0 },
          { t: 0.25, x: -0.95, y: 0.12, camZ: 3.45, camY: 0.02, rotY: 0.92,  rotX: 0.16, explode: 0.0 },
          { t: 0.50, x: 0.62,  y: 0.06, camZ: 5.25, camY: 0.22, rotY: -0.62, rotX: 0.20, explode: 1.0 },
          { t: 0.75, x: -0.68, y: 0.04, camZ: 3.85, camY: 0.08, rotY: 0.65,  rotX: 0.12, explode: 0.05 },
          { t: 1.00, x: 0.82,  y: 0.08, camZ: 5.15, camY: 0.18, rotY: -0.35, rotX: 0.16, explode: 0.0 }
        ];

    for (let i = 0; i < keys.length - 1; i++) {
      const a = keys[i];
      const b = keys[i + 1];
      if (s >= a.t && s <= b.t) {
        const local = THREE.MathUtils.smoothstep(s, a.t, b.t);
        return {
          x: THREE.MathUtils.lerp(a.x, b.x, local),
          y: THREE.MathUtils.lerp(a.y, b.y, local),
          camZ: THREE.MathUtils.lerp(a.camZ, b.camZ, local),
          camY: THREE.MathUtils.lerp(a.camY, b.camY, local),
          rotY: THREE.MathUtils.lerp(a.rotY, b.rotY, local),
          rotX: THREE.MathUtils.lerp(a.rotX, b.rotX, local),
          explode: THREE.MathUtils.lerp(a.explode, b.explode, local)
        };
      }
    }
    return keys[keys.length - 1];
  }

  _animate() {
    if (this.isDisposed) return;
    requestAnimationFrame(() => this._animate());

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;
    const damp = 1 - Math.exp(-6.5 * dt);

    // Smooth scroll progress & velocity
    this.scrollSmooth = THREE.MathUtils.lerp(this.scrollSmooth, this.scrollTarget, damp);
    this.scrollVelocity = THREE.MathUtils.lerp(
      this.scrollVelocity,
      Math.abs(this.scrollSmooth - this.prevScrollSmooth) * 45,
      damp
    );
    this.prevScrollSmooth = this.scrollSmooth;

    const choreo = this._sampleChoreography(this.scrollSmooth);

    // Explode Factor (scroll-synced vs manual slider override)
    const desiredExplode = this.explodeSyncScroll ? choreo.explode : this.manualExplode;
    this.explodeSmooth = THREE.MathUtils.lerp(this.explodeSmooth, desiredExplode, damp);

    // Unfold automatically whenever exploded so internals separate cleanly
    const targetFold = this.explodeSmooth > 0.12 ? 0 : this.targetFoldAmount;
    this.foldAmount = THREE.MathUtils.lerp(this.foldAmount, targetFold, damp);

    // Smoothly interpolate PBR finish colors & properties
    this.currentFinish.shellColor.lerp(this.targetFinish.shellColor, damp);
    this.currentFinish.padColor.lerp(this.targetFinish.padColor, damp);
    this.currentFinish.metalColor.lerp(this.targetFinish.metalColor, damp);
    this.currentFinish.accentColor.lerp(this.targetFinish.accentColor, damp);
    this.currentFinish.metalness = THREE.MathUtils.lerp(this.currentFinish.metalness, this.targetFinish.metalness, damp);
    this.currentFinish.roughness = THREE.MathUtils.lerp(this.currentFinish.roughness, this.targetFinish.roughness, damp);
    this.currentFinish.clearcoat = THREE.MathUtils.lerp(this.currentFinish.clearcoat, this.targetFinish.clearcoat, damp);

    // Smoothly interpolate Edition silhouette morph
    this.currentEdition.cupScale.lerp(this.targetEdition.cupScale, damp);
    this.currentEdition.bandWidthScale = THREE.MathUtils.lerp(this.currentEdition.bandWidthScale, this.targetEdition.bandWidthScale, damp);
    this.currentEdition.dockScale = THREE.MathUtils.lerp(this.currentEdition.dockScale, this.targetEdition.dockScale, damp);
    this.currentEdition.trimMetalBoost = THREE.MathUtils.lerp(this.currentEdition.trimMetalBoost, this.targetEdition.trimMetalBoost, damp);

    // Apply PBR Material Updates
    this.matShell.color.copy(this.currentFinish.shellColor);
    this.matShell.metalness = THREE.MathUtils.clamp(this.currentFinish.metalness + this.currentEdition.trimMetalBoost * 0.6, 0, 1);
    this.matShell.roughness = THREE.MathUtils.clamp(this.currentFinish.roughness - this.currentEdition.trimMetalBoost * 0.25, 0.12, 0.9);
    this.matShell.clearcoat = this.currentFinish.clearcoat;

    this.matTouchPanel.color.copy(this.currentFinish.shellColor);
    this.matTouchPanel.metalness = THREE.MathUtils.clamp(this.currentFinish.metalness + 0.08 + this.currentEdition.trimMetalBoost * 0.5, 0, 1);
    this.matPad.color.copy(this.currentFinish.padColor);
    this.matMetal.color.copy(this.currentFinish.metalColor);
    this.matAccentMetal.color.copy(this.currentFinish.accentColor);
    this.matEmissiveAccent.color.copy(this.currentFinish.accentColor);
    this.matEmissiveAccent.emissive.copy(this.currentFinish.accentColor);
    this.matEmissiveAccent.emissiveIntensity = 1.2 + this.audioEnergy * 1.8;

    this.accentRimLight.color.copy(this.currentFinish.accentColor);
    this.accentFrontLight.color.copy(this.currentFinish.accentColor);

    // Apply Shader Uniforms
    this.matHarmonicCore.uniforms.uTime.value = t;
    this.matHarmonicCore.uniforms.uAccent.value.copy(this.currentFinish.accentColor);
    this.matHarmonicCore.uniforms.uEnergy.value = this.audioEnergy + this.scrollVelocity * 0.4;

    this.particleMaterial.uniforms.uTime.value = t;
    this.particleMaterial.uniforms.uAccent.value.copy(this.currentFinish.accentColor);
    this.particleMaterial.uniforms.uVelocity.value = this.scrollVelocity;
    this.particleMaterial.uniforms.uEnergy.value = this.audioEnergy;

    // Camera & Hero Staging
    this.camera.position.z = THREE.MathUtils.lerp(this.camera.position.z, choreo.camZ, damp);
    this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, choreo.camY, damp);
    this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, this.pointerParallax.x * 0.12, damp);
    this.camera.lookAt(0, 0.05, 0);

    // Levitation & Subtle Idle Motion
    const levitateY = Math.sin(t * 1.45) * 0.045 * (1 - this.explodeSmooth * 0.5);
    this.heroAnchor.position.set(
      THREE.MathUtils.lerp(this.heroAnchor.position.x, choreo.x, damp),
      THREE.MathUtils.lerp(this.heroAnchor.position.y, choreo.y + levitateY, damp),
      0
    );

    // Drag Orbit + Pointer Parallax
    this.dragOrbit.x = THREE.MathUtils.lerp(this.dragOrbit.x, this.targetDragOrbit.x, damp);
    this.dragOrbit.y = THREE.MathUtils.lerp(this.dragOrbit.y, this.targetDragOrbit.y, damp);

    this.dragGroup.rotation.x = this.dragOrbit.x + this.pointerParallax.y * 0.06;
    this.dragGroup.rotation.y = this.dragOrbit.y + this.pointerParallax.x * 0.09;

    // Base Product Choreography Rotation
    const idleYaw = Math.sin(t * 0.55) * 0.14;
    this.productRoot.rotation.y = THREE.MathUtils.lerp(this.productRoot.rotation.y, choreo.rotY + idleYaw, damp);
    this.productRoot.rotation.x = THREE.MathUtils.lerp(this.productRoot.rotation.x, choreo.rotX, damp);

    // Edition Morphing & Hinge Folding Kinematics
    this.headbandGroup.scale.set(1, 1, this.currentEdition.bandWidthScale);
    this.dockGroup.scale.setScalar(this.currentEdition.dockScale);

    this.sideRigs.forEach((rig) => {
      // Fold earcups inward neatly beneath headband
      rig.foldPivot.rotation.z = -rig.side * this.foldAmount * 1.38;
      rig.swivelPivot.rotation.y = rig.side * this.foldAmount * 0.42;
      rig.cupAnchor.scale.copy(this.currentEdition.cupScale);
    });

    // Exploded Offset & Layer Isolation Emphasis
    this.explodeItems.forEach((item) => {
      const layerId = item.object.userData.layerId;
      let extraShift = 0;
      if (this.isolatedLayer !== 'all') {
        extraShift = layerId === this.isolatedLayer ? 0.12 : -0.05;
      }
      const effExplode = THREE.MathUtils.clamp(this.explodeSmooth + extraShift, 0, 1.2);
      item.object.position.copy(item.basePos).addScaledVector(item.offset, effExplode);
    });

    // Layer Isolation Scale / Visual Emphasis
    Object.entries(this.layerGroups).forEach(([id, objs]) => {
      const active = this.isolatedLayer === 'all' || this.isolatedLayer === id;
      objs.forEach((obj) => {
        if (obj === this.dockGroup) {
          const targetS = active ? this.currentEdition.dockScale : this.currentEdition.dockScale * 0.85;
          obj.scale.setScalar(THREE.MathUtils.lerp(obj.scale.x, targetS, damp));
        } else {
          const targetS = active ? 1.0 : 0.86;
          obj.scale.lerp(new THREE.Vector3(targetS, targetS, targetS), damp);
        }
      });
    });

    // Kinetic Phase Cancellation Rings + Audio Reactivity
    const speedMul = 1 + this.audioEnergy * 2.5 + this.scrollVelocity * 1.4;
    this.kineticRings.forEach((ring) => {
      ring.mesh.rotation[ring.axis] += dt * ring.speed * speedMul;
    });

    // Deep Architectural Orbit Rings
    this.orbitLines.forEach((line, idx) => {
      line.rotation.z += dt * (0.04 + idx * 0.015) * (idx % 2 === 0 ? 1 : -1);
    });

    this.renderer.render(this.scene, this.camera);
  }
}
