#!/usr/bin/env node
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { updateTextFiles } from './text-utils.mjs';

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

const lines = await resolveLines();
const updated = updateTextFiles(lines);
console.log('\n✓ 文字已更新：');
updated.forEach((l, i) => console.log(`  第 ${i + 1} 行: ${l}`));
console.log('\n如果本地开发服务器正在运行，浏览器会自动热更新生效。\n');
