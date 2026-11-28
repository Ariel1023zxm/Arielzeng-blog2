import { supabase } from './supabase';

/**
 * 图片存储
 * ---------------------------------------------------------------
 * 平台的 Storage 服务对本站不可用（读任何对象都是 502），
 * 所以图片不再走文件存储，而是压到 200KB 以内后存进 site_media 表，
 * 正文和封面只保存 `media://<id>` 这样的短引用。
 * 好处：正文很小、列表查询不会拖上几 MB 的图、图片按需加载。
 */

const PREFIX = 'media://';
const cache = new Map();

export const isMediaRef = (value) => typeof value === 'string' && value.startsWith(PREFIX);

export const mediaId = (value) => value.slice(PREFIX.length);

/** 存一张图，返回 media:// 引用 */
export async function saveMedia(userId, dataUrl) {
  const { data, error } = await supabase
    .from('site_media')
    .insert({ owner_id: userId, data: dataUrl })
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  cache.set(data.id, dataUrl);
  return `${PREFIX}${data.id}`;
}

/** 把引用换成真正的图片地址；普通 http/data 地址原样返回 */
export async function resolveMedia(value) {
  if (!value) return '';
  if (!isMediaRef(value)) return value;

  const id = mediaId(value);
  if (cache.has(id)) return cache.get(id);

  const { data, error } = await supabase.from('site_media').select('data').eq('id', id).maybeSingle();
  if (error || !data) return '';
  cache.set(id, data.data);
  return data.data;
}
