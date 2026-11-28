-- 初始内容：一个可以直接看的排版骨架，所有文字都可以在后台改掉。

insert into public.profile (id, name, latin, tagline, deck, location)
values (
  1,
  '林知远',
  'LIN ZHIYUAN',
  '写字、做产品，也帮别人把想法讲清楚。',
  '这里放我愿意公开的部分：一些写得很慢的文章、一份可以给招聘方看的简历摘要，以及我最近在做什么。更深的那一层需要你留下联系方式，或者凭邀请进来。',
  '杭州 · 也常在线上'
)
on conflict (id) do nothing;

insert into public.sections (kind, title, subtitle, template, position, visible, visibility)
values
  ('about', '关于我', '一句话，和几件正在做的事', 'prose', 1, true, 'public'),
  ('resume', '履历', '做过的岗位与项目', 'list', 2, true, 'public'),
  ('growth', '成长经历', '按时间排的转折点', 'timeline', 3, true, 'public'),
  ('journal', '日记与感想', '写得比较慢的那些', 'list', 4, true, 'public'),
  ('notes', '吐槽与日常', '短句、碎片、随手记', 'cards', 5, true, 'public'),
  ('works', '作品', '有作品的时候会自动出现在这里', 'gallery', 6, true, 'public'),
  ('inside', '内室随笔', '不打算公开的部分', 'timeline', 7, true, 'inside');

insert into public.entries (section_id, title, body, excerpt, tag, date_label, visibility, position, slug)
select id, '关于我', '我是林知远，住在杭州。过去八年在出版、SaaS 和消费品之间换过几份工作，做过编辑、内容负责人，现在是一个独立顾问和写作教练。

我做的事情说起来很简单：把复杂的东西讲成一句人能记住的话。有时候这句话是一篇长文，有时候是一个产品的名字，有时候只是帮一个人把简历上的第三段删掉。

我写得很慢。一年大概十几篇公开文章，剩下的都放在内室里。', '', '', '', 'public', 1, 'about-me'
from public.sections where kind = 'about';

insert into public.entries (section_id, title, body, excerpt, tag, date_label, visibility, position, slug)
select id, '独立顾问 / 写作教练', '为硬件与软件团队做品牌叙事与内容体系，累计服务 14 个长期项目；同时带一个小型写作工作坊。', '', '2023 — 现在', '2023 — 现在', 'public', 1, 'role-consultant'
from public.sections where kind = 'resume';

insert into public.entries (section_id, title, body, excerpt, tag, date_label, visibility, position, slug)
select id, '某 SaaS 公司 · 内容负责人', '从零搭建内容团队与帮助中心，负责产品发布叙事与客户案例体系。', '', '2020 — 2023', '2020 — 2023', 'public', 2, 'role-saas'
from public.sections where kind = 'resume';

insert into public.entries (section_id, title, body, excerpt, tag, date_label, visibility, position, slug)
select id, '某出版社 · 策划编辑', '负责非虚构书系，年均策划 12 种选题，其中 3 种进入年度榜单。', '', '2017 — 2020', '2017 — 2020', 'public', 3, 'role-publisher'
from public.sections where kind = 'resume';

insert into public.entries (section_id, title, body, excerpt, tag, date_label, visibility, position, slug)
select id, '决定只接三个客户', '那一年我第一次算清楚：同时服务七个人，每个人拿到的注意力不到两成。砍到三个之后，收入没降，睡得好了。', '第一次算清楚自己的注意力值多少钱。', '转折', '2023.04', 'public', 1, 'growth-three-clients'
from public.sections where kind = 'growth';

insert into public.entries (section_id, title, body, excerpt, tag, date_label, visibility, position, slug)
select id, '第一次被退稿', '编辑说：你写得很好，但这篇不是给读者写的，是给你自己写的。这句话我用了十年。', '一句话用了十年。', '起点', '2016.09', 'public', 2, 'growth-first-rejection'
from public.sections where kind = 'growth';

insert into public.entries (section_id, title, body, excerpt, tag, date_label, visibility, position, slug)
select id, '关于长期主义的三个误解', '长期主义被说得太多，已经有点像一个万能的借口。最常见的误用，是把它当成一种被动的等待：只要我坚持得够久，事情就会自己变好。但时间本身不产生复利，产生复利的是那些在时间里不断被修正的东西。

还有一个误解是把它和「不看结果」划等号。我的做法是给每个长期目标配一个短期指标，哪怕它很粗糙。指标的作用不是考核，是让你知道自己还在这条路上。

最后一个误解是「只有大公司才谈得起」。资源多的组织往往更难做长期决定，因为它的短期诱惑也更多。个人反而有优势。', '长期主义被说得太多，已经有点像一个万能的借口。我想把它拆回三件具体的事。', '杂谈', '2026.11.18', 'public', 1, 'changing-longtermism'
from public.sections where kind = 'journal';

insert into public.entries (section_id, title, body, excerpt, tag, date_label, visibility, position, slug)
select id, '今年读得最慢的一本书', '这本书我买了三次。第一次是大学，读了两章就放下了；第二次是工作第二年，在出差的飞机上读完一半；第三次是今年春天，我在旧书店又看到它。

这一次读得很慢，慢到有点不像在读，更像在核对。有些书不是读不懂，是还没活到那一页。', '一本再版过三次的旧书，我读了四个月，只读了三分之二。', '阅读', '2026.10.29', 'public', 2, 'slowest-book'
from public.sections where kind = 'journal';

insert into public.entries (section_id, title, body, excerpt, tag, date_label, visibility, position, slug)
select id, '今天把方案推翻了', '不是因为方案不好，是因为它太好解释了——好解释的东西往往少了一点真。', '', '', '2026.11.22', 'public', 1, null
from public.sections where kind = 'notes';

insert into public.entries (section_id, title, body, excerpt, tag, date_label, visibility, position, slug)
select id, '楼下便利店的小孩', '挑糖果挑了七分钟。我忽然觉得「选择困难」不是缺点，是还没被生活催熟。', '', '', '2026.11.19', 'public', 2, null
from public.sections where kind = 'notes';

insert into public.entries (section_id, title, body, excerpt, tag, date_label, visibility, position, slug)
select id, '把工作台搬到窗边', '效率没有提高，但我开始知道外面几点下雨。这笔交易我觉得划算。', '', '', '2026.10.26', 'public', 3, null
from public.sections where kind = 'notes';

insert into public.entries (section_id, title, body, excerpt, tag, date_label, visibility, position, slug)
select id, '给客户删掉了最得意的那句话', '他没有生气，说：你删得对，我只是舍不得。这句话我记下了。', '', '工作', '2026.11.14', 'inside', 1, null
from public.sections where kind = 'inside';

insert into public.entries (section_id, title, body, excerpt, tag, date_label, visibility, position, slug)
select id, '母亲说「你一说挺好我就知道你不好」', '她停了两秒。我在电话这头愣了很久。', '', '家里', '2026.11.02', 'inside', 2, null
from public.sections where kind = 'inside';

insert into public.socials (platform, note, url, position)
values
  ('小红书', '日常与随手记', '', 1),
  ('微信公众号', '长文首发', '', 2),
  ('视频号', '访谈与口播', '', 3),
  ('X', '英文碎片', '', 4),
  ('GitHub', '一些自用工具', '', 5),
  ('邮件', '最稳的联系方式', '', 6);
