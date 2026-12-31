
import { mkdir, access, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const outDir = join(process.cwd(), 'public', 'textures');
const base = 'https://cdn.solarsystemscope.com/textures/download/';

const assets = [
  ['2k_sun.jpg', 'sun.jpg'],
  ['2k_earth_daymap.jpg', 'earth.jpg'],
  ['2k_earth_clouds.jpg', 'earth_clouds.jpg'],
  ['2k_moon.jpg', 'moon.jpg'],
  ['2k_mars.jpg', 'mars.jpg'],
  ['2k_jupiter.jpg', 'jupiter.jpg'],
  ['2k_saturn.jpg', 'saturn.jpg'],
  ['2k_saturn_ring_alpha.png', 'saturn_ring_alpha.png'],
  ['2k_neptune.jpg', 'neptune.jpg'],
];

await mkdir(outDir, { recursive: true });

for (const [sourceName, targetName] of assets) {
  const target = join(outDir, targetName);

  try {
    await access(target);
    console.log(`✓ 已存在，跳过：${targetName}`);
    continue;
  } catch {}

  try {
    const response = await fetch(
      `${base}${sourceName}`,
      { signal: AbortSignal.timeout(30000) }
    );

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const bytes = new Uint8Array(
      await response.arrayBuffer()
    );

    if (bytes.byteLength < 10000) {
      throw new Error('文件大小异常');
    }

    await writeFile(target, bytes);

    console.log(`✓ 已下载：${targetName}`);
  } catch (error) {
    console.warn(
      `⚠ 下载失败：${sourceName}，原因：${error.message}`
    );
  }
}
