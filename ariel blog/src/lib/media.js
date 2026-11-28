/**
 * 视频地址解析：把常见平台的分享链接转成可嵌入的播放器地址。
 * 传不上文件也没关系——现在只支持"填链接"。
 */

export function resolveVideo(raw) {
  const url = (raw || '').trim();
  if (!url) return { type: 'none' };

  const bili = url.match(/bilibili\.com\/video\/(BV[0-9A-Za-z]+)/);
  if (bili) {
    return {
      type: 'iframe',
      src: `https://player.bilibili.com/player.html?bvid=${bili[1]}&autoplay=0&high_quality=1`,
      platform: '哔哩哔哩'
    };
  }

  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/);
  if (yt) {
    return {
      type: 'iframe',
      src: `https://www.youtube.com/embed/${yt[1]}`,
      platform: 'YouTube'
    };
  }

  const vqq = url.match(/v\.qq\.com\/x\/(?:page|cover)\/([\w]+)\.html/);
  if (vqq) {
    return {
      type: 'iframe',
      src: `https://v.qq.com/txp/iframe/player.html?vid=${vqq[1]}`,
      platform: '腾讯视频'
    };
  }

  const youku = url.match(/v\.youku\.com\/v_show\/id_([\w=]+)\.html/);
  if (youku) {
    return {
      type: 'iframe',
      src: `https://player.youku.com/embed/${youku[1]}`,
      platform: '优酷'
    };
  }

  if (/\.(mp4|webm|ogg|mov|m4v)(\?.*)?$/i.test(url)) {
    return { type: 'video', src: url, platform: '视频文件' };
  }

  if (/^https?:\/\//i.test(url)) {
    return { type: 'link', src: url, platform: '外链' };
  }

  return { type: 'none' };
}
