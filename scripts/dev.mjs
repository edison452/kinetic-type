#!/usr/bin/env node
import readline from 'node:readline';
import { createServer } from 'vite';
import { DEFAULT_LINES, rootDir, updateTextFiles } from './text-utils.mjs';

const server = await createServer({
  root: rootDir,
});

await server.listen();

const urls = server.resolvedUrls?.local || [];
const localUrl = urls[0] || `http://localhost:${server.config.server.port || 5173}/`;

console.log('\n==============================================================');
console.log(`  KINETIC TYPE 本地预览已启动: ${localUrl}`);
console.log('==============================================================');
console.log('  直接在当前窗口输入新文字并回车，即可实时更换并热更新浏览器：');
console.log('  • 单行直接输入:   Hello World');
console.log('  • 多行用 | 分隔:  顺其自然 | 用心感受');
console.log('  • 恢复默认文字:   reset');
console.log('  • 退出开发服务:   q  (或 Ctrl + C)');
console.log('--------------------------------------------------------------\n');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  prompt: '输入新文字 > ',
});

const shutdown = async () => {
  rl.close();
  await server.close();
  process.exit(0);
};

rl.prompt();

rl.on('line', (raw) => {
  const input = raw.trim();
  if (!input) {
    rl.prompt();
    return;
  }

  const lower = input.toLowerCase();
  if (lower === 'q' || lower === 'quit' || lower === 'exit') {
    console.log('正在关闭本地开发服务器...');
    void shutdown();
    return;
  }

  let nextLines;
  if (lower === 'reset') {
    nextLines = DEFAULT_LINES;
  } else {
    // Support '|' or '｜' (full-width pipe) for multi-line input
    nextLines = input
      .split(/[|｜]/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  if (nextLines.length > 0) {
    const updated = updateTextFiles(nextLines);
    server.ws.send({ type: 'full-reload' });
    console.log('✓ 已更新并热刷新浏览器：');
    updated.forEach((line, idx) => console.log(`  第 ${idx + 1} 行: ${line}`));
  }

  rl.prompt();
});

rl.on('SIGINT', () => {
  console.log('\n正在关闭本地开发服务器...');
  void shutdown();
});
