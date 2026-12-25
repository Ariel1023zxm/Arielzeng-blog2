// src/utils/tracker.js
import { supabase } from '../lib/supabaseClient'; // 按你项目实际的 supabase 实例路径调整

function getOrCreateVisitorId() {
  const key = 'ariel_visitor_id';
  let id = localStorage.getItem(key);
  if (!id) {
    id = crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random();
    localStorage.setItem(key, id);
  }
  return id;
}

function parseClientInfo() {
  const ua = navigator.userAgent || '';
  const isMobile = /Android|iPhone|iPod|Mobile/i.test(ua);
  const isTablet = /iPad|Tablet/i.test(ua);
  const device_type = isTablet ? 'Tablet' : isMobile ? 'Mobile' : 'PC Web';

  let app_source = 'Other Browser';
  if (/MicroMessenger/i.test(ua)) app_source = '微信 (WeChat)';
  else if (/xhsdiscover|Xiaohongshu/i.test(ua)) app_source = '小红书';
  else if (/Weibo/i.test(ua)) app_source = '微博';
  else if (/QQ\//i.test(ua)) app_source = 'QQ';
  else if (/Edg\//i.test(ua)) app_source = 'Edge';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) app_source = 'Chrome';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) app_source = 'Safari';
  else if (/Firefox\//i.test(ua)) app_source = 'Firefox';

  return { device_type, app_source };
}

// 静默上报（同一个页面短时间内不重复记录）
export async function trackPageView(path = window.location.pathname) {
  try {
    // 排除你自己的后台页面，不污染真实访客数据
    if (path.startsWith('/admin') || path.startsWith('/access')) return;

    const { device_type, app_source } = parseClientInfo();
    const visitor_id = getOrCreateVisitorId();
    const referrer = document.referrer || 'Direct';

    await supabase.from('page_visits').insert([
      {
        path,
        referrer,
        device_type,
        app_source,
        visitor_id,
      },
    ]);
  } catch {
    // 静默失败，绝不影响前台浏览体验
  }
}
