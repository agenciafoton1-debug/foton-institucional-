-- Banco do site da Fóton. Rodado a cada inicialização (idempotente).

create table if not exists users (
  id            serial primary key,
  email         text not null unique,
  name          text not null,
  role          text not null default 'editor' check (role in ('admin', 'editor')),
  password_hash text not null,
  active        boolean not null default true,
  created_at    timestamptz not null default now(),
  last_login_at timestamptz
);

create table if not exists sessions (
  token_hash text primary key,
  user_id    int not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists sessions_expires on sessions(expires_at);

create table if not exists media (
  id         serial primary key,
  filename   text not null,
  mime       text not null,
  width      int,
  height     int,
  bytes      int not null,
  data       bytea not null,
  alt        text not null default '',
  created_by int references users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists posts (
  id           serial primary key,
  slug         text not null unique,
  title        text not null,
  excerpt      text not null default '',
  category     text not null default '',
  body_html    text not null default '',
  cover_id     int references media(id) on delete set null,
  cover_alt    text not null default '',
  seo_title    text not null default '',
  seo_desc     text not null default '',
  author       text not null default '',
  status       text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,             -- no futuro = agendado
  created_by   int references users(id) on delete set null,
  updated_by   int references users(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists posts_pub on posts(status, published_at desc);

-- versões anteriores de cada artigo (uma por salvamento)
create table if not exists post_revisions (
  id         serial primary key,
  post_id    int not null references posts(id) on delete cascade,
  data       jsonb not null,
  saved_by   int references users(id) on delete set null,
  saved_at   timestamptz not null default now()
);
create index if not exists post_revisions_post on post_revisions(post_id, saved_at desc);

-- endereço antigo -> artigo (quando o slug muda, o link velho continua funcionando)
create table if not exists slug_redirects (
  old_slug text primary key,
  post_id  int not null references posts(id) on delete cascade
);

create table if not exists leads (
  id         serial primary key,
  name       text not null,
  email      text not null,
  phone      text not null default '',
  subject    text not null default '',
  message    text not null,
  page       text not null default '',
  status     text not null default 'novo' check (status in ('novo', 'em_contato', 'cliente', 'descartado')),
  notes      text not null default '',
  ip_hash    text not null default '',
  user_agent text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists leads_created on leads(created_at desc);

-- CRM (dez/2026): funil de vendas, próximo passo, valor, origem e histórico de cada contato
alter table leads add column if not exists source      text not null default 'site';
alter table leads add column if not exists plan        text not null default '';
alter table leads add column if not exists value_cents int;
alter table leads add column if not exists next_action text not null default '';
alter table leads add column if not exists next_at     timestamptz;
alter table leads add column if not exists lost_reason text not null default '';
alter table leads add column if not exists owner_id    int references users(id) on delete set null;
alter table leads add column if not exists stage_at    timestamptz not null default now();
-- etapas antigas -> novas ("descartado" virou "perdido")
alter table leads drop constraint if exists leads_status_check;
update leads set status = 'perdido' where status = 'descartado';
alter table leads add constraint leads_status_check check (status in ('novo', 'em_contato', 'proposta', 'negociacao', 'cliente', 'perdido'));
create index if not exists leads_next_at on leads(next_at) where next_at is not null;

create table if not exists lead_activities (
  id         serial primary key,
  lead_id    int not null references leads(id) on delete cascade,
  user_id    int references users(id) on delete set null,
  kind       text not null default 'nota' check (kind in ('nota', 'ligacao', 'whatsapp', 'email', 'reuniao', 'etapa', 'sistema')),
  body       text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists lead_activities_lead on lead_activities(lead_id, created_at desc);

create table if not exists audit_log (
  id         serial primary key,
  user_id    int references users(id) on delete set null,
  action     text not null,
  target     text not null default '',
  created_at timestamptz not null default now()
);
