import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { fetchPublicSite } from '../lib/data';
import { profile, socials } from '../data/site';
import { posts } from '../data/posts';

const SiteContext = createContext(null);

const demoModel = {
  isDemo: true,
  profile: {
    name: profile.name,
    latin: profile.latin,
    tagline: profile.tagline,
    deck: profile.deck,
    location: profile.location
  },
  socials: socials.map((item, index) => ({
    id: `demo-social-${index}`,
    platform: item.platform,
    note: item.note,
    url: ''
  })),
  sections: [
    {
      id: 'demo-about',
      kind: 'about',
      title: '关于我',
      subtitle: '一句话，和几件正在做的事',
      template: 'prose',
      entries: [
        {
          id: 'demo-about-1',
          body:
            '我是林知远，住在杭州。过去八年在出版、SaaS 和消费品之间换过几份工作，做过编辑、内容负责人，现在是一个独立顾问和写作教练。\n\n我做的事情说起来很简单：把复杂的东西讲成一句人能记住的话。有时候这句话是一篇长文，有时候是一个产品的名字，有时候只是帮一个人把简历上的第三段删掉。\n\n我写得很慢。一年大概十几篇公开文章，剩下的都放在内室里。'
        }
      ]
    },
    {
      id: 'demo-journal',
      kind: 'journal',
      title: '日记与感想',
      subtitle: '写得比较慢的那些',
      template: 'list',
      entries: posts.map((post) => ({
        id: post.slug,
        title: post.title,
        excerpt: post.excerpt,
        body: post.body
          .filter((block) => block.type === 'p')
          .map((block) => block.text)
          .join('\n\n'),
        tag: post.tag,
        date_label: post.date
      }))
    },
    {
      id: 'demo-notes',
      kind: 'notes',
      title: '吐槽与日常',
      subtitle: '短句、碎片、随手记',
      template: 'cards',
      entries: [
        { id: 'n1', title: '今天把方案推翻了', body: '不是因为方案不好，是因为它太好解释了——好解释的东西往往少了一点真。', date_label: '2026.11.22' },
        { id: 'n2', title: '楼下便利店的小孩', body: '挑糖果挑了七分钟。我忽然觉得「选择困难」不是缺点，是还没被生活催熟。', date_label: '2026.11.19' },
        { id: 'n3', title: '把工作台搬到窗边', body: '效率没有提高，但我开始知道外面几点下雨。这笔交易我觉得划算。', date_label: '2026.10.26' }
      ]
    },
    {
      id: 'demo-works',
      kind: 'works',
      title: '作品',
      subtitle: '有作品之后会出现在这里',
      template: 'gallery',
      entries: []
    }
  ]
};

export function SiteProvider({ children }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await fetchPublicSite();
      const empty = !result.sections || result.sections.length === 0;
      setData(empty ? demoModel : { ...result, isDemo: false });
      setError('');
    } catch (err) {
      setData(demoModel);
      setError(err.message || '读取内容失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const value = useMemo(() => ({ data, loading, error, reload: load }), [data, loading, error, load]);

  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

export function useSite() {
  const context = useContext(SiteContext);
  if (!context) throw new Error('useSite 必须在 SiteProvider 内使用');
  return context;
}
