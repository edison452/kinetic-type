import {
  BufferAttribute,
  BufferGeometry,
  Color,
  OrthographicCamera,
  Points,
  Scene,
  ShaderMaterial,
  WebGLRenderer,
} from 'three';
import { FluidGrid } from './FluidGrid.js';

const DPR_CAP = 2;
const CELL_SIZE = 10;
const FORCE_RADIUS = 48;
const PATH_STEP = 6;
const FIELD_PICKUP = 0.06;
const PRESSURE_COUPLING = 0.25;
const FIELD_SPEED_CAP = 100;
const PARTICLE_SPEED_CAP = 30;
const PARTICLE_DAMPING = 0.4;
const RETURN_SPEED_THRESHOLD = 0.5;
const RETURN_RAMP_SECONDS = 0.05;
const RETURN_FORCE = 50;
const RETURN_INITIAL_STRENGTH = 0.15;
const DESKTOP_POINT_SIZE = 1.6;
const MOBILE_POINT_SIZE = 1;
const TEXT_SAMPLE_COVERAGE = 0.7;
const MAX_PARTICLES_DESKTOP = 140_000;
const MAX_PARTICLES_MOBILE = 54_000;
const BOARD_MAX_TILT_DEG = 2.8;
const BOARD_TILT_EASING = 0.08;
const BOARD_DRIFT_PX = 1.2;

const POINT_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  varying float vAlpha;

  void main() {
    vAlpha = aAlpha;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize;
  }
`;

const POINT_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  uniform vec3 uColor;
  varying float vAlpha;

  void main() {
    gl_FragColor = vec4(uColor, vAlpha);
  }
`;

function getThemeColor() {
  const raw = getComputedStyle(document.documentElement).getPropertyValue('--text').trim();
  try {
    return new Color(raw || '#ffffff');
  } catch {
    return new Color('#ffffff');
  }
}

export class ParticleWordmark {
  constructor(root, config) {
    if (root.dataset.particleInitialized === 'true') return;

    this.root = root;
    this.canvas = root.querySelector('.wordmark-canvas');
    this.source = root.querySelector('[data-particle-source]');
    this.board = root.closest('.demo-card');
    this.config = config;

    if (
      !this.canvas ||
      !this.source ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    root.dataset.particleInitialized = 'true';

    try {
      this.renderer = new WebGLRenderer({
        canvas: this.canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    this.renderer.setClearColor(0x000000, 0);
    this.scene = new Scene();
    this.camera = new OrthographicCamera();
    this.points = null;
    this.geometry = null;
    this.material = null;

    this.width = 1;
    this.height = 1;
    this.particleCount = 0;
    this.positions = new Float32Array(0);
    this.homes = new Float32Array(0);
    this.particleVelocities = new Float32Array(0);
    this.returnStartedAt = new Float64Array(0);

    this.fluid = new FluidGrid(1, 1, {
      cellSize: CELL_SIZE,
      forceRadius: FORCE_RADIUS,
      pathStep: PATH_STEP,
      pressureCoupling: PRESSURE_COUPLING,
      fieldSpeedCap: FIELD_SPEED_CAP,
      decay: 0.99,
    });

    this.sampleCanvas = document.createElement('canvas');
    this.sampleContext = this.sampleCanvas.getContext('2d', { willReadFrequently: true });

    this.pointerX = -9999;
    this.pointerY = -9999;
    this.previousX = -9999;
    this.previousY = -9999;
    this.hasPointer = false;

    this.boardTargetX = 0;
    this.boardTargetY = 0;
    this.boardCurrentX = 0;
    this.boardCurrentY = 0;

    this.animationFrame = 0;
    this.lastFrameAt = performance.now();
    this.running = false;
    this.inView = true;
    this.resizeTimer = 0;
    this.initialBuildComplete = false;
    this.entranceStartedAt = 0;

    this.syncFallbackDom();
    this.bindEvents();
    this.resize(true);
    window.setTimeout(() => {
      this.initialBuildComplete = true;
    }, 1800);
    this.start();
  }

  syncFallbackDom() {
    const lines = this.config?.lines || [];
    if (!lines.length || !this.source) return;
    this.source.innerHTML = '';
    lines.forEach((line) => {
      const p = document.createElement('p');
      p.className = 'wordmark-line';
      p.setAttribute('data-particle-line', '');
      p.textContent = line;
      this.source.appendChild(p);
    });
  }

  sampleText() {
    const ctx = this.sampleContext;
    if (!ctx) return new Float32Array(0);

    const { width, height } = this;
    this.sampleCanvas.width = width;
    this.sampleCanvas.height = height;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const sourceStyle = getComputedStyle(this.source);
    const family = sourceStyle.fontFamily || getComputedStyle(document.body).fontFamily;
    const weight = sourceStyle.fontWeight || '760';
    const lines = Array.from(this.source.querySelectorAll('[data-particle-line]'))
      .map((el) => el.textContent?.trim() || '')
      .filter(Boolean);
    if (lines.length === 0) lines.push('Let nature take its course');

    let fontSize = Math.min(height * (lines.length > 1 ? 0.19 : 0.34), width / 4.5, 132);
    ctx.font = `${weight} ${fontSize}px ${family}`;
    const measured = Math.max(...lines.map((line) => ctx.measureText(line).width));
    if (measured > width * 0.94) {
      fontSize *= (width * 0.94) / measured;
      ctx.font = `${weight} ${fontSize}px ${family}`;
    }

    const lineHeight = fontSize * 1.04;
    lines.forEach((line, index) => {
      const y = height / 2 + (index - (lines.length - 1) / 2) * lineHeight;
      ctx.fillText(line, width / 2, y);
    });

    const pixels = ctx.getImageData(0, 0, width, height).data;
    const mobile = width < 640;
    const cap = mobile ? MAX_PARTICLES_MOBILE : MAX_PARTICLES_DESKTOP;
    const step = mobile ? 1.35 : 1;
    const sampled = [];

    for (let y = 0; y < height; y += step) {
      const sampleY = Math.floor(y);
      for (let x = 0; x < width; x += step) {
        const sampleX = Math.floor(x);
        const alpha = pixels[(sampleY * width + sampleX) * 4 + 3];
        if (alpha <= 52 || sampled.length / 3 >= cap) continue;

        const coverage = mobile ? 0.78 : TEXT_SAMPLE_COVERAGE;
        const sampleHash = ((sampleX * 17 + sampleY * 31) % 100) / 100;
        if (sampleHash >= coverage) continue;

        sampled.push(
          x - width / 2 + (Math.random() - 0.5) * step * 2.4,
          height / 2 - y + (Math.random() - 0.5) * step * 2.4,
          0
        );
      }
    }

    return new Float32Array(sampled);
  }

  disposePoints() {
    if (this.points) this.scene.remove(this.points);
    this.geometry?.dispose();
    this.material?.dispose();
    this.points = null;
    this.geometry = null;
    this.material = null;
  }

  rebuild(playEntrance) {
    const sampled = this.sampleText();
    if (sampled.length === 0) return false;

    this.particleCount = sampled.length / 3;
    this.positions = new Float32Array(sampled.length);
    this.homes = new Float32Array(sampled);
    this.particleVelocities = new Float32Array(sampled.length);
    this.returnStartedAt = new Float64Array(this.particleCount);
    this.returnStartedAt.fill(-1);

    const grainSizes = new Float32Array(this.particleCount);
    const grainAlphas = new Float32Array(this.particleCount);
    this.entranceStartedAt = performance.now() / 1000;

    const ratio = Math.min(window.devicePixelRatio || 1, DPR_CAP);
    const basePointSize =
      window.innerWidth <= 1024 ? MOBILE_POINT_SIZE : DESKTOP_POINT_SIZE;

    for (let index = 0; index < this.particleCount; index++) {
      const offset = index * 3;
      if (playEntrance) {
        const distance = this.width * (0.34 + Math.random() * 0.36);
        this.positions[offset] = this.homes[offset] + distance + (Math.random() - 0.5) * 90;
        this.positions[offset + 1] =
          this.homes[offset + 1] + (Math.random() - 0.5) * this.height * 0.46;
      } else {
        this.positions[offset] = this.homes[offset];
        this.positions[offset + 1] = this.homes[offset + 1];
      }
      this.positions[offset + 2] = 0;
      grainSizes[index] = basePointSize * ratio;
      grainAlphas[index] = 1;
    }

    this.disposePoints();
    this.geometry = new BufferGeometry();
    this.geometry.setAttribute('position', new BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('aSize', new BufferAttribute(grainSizes, 1));
    this.geometry.setAttribute('aAlpha', new BufferAttribute(grainAlphas, 1));

    this.material = new ShaderMaterial({
      uniforms: { uColor: { value: getThemeColor() } },
      vertexShader: POINT_VERTEX_SHADER,
      fragmentShader: POINT_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    });

    this.points = new Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.scene.add(this.points);

    this.root.dataset.particleCount = String(this.particleCount);
    this.root.dataset.particleRenderer = 'continuous-fluid-grid';
    this.root.dataset.particleReturnMode = 'source-order-speed-handoff';
    return true;
  }

  handlePointer = (event) => {
    const bounds = this.root.getBoundingClientRect();
    const nextX = ((event.clientX - bounds.left) / Math.max(1, bounds.width)) * this.width;
    const nextY = ((event.clientY - bounds.top) / Math.max(1, bounds.height)) * this.height;
    if (nextX < 0 || nextY < 0 || nextX > this.width || nextY > this.height) return;

    this.pointerX = nextX;
    this.pointerY = nextY;
    if (!this.hasPointer) {
      this.previousX = nextX;
      this.previousY = nextY;
    }
    this.hasPointer = true;

    const isTouch = 'pointerType' in event && event.pointerType === 'touch';
    if (!isTouch) {
      this.boardTargetX = (nextX / this.width - 0.5) * 2;
      this.boardTargetY = (nextY / this.height - 0.5) * 2;
    }
  };

  injectPointerFrame() {
    if (!this.hasPointer) return;
    if (this.pointerX !== this.previousX || this.pointerY !== this.previousY) {
      this.fluid.injectPath(this.previousX, this.previousY, this.pointerX, this.pointerY);
    }
    this.previousX = this.pointerX;
    this.previousY = this.pointerY;
  }

  updateBoardTilt() {
    this.boardCurrentX += (this.boardTargetX - this.boardCurrentX) * BOARD_TILT_EASING;
    this.boardCurrentY += (this.boardTargetY - this.boardCurrentY) * BOARD_TILT_EASING;

    const tiltX = -this.boardCurrentY * BOARD_MAX_TILT_DEG;
    const tiltY = this.boardCurrentX * BOARD_MAX_TILT_DEG;
    const driftX = this.boardCurrentX * BOARD_DRIFT_PX;
    const driftY = this.boardCurrentY * BOARD_DRIFT_PX;

    this.board?.style.setProperty('--board-tilt-x', `${tiltX.toFixed(3)}deg`);
    this.board?.style.setProperty('--board-tilt-y', `${tiltY.toFixed(3)}deg`);
    this.board?.style.setProperty('--board-drift-x', `${driftX.toFixed(3)}px`);
    this.board?.style.setProperty('--board-drift-y', `${driftY.toFixed(3)}px`);
  }

  updateParticles(time, delta) {
    const {
      particleCount,
      positions,
      homes,
      particleVelocities,
      returnStartedAt,
      width,
      height,
      fluid,
    } = this;

    const { cols, rows, fieldX, fieldY } = fluid;
    let movingParticles = 0;
    let maximumDisplacement = 0;

    for (let index = 0; index < particleCount; index++) {
      const offset = index * 3;
      const entranceAge = time - this.entranceStartedAt;
      if (!this.initialBuildComplete && entranceAge < 1.75) {
        const progress = Math.min(1, Math.max(0, entranceAge / 1.75));
        const eased = 1 - Math.pow(1 - progress, 3);
        const settle = 0.018 + eased * 0.075;
        positions[offset] += (homes[offset] - positions[offset]) * settle;
        positions[offset + 1] += (homes[offset + 1] - positions[offset + 1]) * settle;
        particleVelocities[offset] = 0;
        particleVelocities[offset + 1] = 0;
        continue;
      }

      const screenX = Math.min(width - 1, Math.max(0, positions[offset] + width / 2));
      const screenY = Math.min(height - 1, Math.max(0, height / 2 - positions[offset + 1]));
      const column = Math.min(cols - 1, Math.max(0, Math.floor(screenX / CELL_SIZE)));
      const row = Math.min(rows - 1, Math.max(0, Math.floor(screenY / CELL_SIZE)));
      const index00 = fluid.cellIndex(column, row);
      const index10 = fluid.cellIndex(column + 1, row);
      const index01 = fluid.cellIndex(column, row + 1);
      const fractionX = (screenX % CELL_SIZE) / CELL_SIZE;
      const fractionY = (screenY % CELL_SIZE) / CELL_SIZE;

      let speed = Math.hypot(particleVelocities[offset], particleVelocities[offset + 1]);
      if (speed > RETURN_SPEED_THRESHOLD) {
        returnStartedAt[index] = -1;
      } else if (returnStartedAt[index] < 0) {
        returnStartedAt[index] = time;
      }

      if (returnStartedAt[index] >= 0) {
        const returnAge = Math.min(1, (time - returnStartedAt[index]) / RETURN_RAMP_SECONDS);
        const smoothReturn = returnAge * returnAge * (3 - 2 * returnAge);
        const spring =
          RETURN_FORCE *
          delta *
          (RETURN_INITIAL_STRENGTH + (1 - RETURN_INITIAL_STRENGTH) * smoothReturn);
        particleVelocities[offset] += (homes[offset] - positions[offset]) * spring;
        particleVelocities[offset + 1] += (homes[offset + 1] - positions[offset + 1]) * spring;
      }

      // Source-order speed handoff: apply damped velocity check first, then pick up current fluid field
      particleVelocities[offset] +=
        ((1 - fractionX) * fieldX[index00] +
          fractionX * fieldX[index10] +
          fractionY * fieldX[index01]) *
        FIELD_PICKUP;
      particleVelocities[offset + 1] -=
        ((1 - fractionY) * fieldY[index00] +
          fractionX * fieldY[index10] +
          fractionY * fieldY[index01]) *
        FIELD_PICKUP;

      speed = Math.hypot(particleVelocities[offset], particleVelocities[offset + 1]);
      if (speed > PARTICLE_SPEED_CAP) {
        particleVelocities[offset] *= PARTICLE_SPEED_CAP / speed;
        particleVelocities[offset + 1] *= PARTICLE_SPEED_CAP / speed;
      }

      positions[offset] += particleVelocities[offset];
      positions[offset + 1] += particleVelocities[offset + 1];
      particleVelocities[offset] *= PARTICLE_DAMPING;
      particleVelocities[offset + 1] *= PARTICLE_DAMPING;

      const displacement = Math.hypot(
        positions[offset] - homes[offset],
        positions[offset + 1] - homes[offset + 1]
      );
      if (displacement > 0.5) movingParticles++;
      if (displacement > maximumDisplacement) maximumDisplacement = displacement;
    }

    this.root.dataset.particleMovingCount = String(movingParticles);
    this.root.dataset.particleMaxDisplacement = maximumDisplacement.toFixed(2);
    const attribute = this.geometry?.getAttribute('position');
    if (attribute) attribute.needsUpdate = true;
  }

  animate = (now) => {
    if (!this.running) return;
    const time = now / 1000;
    const delta = Math.min(0.05, Math.max(0.001, (now - this.lastFrameAt) / 1000));
    this.lastFrameAt = now;

    this.updateBoardTilt();
    this.injectPointerFrame();
    this.fluid.update(time);
    this.updateParticles(time, delta);
    this.renderer.render(this.scene, this.camera);

    this.animationFrame = requestAnimationFrame(this.animate);
  };

  start() {
    if (this.running || !this.inView || document.hidden) return;
    this.running = true;
    this.lastFrameAt = performance.now();
    this.animationFrame = requestAnimationFrame(this.animate);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.animationFrame);
  }

  resize(playEntrance = false) {
    this.width = Math.max(1, Math.round(this.root.clientWidth));
    this.height = Math.max(1, Math.round(this.root.clientHeight));
    if (this.width < 10 || this.height < 10) return;

    const ratio = Math.min(window.devicePixelRatio || 1, DPR_CAP);
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(this.width, this.height, false);
    this.camera = new OrthographicCamera(
      -this.width / 2,
      this.width / 2,
      this.height / 2,
      -this.height / 2,
      0.1,
      10
    );
    this.camera.position.z = 1;
    this.fluid.resize(this.width, this.height);

    if (this.rebuild(playEntrance)) {
      this.root.classList.add('is-live');
      if (!playEntrance) this.entranceStartedAt = -Infinity;
    }
  }

  bindEvents() {
    this.root.addEventListener('pointerenter', this.handlePointer);
    this.root.addEventListener('pointermove', this.handlePointer);
    this.root.addEventListener('click', this.handlePointer);
    this.root.addEventListener('pointerleave', () => {
      this.hasPointer = false;
      this.pointerX = this.pointerY = this.previousX = this.previousY = -9999;
      this.boardTargetX = 0;
      this.boardTargetY = 0;
    });

    const resizeObserver = new ResizeObserver(() => {
      if (!this.initialBuildComplete) return;
      window.clearTimeout(this.resizeTimer);
      this.resizeTimer = window.setTimeout(() => {
        if (
          Math.abs(Math.round(this.root.clientWidth) - this.width) < 2 &&
          Math.abs(Math.round(this.root.clientHeight) - this.height) < 2
        ) {
          return;
        }
        this.resize(false);
      }, 180);
    });
    resizeObserver.observe(this.root);

    const intersectionObserver = new IntersectionObserver((entries) => {
      this.inView = entries[0]?.isIntersecting ?? true;
      if (this.inView) this.start();
      else this.stop();
    });
    intersectionObserver.observe(this.root);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.stop();
      else this.start();
    });

    this.canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      this.stop();
      this.root.classList.remove('is-live');
    });
  }
}
