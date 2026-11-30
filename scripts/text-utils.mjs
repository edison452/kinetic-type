import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const rootDir = path.resolve(__dirname, '..');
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

/**
 * 直接更新唯一数据源 index.html 中的 [data-particle-line] 文字、标题与无障碍标签
 */
export function updateTextFiles(lines) {
  const cleaned = lines.map((s) => s.trim()).filter(Boolean);
  if (cleaned.length === 0) return [];

  const htmlSrc = fs.readFileSync(htmlPath, 'utf8');
  const linesHtml = cleaned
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
    `<div class="wordmark-source" data-particle-source>\n${linesHtml}\n          </div>`
  );
  fs.writeFileSync(htmlPath, updatedHtml, 'utf8');

  return cleaned;
}
