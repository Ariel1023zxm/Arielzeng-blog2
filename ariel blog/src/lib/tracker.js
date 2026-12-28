// src/lib/tracker.js
import { supabase } from './supabase';

const DEDUP_WINDOW_MS = 30 * 1000;

function getOrCreateVisitorId() {
  const key = 'ariel_visitor_id';
  let id = localStorage.getItem(key);
  if (!id) {
    id = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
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

function shouldSkipDuplicate(path) {
  try {
    const key = `ariel_pv_${path}`;
    const last = Number(sessionStorage.getItem(key) || 0);
    const now = Date.now();
    if (now - last < DEDUP_WINDOW_MS) return true;
    sessionStorage.setItem(key, String(now));
    return false;
  } catch {
    return false;
  }
}

export async function trackPageView(path = window.location.pathname) {
  try {
    if (!path || path.startsWith('/admin') || path.startsWith('/access')) return;
    if (shouldSkipDuplicate(path)) return;

    const { device_type, app_source } = parseClientInfo();
    const visitor_id = getOrCreateVisitorId();
    const referrer = document.referrer || 'Direct';

    const { error } = await supabase.from('page_visits').insert([
      {
        path,
        referrer,
        device_type,
        app_source,
        visitor_id
      }
    ]);

    if (error) {
      console.warn('[tracker] page_visits insert failed:', error.message);
    }
  } catch (err) {
    console.warn('[tracker] unexpected error:', err);
  }
}
