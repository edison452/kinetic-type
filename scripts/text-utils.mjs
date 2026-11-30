import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const rootDir = path.resolve(__dirname, '..');
const configPath = path.join(rootDir, 'src', 'config.js');
const htmlPath = path.join(rootDir, 'index.html');

export const DEFAULT_LINES = [
  'Let nature take its course',
  'and feel with your heart',
];

function escapeHtml(str) {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function escapeJsString(str) {
  return str.replaceAll('\\', '\\\\').replaceAll("'", "\\'");
}

/**
 * 同步更新 src/config.js 与 index.html 中的文字内容
 */
export function updateTextFiles(lines) {
  const cleaned = lines.map((s) => s.trim()).filter(Boolean);
  if (cleaned.length === 0) return [];

  // 1. Update src/config.js
  const configSrc = fs.readFileSync(configPath, 'utf8');
  const linesBlock = cleaned.map((l) => `    '${escapeJsString(l)}',`).join('\n');
  const updatedConfig = configSrc.replace(
    /lines:\s*\[[\s\S]*?\],/,
    `lines: [\n${linesBlock}\n  ],`
  );
  fs.writeFileSync(configPath, updatedConfig, 'utf8');

  // 2. Update index.html fallback & title
  const htmlSrc = fs.readFileSync(htmlPath, 'utf8');
  const fallbackHtml = cleaned
    .map((l) => `            <p class="wordmark-line" data-particle-line>${escapeHtml(l)}</p>`)
    .join('\n');

  let updatedHtml = htmlSrc.replace(
    /<title>[\s\S]*?<\/title>/,
    `<title>KINETIC TYPE · ${escapeHtml(cleaned[0])}</title>`
  );
  updatedHtml = updatedHtml.replace(
    /aria-label="[^"]*"/,
    `aria-label="${escapeHtml(cleaned.join(' '))} 粒子字演示"`
  );
  updatedHtml = updatedHtml.replace(
    /<div class="wordmark-source" data-particle-source>[\s\S]*?<\/div>/,
    `<div class="wordmark-source" data-particle-source>\n${fallbackHtml}\n          </div>`
  );
  fs.writeFileSync(htmlPath, updatedHtml, 'utf8');

  return cleaned;
}
