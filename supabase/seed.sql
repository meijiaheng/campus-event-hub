-- ============================================================
-- 演示数据：3 个演示账号 + 4 位同学 + 7 场活动
-- 演示账号密码统一为 123456
-- 说明：直接写入 auth.users 并同步 auth.identities，绕过邮件验证，
--       方便课程演示；生产环境应通过 Auth 接口创建用户。
-- ============================================================

do $$
declare
  u record;
begin
  for u in
    select * from (values
      ('11111111-1111-4111-8111-111111111111'::uuid, 'student@campus.edu.cn', '林小雨', '学生'::text, '计算机学院', '2024级', 'student', array['技术','创业','电竞']),
      ('22222222-2222-4222-8222-222222222222'::uuid, 'club@campus.edu.cn',    '张启明', '主办方', '校学生会',     '2023级', 'organizer', array['社交','文艺']),
      ('33333333-3333-4333-8333-333333333333'::uuid, 'admin@campus.edu.cn',   '系统管理员', '管理员', '教务处',   null,     'admin', array['学术']),
      ('44444444-4444-4444-8444-444444444444'::uuid, 'li@campus.edu.cn',      '李思远', '学生', '机械工程学院',   '2024级', 'student', array['体育','公益']),
      ('55555555-5555-4555-8555-555555555555'::uuid, 'wang@campus.edu.cn',    '王悦',   '学生', '外国语学院',     '2023级', 'student', array['文艺','音乐','摄影']),
      ('66666666-6666-4666-8666-666666666666'::uuid, 'zhao@campus.edu.cn',    '赵一鸣', '学生', '软件学院',       '2024级', 'student', array['技术','学术']),
      ('77777777-7777-4777-8777-777777777777'::uuid, 'sun@campus.edu.cn',     '孙嘉宁', '主办方', '计算机学院学生会', '2022级', 'organizer', array['技术','公益']),
      ('88888888-8888-4888-8888-888888888888'::uuid, 'chen@campus.edu.cn',    '陈可',   '学生', '商学院',         '2025级', 'student', array['创业','社交'])
    ) as t(id, email, nickname, college_role_name, college, grade, role, interests)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000',
      u.id, 'authenticated', 'authenticated', u.email,
      crypt('123456', gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object(
        'nickname', u.nickname,
        'college', u.college,
        'grade', u.grade,
        'role', u.role,
        'interests', to_jsonb(u.interests)
      ),
      now(), now(), '', '', '', ''
    )
    on conflict (id) do nothing;

    insert into auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), u.id::text, u.id,
      jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
      'email', now(), now(), now()
    )
    on conflict do nothing;
  end loop;
end $$;

-- 兜底：确保档案存在且角色正确（触发器正常时这里是空操作）
insert into public.profiles (id, nickname, college, grade, role, interests)
select u.id,
       u.raw_user_meta_data ->> 'nickname',
       u.raw_user_meta_data ->> 'college',
       u.raw_user_meta_data ->> 'grade',
       coalesce(u.raw_user_meta_data ->> 'role', 'student'),
       coalesce((select array_agg(v) from jsonb_array_elements_text(coalesce(u.raw_user_meta_data -> 'interests', '[]'::jsonb)) v), '{}')
from auth.users u
where u.email in (
  'student@campus.edu.cn', 'club@campus.edu.cn', 'admin@campus.edu.cn', 'li@campus.edu.cn',
  'wang@campus.edu.cn', 'zhao@campus.edu.cn', 'sun@campus.edu.cn', 'chen@campus.edu.cn'
)
on conflict (id) do nothing;

-- ---------- 活动 ----------
insert into public.events
  (id, title, subtitle, description, category_id, tags, venue, start_at, end_at, signup_deadline,
   capacity, fee, cover_emoji, cover_theme, organizer_id, status, need_volunteer)
values
  ('e1000000-0000-4000-8000-000000000001',
   '「码上出发」校园编程马拉松 48 小时',
   '48 小时极限开发，现场答辩赢取千元奖金与实习直通卡',
   E'活动时间：本周六 09:00 至周日 21:00\n参赛形式：3-5 人组队，可跨学院自由组队\n题目方向：校园服务、AI 应用、低代码工具\n\n赛程安排：\n1. 周六 09:00 开幕与命题发布\n2. 周六 10:00 至周日 18:00 连续开发，现场提供工位与夜宵\n3. 周日 19:00 项目路演，评委现场打分\n\n奖项设置：一等奖 1 组（1000 元）、二等奖 2 组（500 元）、最佳创意奖 1 组。',
   4, array['技术','编程','竞赛','团队'], '创新创业孵化基地 3 层', now() + interval '10 days', now() + interval '11 days', now() + interval '8 days',
   120, 0, '💻', 'night', '22222222-2222-4222-8222-222222222222', 'published', true),

  ('e1000000-0000-4000-8000-000000000002',
   '第十届校园十佳歌手总决赛',
   '12 位选手同台竞演，现场投票决定年度歌王',
   E'历经三场海选，12 位选手成功晋级总决赛。\n\n本场亮点：\n· 专业乐队现场伴奏\n· 校舞蹈队开场演出\n· 观众现场投票占最终成绩 30%\n\n入场方式：报名成功后凭电子票二维码于 18:30 开始入场，19:00 演出正式开始。',
   2, array['音乐','文艺','比赛'], '大学生活动中心 报告厅', now() + interval '5 days', now() + interval '5 days 3 hours', now() + interval '4 days',
   600, 0, '🎤', 'candy', '22222222-2222-4222-8222-222222222222', 'published', false),

  ('e1000000-0000-4000-8000-000000000003',
   '春季 3V3 篮球挑战赛',
   '自由组队报名，冠军队将代表学校出战市级联赛',
   E'比赛采用 3V3 半场制，每队 3-4 人（含 1 名替补）。\n\n赛制：小组循环 + 淘汰赛，每场 10 分钟或先得 21 分。\n报名要求：每队需在报名成功后到体育部确认队员名单。\n\n温馨提示：请自备球衣与运动鞋，赛前请充分热身。',
   3, array['体育','篮球','团队'], '东区篮球场', now() + interval '3 days', now() + interval '3 days 6 hours', now() + interval '2 days',
   96, 0, '🏀', 'sunset', '77777777-7777-4777-8777-777777777777', 'published', false),

  ('e1000000-0000-4000-8000-000000000004',
   '人工智能前沿讲座：大模型时代的就业地图',
   '计算机学院特聘教授 + 企业算法负责人对谈',
   E'主题：大模型时代的就业地图——从岗位需求到能力准备\n\n主讲人：\n· 计算机学院 王教授\n· 某头部互联网公司 算法团队负责人\n\n内容提纲：\n1. 大模型技术演进与产业落地现状\n2. 算法、工程、产品三类岗位的能力模型\n3. 在校生如何规划学习路径与项目经历\n4. 现场答疑（约 30 分钟）\n\n本讲座可计入第二课堂学分，请提前 15 分钟入场签到。',
   1, array['学术','技术','讲座'], '图书馆 5 楼报告厅', now() + interval '2 days', now() + interval '2 days 2 hours', now() + interval '1 day 12 hours',
   200, 0, '📚', 'ocean', '77777777-7777-4777-8777-777777777777', 'published', false),

  ('e1000000-0000-4000-8000-000000000005',
   '旧书漂流计划 · 暑期支教志愿者招募',
   '捐一本旧书，换一次支教机会',
   E'活动内容：\n· 现场捐书（教材、文学、科普均可），每本可换取纪念书签\n· 支教项目宣讲与志愿者现场报名\n· 旧书将统一整理后送往对口支教小学\n\n志愿者岗位：\n· 现场引导与登记\n· 图书分类与打包\n· 摄影记录\n\n参与志愿服务的同学可获得志愿时长证明。',
   5, array['公益','志愿','环保'], '中心广场 东侧', now() + interval '7 days', now() + interval '7 days 5 hours', now() + interval '6 days',
   80, 0, '🌱', 'forest', '22222222-2222-4222-8222-222222222222', 'published', true),

  ('e1000000-0000-4000-8000-000000000006',
   '社团联合招新游园会',
   '40+ 社团同场展示，一站式找到你的组织',
   E'现场设有社团展位、快闪舞台与集章抽奖。\n\n参与方式：线上报名领取电子票，入场后到服务台领取集章卡，集满 8 个社团印章即可参与抽奖。\n\n参展社团：街舞社、摄影协会、机器人协会、辩论队、话剧社、天文社、汉服社等 40 余个。',
   6, array['社交','社团','文艺'], '中心广场', now() + interval '14 days', now() + interval '14 days 6 hours', now() + interval '13 days',
   500, 0, '🎪', 'indigo', '22222222-2222-4222-8222-222222222222', 'published', false),

  ('e1000000-0000-4000-8000-000000000007',
   '创业项目路演夜（往期回顾）',
   '6 支学生创业团队向投资人现场路演',
   E'本期共有 6 支团队参与路演，覆盖校园生活服务、AI 教育、二手交易等方向。\n\n路演规则：8 分钟展示 + 5 分钟问答，由 3 位校外导师打分点评。\n\n活动已结束，可在活动评价中查看参与同学的反馈。',
   7, array['创业','路演','投资'], '创新创业孵化基地 路演厅', now() - interval '5 days', now() - interval '5 days' + interval '3 hours', now() - interval '6 days',
   80, 0, '🚀', 'sunset', '22222222-2222-4222-8222-222222222222', 'closed', false)
on conflict (id) do nothing;

-- ---------- 报名与电子票 ----------
insert into public.registrations (event_id, user_id, ticket_no, status, created_at, checked_in_at)
select v.event_id,
       u.id,
       'CEH' || to_char(now(), 'YYMMDD') || v.suffix,
       v.status,
       now() - (v.hours_ago || ' hours')::interval,
       case when v.status = 'checked_in' then now() - ((v.hours_ago - 2) || ' hours')::interval else null end
from (values
  -- 编程马拉松
  ('e1000000-0000-4000-8000-000000000001'::uuid, 'student@campus.edu.cn', 'A0001', 'registered', 30),
  ('e1000000-0000-4000-8000-000000000001'::uuid, 'zhao@campus.edu.cn',    'A0002', 'registered', 26),
  ('e1000000-0000-4000-8000-000000000001'::uuid, 'chen@campus.edu.cn',    'A0003', 'registered', 20),
  -- 十佳歌手
  ('e1000000-0000-4000-8000-000000000002'::uuid, 'wang@campus.edu.cn',    'A0004', 'registered', 50),
  ('e1000000-0000-4000-8000-000000000002'::uuid, 'student@campus.edu.cn', 'A0005', 'registered', 12),
  ('e1000000-0000-4000-8000-000000000002'::uuid, 'li@campus.edu.cn',      'A0006', 'registered', 22),
  -- 篮球赛
  ('e1000000-0000-4000-8000-000000000003'::uuid, 'li@campus.edu.cn',      'A0007', 'registered', 18),
  ('e1000000-0000-4000-8000-000000000003'::uuid, 'zhao@campus.edu.cn',    'A0008', 'registered', 16),
  -- AI 讲座
  ('e1000000-0000-4000-8000-000000000004'::uuid, 'student@campus.edu.cn', 'A0009', 'registered', 9),
  ('e1000000-0000-4000-8000-000000000004'::uuid, 'zhao@campus.edu.cn',    'A0010', 'registered', 8),
  ('e1000000-0000-4000-8000-000000000004'::uuid, 'wang@campus.edu.cn',    'A0011', 'registered', 7),
  ('e1000000-0000-4000-8000-000000000004'::uuid, 'chen@campus.edu.cn',    'A0012', 'registered', 6),
  -- 旧书漂流 / 支教
  ('e1000000-0000-4000-8000-000000000005'::uuid, 'wang@campus.edu.cn',    'A0013', 'registered', 14),
  ('e1000000-0000-4000-8000-000000000005'::uuid, 'li@campus.edu.cn',      'A0014', 'registered', 13),
  -- 社团招新
  ('e1000000-0000-4000-8000-000000000006'::uuid, 'chen@campus.edu.cn',    'A0015', 'registered', 5),
  ('e1000000-0000-4000-8000-000000000006'::uuid, 'student@campus.edu.cn', 'A0016', 'registered', 4),
  -- 往期路演（已核销，供看板展示）
  ('e1000000-0000-4000-8000-000000000007'::uuid, 'student@campus.edu.cn', 'A0017', 'checked_in', 130),
  ('e1000000-0000-4000-8000-000000000007'::uuid, 'chen@campus.edu.cn',    'A0018', 'checked_in', 128),
  ('e1000000-0000-4000-8000-000000000007'::uuid, 'zhao@campus.edu.cn',    'A0019', 'checked_in', 126),
  ('e1000000-0000-4000-8000-000000000007'::uuid, 'wang@campus.edu.cn',    'A0020', 'registered', 120)
) as v(event_id, email, suffix, status, hours_ago)
join auth.users u on u.email = v.email
on conflict do nothing;

-- ---------- 志愿者岗位 ----------
insert into public.volunteer_posts (id, event_id, title, duty, quota, work_hours)
values
  ('f1000000-0000-4000-8000-000000000001', 'e1000000-0000-4000-8000-000000000005', '现场引导与登记', '引导同学捐书、登记信息、发放书签', 12, 4),
  ('f1000000-0000-4000-8000-000000000002', 'e1000000-0000-4000-8000-000000000005', '图书分类与打包', '按类别整理旧书、装箱贴标', 8, 4),
  ('f1000000-0000-4000-8000-000000000003', 'e1000000-0000-4000-8000-000000000005', '摄影记录',     '活动现场照片与短视频记录', 2, 5),
  ('f1000000-0000-4000-8000-000000000004', 'e1000000-0000-4000-8000-000000000001', '赛事技术支援', '现场网络、电源与设备调试支持', 6, 12),
  ('f1000000-0000-4000-8000-000000000005', 'e1000000-0000-4000-8000-000000000001', '签到与秩序维护', '选手签到、物料发放、现场秩序', 8, 8)
on conflict (id) do nothing;

insert into public.volunteer_signups (post_id, user_id, status)
select v.post_id, u.id, v.status
from (values
  ('f1000000-0000-4000-8000-000000000001'::uuid, 'wang@campus.edu.cn',    'approved'),
  ('f1000000-0000-4000-8000-000000000002'::uuid, 'li@campus.edu.cn',      'applied'),
  ('f1000000-0000-4000-8000-000000000003'::uuid, 'student@campus.edu.cn', 'applied'),
  ('f1000000-0000-4000-8000-000000000004'::uuid, 'zhao@campus.edu.cn',    'approved')
) as v(post_id, email, status)
join auth.users u on u.email = v.email
on conflict do nothing;

-- ---------- 活动评价 ----------
insert into public.feedback (event_id, user_id, rating, content)
select v.event_id, u.id, v.rating, v.content
from (values
  ('e1000000-0000-4000-8000-000000000007'::uuid, 'student@campus.edu.cn', 5, '路演节奏很紧凑，投资人点评很实在，当场就约了后续沟通。'),
  ('e1000000-0000-4000-8000-000000000007'::uuid, 'chen@campus.edu.cn',    4, '整体不错，希望下次能留更多自由交流时间。'),
  ('e1000000-0000-4000-8000-000000000007'::uuid, 'zhao@campus.edu.cn',    5, '第一次这么近距离看项目路演，收获很大。')
) as v(event_id, email, rating, content)
join auth.users u on u.email = v.email
on conflict do nothing;

-- ---------- 核销流水（与已核销报名对应） ----------
insert into public.checkin_logs (registration_id, event_id, operator_id, method, result)
select r.id, r.event_id, r.checked_in_by, 'manual', 'success'
from public.registrations r
where r.status = 'checked_in' and r.checked_in_by is null
  and r.event_id = 'e1000000-0000-4000-8000-000000000007';

update public.registrations
   set checked_in_by = '22222222-2222-4222-8222-222222222222'
 where status = 'checked_in' and checked_in_by is null;