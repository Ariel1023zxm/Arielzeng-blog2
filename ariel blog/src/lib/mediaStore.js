import { supabase } from './supabase';

const PREFIX = 'media://';
const MAX_CACHE_SIZE = 100;
const cache = new Map();

export const isMediaRef = (value) => typeof value === 'string' && value.startsWith(PREFIX);

export const mediaId = (value) => value.slice(PREFIX.length);

function setCache(id, dataUrl) {
  if (cache.size >= MAX_CACHE_SIZE) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey) cache.delete(oldestKey);
  }
  cache.set(id, dataUrl);
}

/** 存一张图，返回 media:// 引用 */
export async function saveMedia(userId, dataUrl) {
  if (!userId) {
    throw new Error('缺少站长账号信息（userId），请重新登录后再上传图片。');
  }
  const { data, error } = await supabase
    .from('site_media')
    .insert({ owner_id: userId, data: dataUrl })
    .select('id')
    .single();

  if (error) {
    throw new Error(`写入 site_media 失败：${error.message}`);
  }
  setCache(data.id, dataUrl);
  return `${PREFIX}${data.id}`;
}

/** 把引用换成真正的图片地址；普通 http/data 地址原样返回 */
export async function resolveMedia(value) {
  if (!value) return '';
  if (!isMediaRef(value)) return value;

  const id = mediaId(value);
  if (cache.has(id)) return cache.get(id);

  const { data, error } = await supabase
    .from('site_media')
    .select('data')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    console.warn('[mediaStore] resolveMedia failed:', error.message);
    return '';
  }
  if (!data || !data.data) return '';

  setCache(id, data.data);
  return data.data;
}
