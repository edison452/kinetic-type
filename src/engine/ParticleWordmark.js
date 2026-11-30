import * as THREE from 'three';
import { FluidGrid } from './FluidGrid.js';

const VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  varying float vAlpha;

  void main() {
    vAlpha = aAlpha;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;
  uniform vec3 uColor;
  varying float vAlpha;

  void main() {
    gl_FragColor = vec4(uColor, vAlpha);
  }
`;

export class ParticleWordmark {
  constructor(container, config) {
    this.container = container;
    this.canvas = container.querySelector('.wordmark-canvas');
    this.cardEl = document.getElementById('demo-card');
    this.config = config;
    this.lines = [...config.lines];

    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.isVisible = true;
    this.isRunning = false;
    this.rafId = null;

    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.particleCount = 0;

    this.introElapsed = 0;
    this.introActive = true;

    this.pointer = { x: 0, y: 0, prevX: 0, prevY: 0, active: false };
    this.tilt = {
      x: 0,
      y: 0,
      targetX: 0,
      targetY: 0,
      driftX: 0,
      driftY: 0,
      targetDriftX: 0,
      targetDriftY: 0,
    };
    this.sampleVec = { x: 0, y: 0 };

    if (this.reducedMotion) {
      this.syncFallbackDom();
      return;
    }

    this.initThree();
    this.bindEvents();
    this.syncFallbackDom();
    this.rebuild();
    this.start();
  }

  initThree() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setClearColor(0x000000, 0);

    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
    this.camera.position.z = 1;

    const textColor = getComputedStyle(document.documentElement).getPropertyValue('--text').trim() || '#ffffff';
    this.uniforms = {
      uColor: { value: new THREE.Color(textColor) },
    };

    this.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms: this.uniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
  }

  syncFallbackDom() {
    const sourceEl = this.container.querySelector('[data-particle-source]');
    if (!sourceEl) return;
    sourceEl.innerHTML = '';
    this.lines.forEach((line) => {
      const p = document.createElement('p');
      p.className = 'wordmark-line';
      p.setAttribute('data-particle-line', '');
      p.textContent = line;
      sourceEl.appendChild(p);
    });
  }

  rebuild() {
    const rect = this.container.getBoundingClientRect();
    this.width = Math.max(320, Math.floor(rect.width || window.innerWidth));
    this.height = Math.max(240, Math.floor(rect.height || window.innerHeight));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(this.width, this.height, false);

    this.camera.left = -this.width / 2;
    this.camera.right = this.width / 2;
    this.camera.top = this.height / 2;
    this.camera.bottom = -this.height / 2;
    this.camera.updateProjectionMatrix();

    this.fluid = new FluidGrid(this.width, this.height, this.config.physics.gridCellSize);

    const sampled = this.sampleTypography();
    this.buildGeometry(sampled);

    this.container.classList.add('is-live');
    this.container.dataset.particleInitialized = 'true';
    this.container.dataset.particleCount = String(this.particleCount);
  }

  sampleTypography() {
    const { typography, physics } = this.config;
    const isNarrow = this.width < 640;
    const maxParticles = isNarrow ? physics.maxParticlesMobile : physics.maxParticlesDesktop;
    const coverage = isNarrow ? physics.coverageMobile : physics.coverageDesktop;

    const offscreen = document.createElement('canvas');
    offscreen.width = this.width;
    offscreen.height = this.height;
    const ctx = offscreen.getContext('2d', { willReadFrequently: true });

    let fontSize = Math.min(this.width * 0.125, this.height * 0.24, 152);
    const maxAllowedWidth = this.width * typography.maxWidthRatio;
    const minFontSize = 22;

    const measureLongest = (size) => {
      ctx.font = `${typography.fontWeight} ${size}px ${typography.fontFamily}`;
      let longest = 0;
      for (const line of this.lines) {
        const metrics = ctx.measureText(line);
        const spacing = line.length * size * typography.letterSpacing;
        longest = Math.max(longest, metrics.width + spacing);
      }
      return longest;
    };

    while (fontSize > minFontSize && measureLongest(fontSize) > maxAllowedWidth) {
      fontSize *= 0.94;
    }

    const maxBlockHeight = this.height * 0.60;
    const lineStep = fontSize * typography.lineHeight;
    if (lineStep * this.lines.length > maxBlockHeight) {
      fontSize *= maxBlockHeight / (lineStep * this.lines.length);
    }

    ctx.clearRect(0, 0, this.width, this.height);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `${typography.fontWeight} ${fontSize}px ${typography.fontFamily}`;

    const finalLineStep = fontSize * typography.lineHeight;
    const totalH = finalLineStep * (this.lines.length - 1);
    const startY = this.height * 0.5 - totalH * 0.5;

    this.lines.forEach((line, idx) => {
      const y = startY + idx * finalLineStep;
      this.drawTrackedText(ctx, line, this.width * 0.5, y, fontSize * typography.letterSpacing);
    });

    const imageData = ctx.getImageData(0, 0, this.width, this.height).data;

    let rawCount = 0;
    for (let i = 3; i < imageData.length; i += 4) {
      if (imageData[i] > 52) rawCount++;
    }

    const effectiveCoverage = Math.min(coverage, maxParticles / Math.max(1, rawCount));
    const points = [];

    for (let y = 0; y < this.height; y++) {
      const rowOffset = y * this.width * 4;
      for (let x = 0; x < this.width; x++) {
        const alphaByte = imageData[rowOffset + x * 4 + 3];
        if (alphaByte <= 52) continue;

        const hash = ((x * 17 + y * 31) % 100) / 100;
        if (hash >= effectiveCoverage) continue;

        points.push({
          x: x + (Math.random() - 0.5) * 0.85,
          y: y + (Math.random() - 0.5) * 0.85,
          alpha: Math.min(1, alphaByte / 255),
        });

        if (points.length >= maxParticles) break;
      }
      if (points.length >= maxParticles) break;
    }

    return points;
  }

  drawTrackedText(ctx, text, centerX, y, trackingPx) {
    if (Math.abs(trackingPx) < 0.25) {
      ctx.fillText(text, centerX, y);
      return;
    }
    const chars = Array.from(text);
    const widths = chars.map((ch) => ctx.measureText(ch).width);
    const totalWidth = widths.reduce((a, b) => a + b, 0) + trackingPx * Math.max(0, chars.length - 1);
    let cursorX = centerX - totalWidth * 0.5;
    ctx.textAlign = 'left';
    for (let i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], cursorX, y);
      cursorX += widths[i] + trackingPx;
    }
    ctx.textAlign = 'center';
  }

  buildGeometry(points) {
    if (this.pointsMesh) {
      this.scene.remove(this.pointsMesh);
      this.pointsMesh.geometry.dispose();
    }

    const count = points.length;
    this.particleCount = count;

    this.homeX = new Float32Array(count);
    this.homeY = new Float32Array(count);
    this.startX = new Float32Array(count);
    this.startY = new Float32Array(count);
    this.posX = new Float32Array(count);
    this.posY = new Float32Array(count);
    this.velX = new Float32Array(count);
    this.velY = new Float32Array(count);
    this.returnBlend = new Float32Array(count).fill(1);

    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const alphas = new Float32Array(count);

    // Crisp pixel-grain size matching voidtype (1.6 * dpr desktop, 1.0 * dpr <=1024px)
    const pointSize = (this.width <= 1024 ? 1.0 : 1.6) * this.dpr;
    const halfW = this.width * 0.5;
    const halfH = this.height * 0.5;

    for (let i = 0; i < count; i++) {
      const p = points[i];
      this.homeX[i] = p.x;
      this.homeY[i] = p.y;

      // Scatter across right & vertical field for 1.75s cubic ease-out gather
      const sx = p.x + Math.random() * this.width * 0.42;
      const sy = p.y + (Math.random() - 0.5) * this.height * 0.65;

      this.startX[i] = sx;
      this.startY[i] = sy;
      this.posX[i] = sx;
      this.posY[i] = sy;

      positions[i * 3 + 0] = sx - halfW;
      positions[i * 3 + 1] = halfH - sy;
      positions[i * 3 + 2] = 0;

      sizes[i] = pointSize;
      alphas[i] = p.alpha;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));

    this.positionAttr = geometry.attributes.position;

    this.pointsMesh = new THREE.Points(geometry, this.material);
    this.pointsMesh.frustumCulled = false;
    this.scene.add(this.pointsMesh);

    this.introElapsed = 0;
    this.introActive = true;
  }

  bindEvents() {
    const getLocalPos = (e) => {
      const rect = this.container.getBoundingClientRect();
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
    };

    this.container.addEventListener(
      'pointerenter',
      (e) => {
        const pt = getLocalPos(e);
        this.pointer.x = pt.x;
        this.pointer.y = pt.y;
        this.pointer.prevX = pt.x;
        this.pointer.prevY = pt.y;
        this.pointer.active = true;
      },
      { passive: true }
    );

    this.container.addEventListener(
      'pointermove',
      (e) => {
        const pt = getLocalPos(e);
        if (!this.pointer.active) {
          this.pointer.prevX = pt.x;
          this.pointer.prevY = pt.y;
          this.pointer.active = true;
        }

        if (this.fluid) {
          this.fluid.injectLine(
            this.pointer.prevX,
            this.pointer.prevY,
            pt.x,
            pt.y,
            this.config.physics.pointerRadius,
            this.config.physics.pointerSubstep
          );
        }

        this.pointer.prevX = pt.x;
        this.pointer.prevY = pt.y;
        this.pointer.x = pt.x;
        this.pointer.y = pt.y;

        // Subtle 3D perspective card tilt (max 2.8deg, max drift 1.2px)
        const nx = (pt.x / Math.max(1, this.width)) * 2 - 1;
        const ny = (pt.y / Math.max(1, this.height)) * 2 - 1;
        this.tilt.targetX = -ny * 2.8;
        this.tilt.targetY = nx * 2.8;
        this.tilt.targetDriftX = nx * 1.2;
        this.tilt.targetDriftY = ny * 1.2;
      },
      { passive: true }
    );

    this.container.addEventListener(
      'pointerleave',
      () => {
        this.pointer.active = false;
        this.tilt.targetX = 0;
        this.tilt.targetY = 0;
        this.tilt.targetDriftX = 0;
        this.tilt.targetDriftY = 0;
      },
      { passive: true }
    );

    this.container.addEventListener('click', (e) => {
      const pt = getLocalPos(e);
      if (this.fluid) {
        this.fluid.injectClickBurst(pt.x, pt.y, 76, 15);
      }
    });

    let resizeTimer = null;
    this.resizeObserver = new ResizeObserver(() => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => this.rebuild(), 180);
    });
    this.resizeObserver.observe(this.container);

    this.intersectionObserver = new IntersectionObserver(
      (entries) => {
        this.isVisible = entries[0]?.isIntersecting ?? true;
        if (this.isVisible) this.start();
        else this.stop();
      },
      { threshold: 0.01 }
    );
    this.intersectionObserver.observe(this.container);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.stop();
      else if (this.isVisible) this.start();
    });

    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.stop();
    });
  }

  start() {
    if (this.isRunning || this.reducedMotion) return;
    this.isRunning = true;
    this.lastTime = performance.now();
    this.tick(this.lastTime);
  }

  stop() {
    this.isRunning = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  tick = (now) => {
    if (!this.isRunning) return;
    this.rafId = requestAnimationFrame(this.tick);

    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    this.updateTilt();
    this.fluid.step(now * 0.001, this.config.physics.gridDecay);
    this.updateParticles(dt);

    this.renderer.render(this.scene, this.camera);
  };

  updateTilt() {
    const lerp = 0.08;
    this.tilt.x += (this.tilt.targetX - this.tilt.x) * lerp;
    this.tilt.y += (this.tilt.targetY - this.tilt.y) * lerp;
    this.tilt.driftX += (this.tilt.targetDriftX - this.tilt.driftX) * lerp;
    this.tilt.driftY += (this.tilt.targetDriftY - this.tilt.driftY) * lerp;

    if (this.cardEl) {
      this.cardEl.style.setProperty('--board-tilt-x', `${this.tilt.x.toFixed(3)}deg`);
      this.cardEl.style.setProperty('--board-tilt-y', `${this.tilt.y.toFixed(3)}deg`);
      this.cardEl.style.setProperty('--board-drift-x', `${this.tilt.driftX.toFixed(2)}px`);
      this.cardEl.style.setProperty('--board-drift-y', `${this.tilt.driftY.toFixed(2)}px`);
    }
  }

  updateParticles(dt) {
    const count = this.particleCount;
    if (!count) return;

    const posArr = this.positionAttr.array;
    const halfW = this.width * 0.5;
    const halfH = this.height * 0.5;
    const { introDuration } = this.config.physics;

    if (this.introActive) {
      this.introElapsed += dt;
      const rawT = Math.min(1, this.introElapsed / introDuration);
      const easeOut = 1 - Math.pow(1 - rawT, 3);

      for (let i = 0; i < count; i++) {
        const x = this.startX[i] + (this.homeX[i] - this.startX[i]) * easeOut;
        const y = this.startY[i] + (this.homeY[i] - this.startY[i]) * easeOut;
        this.posX[i] = x;
        this.posY[i] = y;
        posArr[i * 3 + 0] = x - halfW;
        posArr[i * 3 + 1] = halfH - y;
      }

      if (rawT >= 1) {
        this.introActive = false;
      }
      this.positionAttr.needsUpdate = true;
      return;
    }

    const sampleVec = this.sampleVec;
    const maxParticleSpeed = 30;
    const drag = 0.90;

    for (let i = 0; i < count; i++) {
      let x = this.posX[i];
      let y = this.posY[i];
      let vx = this.velX[i];
      let vy = this.velY[i];

      this.fluid.sample(x, y, sampleVec);
      const fx = sampleVec.x;
      const fy = sampleVec.y;
      const fluidMag = Math.hypot(fx, fy);

      vx += fx * 0.11;
      vy += fy * 0.11;

      const speedSq = vx * vx + vy * vy;
      if (speedSq > maxParticleSpeed * maxParticleSpeed) {
        const s = maxParticleSpeed / Math.sqrt(speedSq);
        vx *= s;
        vy *= s;
      }

      vx *= drag;
      vy *= drag;

      // Speed-handoff elastic return: glide freely with fluid wake, then smoothly spring home once flow calms
      let rb = this.returnBlend[i];
      if (fluidMag > 0.55) {
        rb *= 0.72;
      } else if (speedSq < 5.0) {
        rb = Math.min(1, rb + 0.045);
      }
      this.returnBlend[i] = rb;

      const dxHome = this.homeX[i] - x;
      const dyHome = this.homeY[i] - y;
      const distHomeSq = dxHome * dxHome + dyHome * dyHome;

      if (distHomeSq > 0.0025) {
        const smooth = rb * rb * (3 - 2 * rb);
        const springK = 0.006 + smooth * 0.115;
        vx += dxHome * springK;
        vy += dyHome * springK;
      }

      x += vx;
      y += vy;

      this.posX[i] = x;
      this.posY[i] = y;
      this.velX[i] = vx;
      this.velY[i] = vy;

      posArr[i * 3 + 0] = x - halfW;
      posArr[i * 3 + 1] = halfH - y;
    }

    this.positionAttr.needsUpdate = true;
  }
}
