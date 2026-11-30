/**
 * 2D Pressure-Propagation Fluid Velocity Grid
 * Adapted from the MIT-licensed fluid-grid model (see THIRD_PARTY_NOTICES.md).
 *
 * 10px 单元格二维速度场 + 8 邻域压力传播，还原大量粒子随轨迹大范围飘散、翻涌并缓慢衰减的流体手感。
 */
export class FluidGrid {
  constructor(width, height, options = {}) {
    this.cellSize = options.cellSize ?? 10;
    this.forceRadius = options.forceRadius ?? 48;
    this.pathStep = options.pathStep ?? 6;
    this.pressureCoupling = options.pressureCoupling ?? 0.25;
    this.fieldSpeedCap = options.fieldSpeedCap ?? 100;
    this.decay = options.decay ?? 0.99;
    this.resize(width, height);
  }

  resize(width, height) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.cols = Math.max(1, Math.ceil(this.width / this.cellSize));
    this.rows = Math.max(1, Math.ceil(this.height / this.cellSize));
    const length = this.cols * this.rows;

    this.fieldX = new Float32Array(length);
    this.fieldY = new Float32Array(length);
    this.nextFieldX = new Float32Array(length);
    this.nextFieldY = new Float32Array(length);
    this.pressure = new Float32Array(length);
  }

  cellIndex(column, row) {
    const r = Math.min(this.rows - 1, Math.max(0, row));
    const c = Math.min(this.cols - 1, Math.max(0, column));
    return r * this.cols + c;
  }

  injectPoint(x, y, deltaX, deltaY) {
    const { cellSize, forceRadius, cols, rows, fieldX, fieldY } = this;
    const left = Math.max(0, Math.floor((x - forceRadius) / cellSize));
    const right = Math.min(cols - 1, Math.ceil((x + forceRadius) / cellSize));
    const top = Math.max(0, Math.floor((y - forceRadius) / cellSize));
    const bottom = Math.min(rows - 1, Math.ceil((y + forceRadius) / cellSize));

    for (let row = top; row <= bottom; row++) {
      for (let column = left; column <= right; column++) {
        const centerX = column * cellSize;
        const centerY = row * cellSize;
        const dx = centerX - x;
        const dy = centerY - y;
        let distance = Math.hypot(dx, dy);
        if (distance >= forceRadius) continue;
        distance = Math.max(4, distance);
        const multiplier = forceRadius / distance;
        const index = row * cols + column;
        fieldX[index] += deltaX * multiplier;
        fieldY[index] += deltaY * multiplier;
      }
    }
  }

  injectPath(fromX, fromY, toX, toY) {
    const deltaX = toX - fromX;
    const deltaY = toY - fromY;
    const steps = Math.max(1, Math.ceil(Math.hypot(deltaX, deltaY) / this.pathStep));
    for (let step = 0; step <= steps; step++) {
      const progress = step / steps;
      this.injectPoint(fromX + deltaX * progress, fromY + deltaY * progress, deltaX, deltaY);
    }
  }

  update(time) {
    const {
      cols,
      rows,
      cellSize,
      pressureCoupling,
      fieldSpeedCap,
      decay,
      fieldX,
      fieldY,
      nextFieldX,
      nextFieldY,
      pressure,
    } = this;

    // Pass 1: ambient gentle drift + 8-neighbor Sobel pressure accumulation
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < cols; column++) {
        const index = row * cols + column;
        fieldX[index] += 0.005 * Math.sin(row * cellSize * 0.005 + time * 0.06);
        fieldY[index] += 0.005 * Math.cos(column * cellSize * 0.005 - time * 0.066);

        const upperLeft = this.cellIndex(column - 1, row - 1);
        const left = this.cellIndex(column - 1, row);
        const lowerLeft = this.cellIndex(column - 1, row + 1);
        const upperRight = this.cellIndex(column + 1, row - 1);
        const right = this.cellIndex(column + 1, row);
        const lowerRight = this.cellIndex(column + 1, row + 1);
        const up = this.cellIndex(column, row - 1);
        const down = this.cellIndex(column, row + 1);

        const horizontal =
          0.5 * fieldX[upperLeft] +
          fieldX[left] +
          0.5 * fieldX[lowerLeft] -
          0.5 * fieldX[upperRight] -
          fieldX[right] -
          0.5 * fieldX[lowerRight];
        const vertical =
          0.5 * fieldY[upperLeft] +
          fieldY[up] +
          0.5 * fieldY[upperRight] -
          0.5 * fieldY[lowerLeft] -
          fieldY[down] -
          0.5 * fieldY[lowerRight];
        pressure[index] = (horizontal + vertical) * pressureCoupling;
      }
    }

    // Pass 2: pressure gradient propagation + speed cap + 0.99 decay
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < cols; column++) {
        const index = row * cols + column;
        const upperLeft = this.cellIndex(column - 1, row - 1);
        const left = this.cellIndex(column - 1, row);
        const lowerLeft = this.cellIndex(column - 1, row + 1);
        const upperRight = this.cellIndex(column + 1, row - 1);
        const right = this.cellIndex(column + 1, row);
        const lowerRight = this.cellIndex(column + 1, row + 1);
        const up = this.cellIndex(column, row - 1);
        const down = this.cellIndex(column, row + 1);

        let velocityX =
          fieldX[index] +
          (0.5 * pressure[upperLeft] +
            pressure[left] +
            0.5 * pressure[lowerLeft] -
            0.5 * pressure[upperRight] -
            pressure[right] -
            0.5 * pressure[lowerRight]) *
            pressureCoupling;
        let velocityY =
          fieldY[index] +
          (0.5 * pressure[upperLeft] +
            pressure[up] +
            0.5 * pressure[upperRight] -
            0.5 * pressure[lowerLeft] -
            pressure[down] -
            0.5 * pressure[lowerRight]) *
            pressureCoupling;

        const speed = Math.hypot(velocityX, velocityY);
        if (speed > fieldSpeedCap) {
          velocityX *= fieldSpeedCap / speed;
          velocityY *= fieldSpeedCap / speed;
        }
        nextFieldX[index] = velocityX * decay;
        nextFieldY[index] = velocityY * decay;
      }
    }

    this.fieldX = nextFieldX;
    this.fieldY = nextFieldY;
    this.nextFieldX = fieldX;
    this.nextFieldY = fieldY;
  }
}
