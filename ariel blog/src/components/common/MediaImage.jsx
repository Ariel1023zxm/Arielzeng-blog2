import { useEffect, useState } from 'react';
import { isMediaRef, resolveMedia } from '../../lib/mediaStore';

/**
 * 能同时吃普通地址和 media:// 引用的图片。
 * 引用型图片按需加载，加载完就进内存缓存。
 */
export default function MediaImage({ src, alt = '', className, style, loading = 'lazy', onClick }) {
  const [url, setUrl] = useState(isMediaRef(src) ? '' : src || '');

  useEffect(() => {
    let active = true;
    if (!src) {
      setUrl('');
      return undefined;
    }
    if (!isMediaRef(src)) {
      setUrl(src);
      return undefined;
    }
    setUrl('');
    resolveMedia(src)
      .then((value) => {
        if (active) setUrl(value);
      })
      .catch(() => {
        if (active) setUrl('');
      });
    return () => {
      active = false;
    };
  }, [src]);

  if (!url) {
    return <span className={`media-placeholder ${className || ''}`.trim()} style={style} aria-hidden="true" />;
  }

  return <img src={url} alt={alt} className={className} style={style} loading={loading} onClick={onClick} />;
}
