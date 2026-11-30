#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const configPath = path.join(rootDir, 'src', 'config.js');
const htmlPath = path.join(rootDir, 'index.html');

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

async function resolveLines() {
  const args = process.argv.slice(2).map((s) => s.trim()).filter(Boolean);
  if (args.length > 0) {
    return args;
  }

  const rl = readline.createInterface({ input, output });
  try {
    console.log('\nKINETIC TYPE — 终端自定义粒子文字\n');
    const line1 = (await rl.question('请输入第 1 行文字: ')).trim();
    if (!line1) {
      console.log('未输入文字，已取消修改。');
      process.exit(0);
    }
    const line2 = (await rl.question('请输入第 2 行文字 (直接回车跳过): ')).trim();
    const line3 = line2
      ? (await rl.question('请输入第 3 行文字 (直接回车跳过): ')).trim()
      : '';
    return [line1, line2, line3].filter(Boolean);
  } finally {
    rl.close();
  }
}

function updateFiles(lines) {
  // 1. Update src/config.js
  const configSrc = fs.readFileSync(configPath, 'utf8');
  const linesBlock = lines.map((l) => `    '${escapeJsString(l)}',`).join('\n');
  const updatedConfig = configSrc.replace(
    /lines:\s*\[[\s\S]*?\],/,
    `lines: [\n${linesBlock}\n  ],`
  );
  fs.writeFileSync(configPath, updatedConfig, 'utf8');

  // 2. Update index.html fallback & title
  const htmlSrc = fs.readFileSync(htmlPath, 'utf8');
  const fallbackHtml = lines
    .map((l) => `            <p class="wordmark-line" data-particle-line>${escapeHtml(l)}</p>`)
    .join('\n');

  let updatedHtml = htmlSrc.replace(
    /<title>[\s\S]*?<\/title>/,
    `<title>KINETIC TYPE · ${escapeHtml(lines[0])}</title>`
  );
  updatedHtml = updatedHtml.replace(
    /aria-label="[^"]*"/,
    `aria-label="${escapeHtml(lines.join(' '))} 粒子字演示"`
  );
  updatedHtml = updatedHtml.replace(
    /<div class="wordmark-source" data-particle-source>[\s\S]*?<\/div>/,
    `<div class="wordmark-source" data-particle-source>\n${fallbackHtml}\n          </div>`
  );
  fs.writeFileSync(htmlPath, updatedHtml, 'utf8');
}

const lines = await resolveLines();
updateFiles(lines);
console.log('\n✓ 文字已更新：');
lines.forEach((l, i) => console.log(`  第 ${i + 1} 行: ${l}`));
console.log('\n如果本地开发服务器 (npm run dev) 正在运行，浏览器会自动热更新生效。\n');
