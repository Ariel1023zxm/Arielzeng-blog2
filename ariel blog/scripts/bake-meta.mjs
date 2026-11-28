/**
 * 发布前把站点资料写进静态 index.html。
 * 原因：微信、搜索引擎的抓取器不执行 JS，只有在 HTML 里写死的标题和描述才读得到。
 *
 * 用法：node scripts/bake-meta.mjs
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

const parseEnv = (file) => {
  if (!existsSync(file)) return {};
  const result = {};
  readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .forEach((line) => {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (match) result[match[1]] = match[2].replace(/^["']|["']$/g, '');
    });
  return result;
};

const env = { ...parseEnv(join(root, '.env')), ...process.env };
const supabaseUrl = env.VITE_SUPABASE_URL;
const anonKey = env.VITE_SUPABASE_ANON_KEY;

const esc = (value) =>
  String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const template = readFileSync(join(root, 'index.template.html'), 'utf8');

const fallback = {
  name: 'Aiel zeng',
  tagline: '',
  deck: ''
};

let profile = fallback;

if (supabaseUrl && anonKey) {
  try {
    const response = await fetch(`${supabaseUrl}/rest/v1/profile?select=name,tagline,deck&id=eq.1`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` }
    });
    if (response.ok) {
      const rows = await response.json();
      if (Array.isArray(rows) && rows.length > 0) {
        profile = { ...fallback, ...rows[0] };
      }
    } else {
      console.warn(`[bake-meta] 读取资料失败：HTTP ${response.status}，沿用默认文案`);
    }
  } catch (error) {
    console.warn(`[bake-meta] 读取资料出错：${error.message}，沿用默认文案`);
  }
}

const name = (profile.name || '').trim() || fallback.name;
const tagline = (profile.tagline || '').trim();
const deck = (profile.deck || '').trim();

const title = tagline ? `${name} · ${tagline}` : name;
const description = deck || tagline || `${name} 的个人主页`;

const html = template
  .replaceAll('__SITE_TITLE__', esc(title))
  .replaceAll('__SITE_NAME__', esc(name))
  .replaceAll('__SITE_DESCRIPTION__', esc(description));

writeFileSync(join(root, 'index.html'), html, 'utf8');
console.log(`[bake-meta] 标题：${title}`);
console.log(`[bake-meta] 描述：${description}`);
