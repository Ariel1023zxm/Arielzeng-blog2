import { uploadImage } from './storage';
import { saveMedia } from './mediaStore';

/**
 * 图片处理
 * ---------------------------------------------------------------
 * 平台的文件存储（Storage）对本站不可用：读任何对象都返回 502，
 * 所以上传这条路不能当主力。现在的顺序是：
 *   1. 浏览器里压到 200KB 以内（省流量，也避免把库撑大）
 *   2. 试着传到平台存储，并真的加载一次确认能显示
 *   3. 传不上或打不开 → 存进 site_media 表，只返回 media://<id>
 * 两种方式前端都能显示，正文里永远不会塞几百 KB 的 base64。
 */

const MAX_BYTES = 200 * 1024;

const loadSource = async (file) => {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file);
    } catch {
      /* HEIC 之类不走这条路，交给下面的 img 兜底 */
    }
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('这张图读不出来，试试 JPG 或 PNG。'));
    };
    img.src = objectUrl;
  });
};

/** 压到 maxWidth 宽、约 200KB 以内的 JPEG data URL */
export async function compressImage(file, maxWidth = 1500) {
  const source = await loadSource(file);
  const width0 = source.width || source.naturalWidth || 1200;
  const height0 = source.height || source.naturalHeight || 800;

  let width = Math.min(width0, maxWidth);
  let height = Math.max(1, Math.round(height0 * (width / width0)));
  let quality = 0.86;
  let dataUrl = '';
  let bytes = 0;

  for (let round = 0; round < 9; round += 1) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(source, 0, 0, width, height);
    dataUrl = canvas.toDataURL('image/jpeg', quality);
    bytes = Math.round(((dataUrl.length - dataUrl.indexOf(',') - 1) * 3) / 4);
    if (bytes <= MAX_BYTES) break;
    if (quality > 0.6) {
      quality -= 0.12;
    } else {
      width = Math.max(320, Math.round(width * 0.8));
      height = Math.max(1, Math.round(height * 0.8));
    }
  }

  return { dataUrl, bytes, width, height };
}

/** 真的加载一次，确认这个地址能看到图 */
export const canLoad = (url, timeout = 4500) =>
  new Promise((resolve) => {
    if (!url) {
      resolve(false);
      return;
    }
    const img = new Image();
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
      resolve(ok);
    };
    const timer = window.setTimeout(() => finish(false), timeout);
    img.onload = () => finish(true);
    img.onerror = () => finish(false);
    img.src = url;
  });

/**
 * 存一张图，返回可以直接放进正文/封面的地址。
 * @param {File} file
 * @param {string} userId 站长 uid，写 site_media 时需要
 * @param {string} prefix 存储前缀，如 cover / body
 */
export async function prepareImage(file, userId, prefix = 'image') {
  if (!file) throw new Error('没有选到文件。');
  if (!/^image\//.test(file.type)) throw new Error('只能选图片文件。');

  const { dataUrl, bytes } = await compressImage(file);

  try {
    const blob = await (await fetch(dataUrl)).blob();
    const fake = new File([blob], `${prefix}-${Date.now()}.jpg`, { type: 'image/jpeg' });
    const uploaded = await uploadImage(fake, prefix);
    if (await canLoad(uploaded)) {
      return { url: uploaded, mode: 'cdn', bytes };
    }
  } catch {
    /* 平台存储不可用，继续走下面的兜底 */
  }

  const ref = await saveMedia(userId, dataUrl);
  return { url: ref, mode: 'library', bytes };
}
