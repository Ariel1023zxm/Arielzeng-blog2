import { supabase } from './supabase';

/** 每个站点只有一个固定 ID 的存储桶 */
const BUCKET = 'bucket_3q46rfh0zqxv30qt';

const extOf = (file) => {
  const name = file.name || '';
  const ext = name.split('.').pop();
  if (!ext || ext.length > 5) return 'jpg';
  return ext.toLowerCase();
};

/**
 * 上传图片并返回公开地址。只有已登录的站长能上传。
 * @param {File} file
 * @param {string} prefix 目录前缀，如 cover / body
 */
export async function uploadImage(file, prefix = 'image') {
  if (!file) throw new Error('没有选到文件。');
  if (!/^image\//.test(file.type)) throw new Error('只能上传图片文件。');
  if (file.size > 5 * 1024 * 1024) throw new Error('图片不要超过 5MB。');

  const path = `${prefix}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extOf(file)}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    cacheControl: '31536000',
    upsert: false
  });
  if (error) throw new Error(error.message);

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  return data.publicUrl;
}
