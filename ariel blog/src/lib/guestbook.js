/**
 * 留言通道
 * ---------------------------------------------------------------
 * 平台的网关不允许匿名写数据库（实测 401），所以站内做不了真留言板。
 * 现在的方案是 FormSubmit：访客提交 → 直接投递到站长邮箱，
 * 站长在邮箱里点「回复」就能回给留言的人（Reply-To 已指向访客邮箱）。
 *
 * 注意：
 * - 邮箱地址会出现在打包后的 JS 里，属于公开信息
 * - 激活之后，FormSubmit 会给你一个随机别名，
 *   把 ENDPOINT 换成 https://formsubmit.co/ajax/<别名> 就能把邮箱藏起来
 * - 必须关掉 reCAPTCHA（_captcha: false），否则大陆访客基本点不动验证码
 */

/**
 * 收件地址
 * ---------------------------------------------------------------
 * 说明几件事，别被下面的写法误导：
 * 1. FormSubmit 的别名（formsubmit.co/ajax/<随机串>）是它服务端生成的，
 *    不能自定义。实测把 "Arielzeng" 当别名会报
 *    "Email address Arielzeng is not formatted correctly."
 * 2. 如果哪天拿到了随机别名，把 ALIAS 填上即可，优先用别名。
 * 3. 下面把邮箱拆成两段拼接，只是让源码里搜不到完整地址。
 *    这是抬高门槛，不是加密——浏览器运行时的内存里仍是完整字符串。
 */
const MAILBOX = '1078271131';
const DOMAIN = 'qq.com';

/** 拿到 FormSubmit 随机别名后填在这里，形如 'a1b2c3d4e5'，留空则用邮箱 */
const ALIAS = '';

export const OWNER_EMAIL = `${MAILBOX}@${DOMAIN}`;

export const ENDPOINT = ALIAS
  ? `https://formsubmit.co/ajax/${ALIAS}`
  : `https://formsubmit.co/ajax/${MAILBOX}@${DOMAIN}`;

export async function sendMessage({ name, contact, message }) {
  const payload = {
    昵称: name || '匿名访客',
    联系方式: contact || '（未填）',
    留言: message,
    _subject: `【个人站留言】${name || '匿名访客'}`,
    _template: 'table',
    _captcha: 'false',
    _honey: ''
  };

  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json'
    },
    body: JSON.stringify(payload)
  });

  let body = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  // FormSubmit 即使失败也返回 200，必须看 success 字段
  const ok = body && (body.success === true || body.success === 'true');
  if (!response.ok || !ok) {
    const raw = (body && body.message) || '';
    if (/activation/i.test(raw)) {
      throw new Error('留言通道还没激活：站长需要去邮箱点一下确认链接。');
    }
    if (/web server/i.test(raw)) {
      throw new Error('请从网站页面里提交，本地文件打开是发不出去的。');
    }
    throw new Error(raw || `发送失败（${response.status}），稍后再试。`);
  }

  return body;
}
