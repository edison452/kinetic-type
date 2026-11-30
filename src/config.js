/**
 * KINETIC TYPE — 文字与引擎配置
 * 可在终端运行 `npm run text` 或 `npm run text -- "第一行" "第二行"` 自动更新此处文字。
 */
export const WORDMARK_CONFIG = {
  lines: [
    'Let nature take its course',
    'and feel with your heart',
  ],

  typography: {
    fontFamily: 'Inter, Geist, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif',
    fontWeight: 760,
    lineHeight: 0.98,
    letterSpacing: -0.055,
    maxWidthRatio: 0.94,
  },

  physics: {
    maxParticlesDesktop: 140000,
    maxParticlesMobile: 54000,
    coverageDesktop: 0.70,
    coverageMobile: 0.78,
    gridCellSize: 10,
    pointerRadius: 48,
    pointerSubstep: 6,
    gridDecay: 0.972,
    introDuration: 1.75,
  },
};
