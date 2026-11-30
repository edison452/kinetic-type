/**
 * 2D Eulerian Fluid Velocity Grid
 * 10px 单元格二维流体速度场：鼠标沿 6px 子步注入动量，通过半拉格朗日平流与 4 邻域扩散产生丝滑尾迹。
 */
export class FluidGrid {
  constructor(width, height, cellSize = 10) {
    this.cellSize = cellSize;
    this.resize(width, height);
  }

  resize(width, height) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.cols = Math.max(4, Math.ceil(this.width / this.cellSize) + 1);
    this.rows = Math.max(4, Math.ceil(this.height / this.cellSize) + 1);
    const size = this.cols * this.rows;

    this.vx = new Float32Array(size);
    this.vy = new Float32Array(size);
    this.nextVx = new Float32Array(size);
    this.nextVy = new Float32Array(size);
  }

  clear() {
    this.vx.fill(0);
    this.vy.fill(0);
    this.nextVx.fill(0);
    this.nextVy.fill(0);
  }

  /**
   * 沿指针轨迹每 6px 子步注入动量，还原连续的流体尾迹扰动
   */
  injectLine(x0, y0, x1, y1, radius = 48, substep = 6) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.001) return;

    const steps = Math.max(1, Math.min(24, Math.ceil(dist / substep)));
    const maxStepSpeed = 24;
    const stepMag = Math.min(maxStepSpeed, (dist / steps) * 1.15);
    const ix = (dx / dist) * stepMag;
    const iy = (dy / dist) * stepMag;

    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      this.injectPoint(x0 + dx * t, y0 + dy * t, ix, iy, radius);
    }
  }

  injectPoint(px, py, forceX, forceY, radius = 48) {
    const cellRadius = Math.ceil(radius / this.cellSize);
    const cx = Math.floor(px / this.cellSize);
    const cy = Math.floor(py / this.cellSize);
    const radiusSq = radius * radius;

    const minX = Math.max(1, cx - cellRadius);
    const maxX = Math.min(this.cols - 2, cx + cellRadius);
    const minY = Math.max(1, cy - cellRadius);
    const maxY = Math.min(this.rows - 2, cy + cellRadius);

    for (let gy = minY; gy <= maxY; gy++) {
      const dy = gy * this.cellSize - py;
      const rowOffset = gy * this.cols;
      for (let gx = minX; gx <= maxX; gx++) {
        const dx = gx * this.cellSize - px;
        const dSq = dx * dx + dy * dy;
        if (dSq >= radiusSq) continue;

        const d = Math.sqrt(dSq);
        const falloff = Math.pow(1 - d / radius, 1.5);
        const idx = rowOffset + gx;
        this.vx[idx] += forceX * falloff;
        this.vy[idx] += forceY * falloff;
      }
    }
  }

  injectClickBurst(px, py, radius = 72, strength = 14) {
    const cellRadius = Math.ceil(radius / this.cellSize);
    const cx = Math.floor(px / this.cellSize);
    const cy = Math.floor(py / this.cellSize);
    const radiusSq = radius * radius;

    const minX = Math.max(1, cx - cellRadius);
    const maxX = Math.min(this.cols - 2, cx + cellRadius);
    const minY = Math.max(1, cy - cellRadius);
    const maxY = Math.min(this.rows - 2, cy + cellRadius);

    for (let gy = minY; gy <= maxY; gy++) {
      const dy = gy * this.cellSize - py;
      const rowOffset = gy * this.cols;
      for (let gx = minX; gx <= maxX; gx++) {
        const dx = gx * this.cellSize - px;
        const dSq = dx * dx + dy * dy;
        if (dSq < 1 || dSq >= radiusSq) continue;

        const d = Math.sqrt(dSq);
        const falloff = 1 - d / radius;
        const idx = rowOffset + gx;
        this.vx[idx] += (dx / d) * strength * falloff;
        this.vy[idx] += (dy / d) * strength * falloff;
      }
    }
  }

  /**
   * 半拉格朗日平流 + 4 邻域粘性扩散 + 微弱环境漂流 + 自然衰减（无条件稳定）
   */
  step(time, decay = 0.968, maxSpeed = 80) {
    const { cols, rows, vx, vy, nextVx, nextVy } = this;
    const maxCol = cols - 2.001;
    const maxRow = rows - 2.001;
    const phase = time * 0.5;
    const advectScale = 0.13;

    for (let y = 1; y < rows - 1; y++) {
      const row = y * cols;
      const ny = y * 0.14;
      for (let x = 1; x < cols - 1; x++) {
        const i = row + x;

        const srcX = Math.max(1, Math.min(maxCol, x - vx[i] * advectScale));
        const srcY = Math.max(1, Math.min(maxRow, y - vy[i] * advectScale));
        const x0 = Math.floor(srcX);
        const y0 = Math.floor(srcY);
        const tx = srcX - x0;
        const ty = srcY - y0;

        const i00 = y0 * cols + x0;
        const i10 = i00 + 1;
        const i01 = i00 + cols;
        const i11 = i01 + 1;

        const w00 = (1 - tx) * (1 - ty);
        const w10 = tx * (1 - ty);
        const w01 = (1 - tx) * ty;
        const w11 = tx * ty;

        const advVx = vx[i00] * w00 + vx[i10] * w10 + vx[i01] * w01 + vx[i11] * w11;
        const advVy = vy[i00] * w00 + vy[i10] * w10 + vy[i01] * w01 + vy[i11] * w11;

        const avgVx = (vx[i - 1] + vx[i + 1] + vx[i - cols] + vx[i + cols]) * 0.25;
        const avgVy = (vy[i - 1] + vy[i + 1] + vy[i - cols] + vy[i + cols]) * 0.25;

        const driftX = Math.sin(ny + phase) * 0.0025;
        const driftY = Math.cos(x * 0.14 - phase * 0.8) * 0.002;

        let nvx = (advVx * 0.76 + avgVx * 0.24 + driftX) * decay;
        let nvy = (advVy * 0.76 + avgVy * 0.24 + driftY) * decay;

        const speedSq = nvx * nvx + nvy * nvy;
        if (speedSq > maxSpeed * maxSpeed) {
          const s = maxSpeed / Math.sqrt(speedSq);
          nvx *= s;
          nvy *= s;
        }

        nextVx[i] = nvx;
        nextVy[i] = nvy;
      }
    }

    this.vx = nextVx;
    this.vy = nextVy;
    this.nextVx = vx;
    this.nextVy = vy;
  }

  sample(px, py, out) {
    const gx = Math.max(0, Math.min(this.cols - 2.001, px / this.cellSize));
    const gy = Math.max(0, Math.min(this.rows - 2.001, py / this.cellSize));

    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const tx = gx - x0;
    const ty = gy - y0;

    const i00 = y0 * this.cols + x0;
    const i10 = i00 + 1;
    const i01 = i00 + this.cols;
    const i11 = i01 + 1;

    const w00 = (1 - tx) * (1 - ty);
    const w10 = tx * (1 - ty);
    const w01 = (1 - tx) * ty;
    const w11 = tx * ty;

    out.x = this.vx[i00] * w00 + this.vx[i10] * w10 + this.vx[i01] * w01 + this.vx[i11] * w11;
    out.y = this.vy[i00] * w00 + this.vy[i10] * w10 + this.vy[i01] * w01 + this.vy[i11] * w11;
  }
}
