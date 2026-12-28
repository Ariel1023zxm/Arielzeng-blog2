import { supabase } from './supabase';

const unwrap = (result) => {
  if (result.error) throw new Error(result.error.message);
  return result.data;
};

const ENTRY_FIELDS = [
  'section_id',
  'title',
  'body',
  'excerpt',
  'tag',
  'date_label',
  'slug',
  'visibility',
  'position',
  'cover_url',
  'layout',
  'featured',
  'media_url'
];

const pickEntryFields = (source = {}) => {
  const out = {};
  ENTRY_FIELDS.forEach((key) => {
    if (source[key] !== undefined) out[key] = source[key];
  });
  return out;
};

/** 链接别名：只保留字母数字与中文，其余转连字符；纯中文标题返回空串，此时用 id 兜底 */
export const normalizeSlug = (raw, title) => {
  const source = (raw || '').trim();
  if (source) {
    return source
      .toLowerCase()
      .replace(/[^\w\u4e00-\u9fa5]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60);
  }
  const ascii = (title || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return ascii;
};

export const entryKey = (entry) => (entry && (entry.slug || entry.id)) || '';

const groupEntries = (sections, entries) => {
  const grouped = new Map();
  sections.forEach((section) => grouped.set(section.id, []));
  entries.forEach((entry) => {
    if (grouped.has(entry.section_id)) grouped.get(entry.section_id).push(entry);
  });
  return sections.map((section) => ({ ...section, entries: grouped.get(section.id) || [] }));
};

/** 前台：匿名只读公开内容 */
export async function fetchPublicSite() {
  const [profile, sections, entries, socials] = await Promise.all([
    supabase.from('profile').select('*').eq('id', 1).maybeSingle(),
    supabase.from('page_blocks').select('*').order('position', { ascending: true }),
    supabase.from('page_entries').select('*').order('position', { ascending: true }),
    supabase.from('socials').select('*').order('position', { ascending: true })
  ]);

  const siteProfile = unwrap(profile);
  const ownerId = siteProfile ? siteProfile.owner_id : null;
  const visibleSections = unwrap(sections).filter(
    (section) => !section.is_private && (!ownerId || section.owner_id === ownerId)
  );

  return {
    profile: siteProfile,
    sections: groupEntries(visibleSections, unwrap(entries)),
    socials: unwrap(socials)
  };
}

/** 后台：站长读取自己的全部内容，含私密条目 */
export async function fetchAdminSite() {
  const [profile, sections, entries, privateEntries, socials] = await Promise.all([
    supabase.from('profile').select('*').eq('id', 1).maybeSingle(),
    supabase.from('page_blocks').select('*').order('position', { ascending: true }),
    supabase.from('page_entries').select('*').order('position', { ascending: true }),
    supabase.from('private_entries').select('*').order('position', { ascending: true }),
    supabase.from('socials').select('*').order('position', { ascending: true })
  ]);

  const sectionList = unwrap(sections);
  const publicEntries = unwrap(entries).map((entry) => ({ ...entry, _private: false }));
  const insideEntries = unwrap(privateEntries).map((entry) => ({ ...entry, _private: true }));

  return {
    profile: unwrap(profile),
    sections: groupEntries(sectionList, [...publicEntries, ...insideEntries]),
    socials: unwrap(socials)
  };
}

/** 全部公开文章，按日期从新到旧 */
export async function fetchPublicEntries() {
  return unwrap(
    await supabase
      .from('page_entries')
      .select('*')
      .order('date_label', { ascending: false })
  );
}

/** 访问记录（仅站长可读，对齐 page_visits） */
export async function fetchViews(limit = 5000) {
  return unwrap(
    await supabase
      .from('page_visits')
      .select('path, referrer, device_type, app_source, visitor_id, created_at')
      .order('created_at', { ascending: false })
      .limit(limit)
  );
}

/** 单篇文章：先按 slug 找，找不到再按 id 找 */
export async function fetchEntryByKey(key) {
  const bySlug = unwrap(
    await supabase.from('page_entries').select('*').eq('slug', key).maybeSingle()
  );
  if (bySlug) return bySlug;
  const byId = unwrap(await supabase.from('page_entries').select('*').eq('id', key).maybeSingle());
  return byId || null;
}

export async function loadInsideEntries() {
  return unwrap(
    await supabase.from('private_entries').select('*').order('position', { ascending: true })
  );
}

/* ---------- 站点资料 ---------- */

export async function saveProfile(userId, patch) {
  const payload = { ...patch, owner_id: userId, updated_at: new Date().toISOString() };
  const existing = unwrap(await supabase.from('profile').select('id').eq('id', 1).maybeSingle());
  if (existing) {
    unwrap(await supabase.from('profile').update(payload).eq('id', 1));
  } else {
    unwrap(await supabase.from('profile').insert({ id: 1, ...payload }));
  }
}

/* ---------- 板块 ---------- */

export async function createSection(userId, { kind, title, subtitle, template }) {
  return unwrap(
    await supabase
      .from('page_blocks')
      .insert({
        owner_id: userId,
        kind: kind || 'entry',
        title,
        subtitle: subtitle || '',
        template,
        position: Date.now() % 100000,
        visible: true,
        is_private: false
      })
      .select()
      .single()
  );
}

export async function updateSection(id, patch) {
  unwrap(await supabase.from('page_blocks').update(patch).eq('id', id));
}

export async function deleteSection(id) {
  unwrap(await supabase.from('page_entries').delete().eq('section_id', id));
  unwrap(await supabase.from('private_entries').delete().eq('section_id', id));
  unwrap(await supabase.from('page_blocks').delete().eq('id', id));
}

export async function reorderSections(sections) {
  await Promise.all(
    sections.map((section, index) =>
      supabase.from('page_blocks').update({ position: index + 1 }).eq('id', section.id)
    )
  );
}

/* ---------- 条目 ---------- */

export async function createEntry(userId, sectionId, data) {
  const isPrivate = data.visibility !== 'public';
  const base = pickEntryFields({
    section_id: sectionId,
    title: data.title || '',
    body: data.body || '',
    excerpt: data.excerpt || '',
    tag: data.tag || '',
    date_label: data.date_label || '',
    visibility: isPrivate ? data.visibility : 'public',
    position: Date.now() % 100000,
    slug: normalizeSlug(data.slug, data.title) || null,
    cover_url: data.cover_url || '',
    layout: data.layout || 'standard',
    featured: Boolean(data.featured),
    media_url: data.media_url || ''
  });

  const table = isPrivate ? 'private_entries' : 'page_entries';
  return unwrap(
    await supabase
      .from(table)
      .insert({ ...base, owner_id: userId })
      .select()
      .single()
  );
}

export async function updateEntry(entry, patch) {
  const wasPrivate = Boolean(entry._private);
  const nextVisibility = patch.visibility || entry.visibility;
  const willBePrivate = nextVisibility !== 'public';
  const cleanPatch = pickEntryFields({
    ...patch,
    slug: patch.slug !== undefined ? normalizeSlug(patch.slug, patch.title ?? entry.title) || null : undefined
  });

  if (wasPrivate === willBePrivate) {
    const table = wasPrivate ? 'private_entries' : 'page_entries';
    unwrap(await supabase.from(table).update(cleanPatch).eq('id', entry.id));
    return;
  }

  const merged = pickEntryFields({
    ...entry,
    ...cleanPatch,
    section_id: entry.section_id,
    visibility: willBePrivate ? nextVisibility : 'public'
  });

  const targetTable = willBePrivate ? 'private_entries' : 'page_entries';
  const sourceTable = wasPrivate ? 'private_entries' : 'page_entries';
  const ownerId = entry.owner_id;

  unwrap(
    await supabase
      .from(targetTable)
      .insert({ ...merged, ...(ownerId ? { owner_id: ownerId } : {}) })
      .select()
      .single()
  );
  unwrap(await supabase.from(sourceTable).delete().eq('id', entry.id));
}

export async function deleteEntry(entry) {
  const table = entry._private ? 'private_entries' : 'page_entries';
  unwrap(await supabase.from(table).delete().eq('id', entry.id));
}

/* ---------- 社交链接 ---------- */

export async function saveSocial(userId, social) {
  const payload = {
    owner_id: userId,
    platform: social.platform || '',
    note: social.note || '',
    url: social.url || '',
    position: social.position || 1
  };
  if (social.id) {
    unwrap(await supabase.from('socials').update(payload).eq('id', social.id));
  } else {
    unwrap(await supabase.from('socials').insert(payload));
  }
}

export async function deleteSocial(id) {
  unwrap(await supabase.from('socials').delete().eq('id', id));
}

/* ---------- 首次初始化 ---------- */

const defaultSections = [
  { kind: 'about', title: '关于我', subtitle: '一句话，和几件正在做的事', template: 'prose' },
  { kind: 'resume', title: '履历', subtitle: '做过的岗位与项目', template: 'list' },
  { kind: 'growth', title: '成长经历', subtitle: '按时间排的转折点', template: 'timeline' },
  { kind: 'journal', title: '日记与感想', subtitle: '写得比较慢的那些', template: 'list' },
  { kind: 'notes', title: '吐槽与日常', subtitle: '短句、碎片、随手记', template: 'cards' },
  { kind: 'works', title: '作品', subtitle: '有作品之后会出现在这里', template: 'gallery' }
];

export async function seedDefaults(userId, profileSeed) {
  await saveProfile(userId, profileSeed);

  const created = [];
  for (let index = 0; index < defaultSections.length; index += 1) {
    const section = defaultSections[index];
    created.push(
      unwrap(
        await supabase
          .from('page_blocks')
          .insert({
            owner_id: userId,
            kind: section.kind,
            title: section.title,
            subtitle: section.subtitle,
            template: section.template,
            position: index + 1,
            visible: true,
            is_private: false
          })
          .select()
          .single()
      )
    );
  }

  const about = created.find((item) => item.kind === 'about');
  if (about) {
    await supabase.from('page_entries').insert({
      owner_id: userId,
      section_id: about.id,
      title: '关于我',
      body:
        '我是林知远，住在杭州。过去八年在出版、SaaS 和消费品之间换过几份工作，做过编辑、内容负责人，现在是一个独立顾问和写作教练。\n\n我做的事情说起来很简单：把复杂的东西讲成一句人能记住的话。\n\n这段文字可以在后台直接改掉。',
      position: 1,
      visibility: 'public'
    });
  }

  const journal = created.find((item) => item.kind === 'journal');
  if (journal) {
    await supabase.from('page_entries').insert([
      {
        owner_id: userId,
        section_id: journal.id,
        title: '关于长期主义的三个误解',
        body:
          '长期主义被说得太多，已经有点像一个万能的借口。最常见的误用，是把它当成一种被动的等待：只要我坚持得够久，事情就会自己变好。\n\n但时间本身不产生复利，产生复利的是那些在时间里不断被修正的东西。',
        excerpt: '长期主义被说得太多，已经有点像一个万能的借口。',
        tag: '杂谈',
        date_label: '2026.11.18',
        position: 1,
        visibility: 'public'
      },
      {
        owner_id: userId,
        section_id: journal.id,
        title: '今年读得最慢的一本书',
        body: '这本书我买了三次。第一次是大学，读了两章就放下了；第二次是工作第二年，在出差的飞机上读完一半。',
        excerpt: '一本再版过三次的旧书，我读了四个月。',
        tag: '阅读',
        date_label: '2026.10.29',
        position: 2,
        visibility: 'public'
      }
    ]);
  }

  const notes = created.find((item) => item.kind === 'notes');
  if (notes) {
    await supabase.from('page_entries').insert([
      {
        owner_id: userId,
        section_id: notes.id,
        title: '今天把方案推翻了',
        body: '不是因为方案不好，是因为它太好解释了——好解释的东西往往少了一点真。',
        date_label: '2026.11.22',
        position: 1,
        visibility: 'public'
      },
      {
        owner_id: userId,
        section_id: notes.id,
        title: '楼下便利店的小孩',
        body: '挑糖果挑了七分钟。我忽然觉得「选择困难」不是缺点，是还没被生活催熟。',
        date_label: '2026.11.19',
        position: 2,
        visibility: 'public'
      }
    ]);
  }
}
