-- ============ ENUMS ============
create type public.app_role as enum ('admin', 'member');
create type public.form_status as enum ('draft', 'published', 'archived');
create type public.field_type as enum (
  'welcome','thank_you','section',
  'short_text','long_text','email','phone','number',
  'multiple_choice','checkboxes','dropdown','yes_no',
  'date','file_upload','rating','nps','scale'
);
create type public.lead_stage as enum ('new','contacted','qualified','proposal','won','lost');

-- ============ PROFILES ============
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  company text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create policy "Users view own profile" on public.profiles for select using (auth.uid() = id);
create policy "Users update own profile" on public.profiles for update using (auth.uid() = id);
create policy "Users insert own profile" on public.profiles for insert with check (auth.uid() = id);

-- ============ ROLES ============
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role app_role not null default 'member',
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create policy "Users view own roles" on public.user_roles for select using (auth.uid() = user_id);

-- ============ AUTO PROFILE TRIGGER ============
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''));
  insert into public.user_roles (user_id, role) values (new.id, 'member');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============ UPDATED_AT HELPER ============
create or replace function public.tg_set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

-- ============ FORMS ============
create table public.forms (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Untitled form',
  description text,
  slug text not null unique,
  status form_status not null default 'draft',
  theme jsonb not null default '{"primary":"243 82% 62%","background":"0 0% 100%"}'::jsonb,
  settings jsonb not null default '{"thankYouMessage":"Obrigado!","redirectUrl":null,"showProgress":true}'::jsonb,
  submissions_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.forms enable row level security;
create trigger forms_updated_at before update on public.forms for each row execute function public.tg_set_updated_at();

create policy "Owners manage own forms" on public.forms for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "Anyone can view published forms" on public.forms for select using (status = 'published');

-- ============ FIELDS ============
create table public.form_fields (
  id uuid primary key default gen_random_uuid(),
  form_id uuid not null references public.forms(id) on delete cascade,
  position int not null default 0,
  type field_type not null,
  label text not null default '',
  description text,
  placeholder text,
  required boolean not null default false,
  options jsonb not null default '[]'::jsonb,
  logic jsonb not null default '[]'::jsonb,
  score_weights jsonb not null default '{}'::jsonb,
  validation jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.form_fields enable row level security;
create index on public.form_fields (form_id, position);

create policy "Owners manage fields" on public.form_fields for all
  using (exists (select 1 from public.forms f where f.id = form_id and f.owner_id = auth.uid()))
  with check (exists (select 1 from public.forms f where f.id = form_id and f.owner_id = auth.uid()));
create policy "Public can view fields of published forms" on public.form_fields for select
  using (exists (select 1 from public.forms f where f.id = form_id and f.status = 'published'));

-- ============ SUBMISSIONS ============
create table public.form_submissions (
  id uuid primary key default gen_random_uuid(),
  form_id uuid not null references public.forms(id) on delete cascade,
  completed_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb,
  score int not null default 0
);
alter table public.form_submissions enable row level security;
create index on public.form_submissions (form_id, completed_at desc);

create policy "Owners view submissions" on public.form_submissions for select
  using (exists (select 1 from public.forms f where f.id = form_id and f.owner_id = auth.uid()));
create policy "Anyone can submit to published forms" on public.form_submissions for insert
  with check (exists (select 1 from public.forms f where f.id = form_id and f.status = 'published'));

-- ============ ANSWERS ============
create table public.submission_answers (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.form_submissions(id) on delete cascade,
  field_id uuid not null references public.form_fields(id) on delete cascade,
  value jsonb not null default 'null'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.submission_answers enable row level security;
create index on public.submission_answers (submission_id);

create policy "Owners view answers" on public.submission_answers for select
  using (exists (
    select 1 from public.form_submissions s join public.forms f on f.id = s.form_id
    where s.id = submission_id and f.owner_id = auth.uid()
  ));
create policy "Public insert answers for published forms" on public.submission_answers for insert
  with check (exists (
    select 1 from public.form_submissions s join public.forms f on f.id = s.form_id
    where s.id = submission_id and f.status = 'published'
  ));

-- ============ LEADS ============
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  form_id uuid references public.forms(id) on delete set null,
  submission_id uuid references public.form_submissions(id) on delete set null,
  name text,
  email text,
  phone text,
  score int not null default 0,
  stage lead_stage not null default 'new',
  tags text[] not null default '{}',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.leads enable row level security;
create index on public.leads (owner_id, created_at desc);
create trigger leads_updated_at before update on public.leads for each row execute function public.tg_set_updated_at();

create policy "Owners manage leads" on public.leads for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "Public can insert leads via published forms" on public.leads for insert
  with check (form_id is not null and exists (select 1 from public.forms f where f.id = form_id and f.status = 'published' and f.owner_id = owner_id));

-- ============ LEAD ACTIVITIES ============
create table public.lead_activities (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  type text not null,
  content text,
  created_at timestamptz not null default now()
);
alter table public.lead_activities enable row level security;
create index on public.lead_activities (lead_id, created_at desc);

create policy "Owners manage activities" on public.lead_activities for all
  using (exists (select 1 from public.leads l where l.id = lead_id and l.owner_id = auth.uid()))
  with check (exists (select 1 from public.leads l where l.id = lead_id and l.owner_id = auth.uid()));

-- ============ WEBHOOKS ============
create table public.webhooks (
  id uuid primary key default gen_random_uuid(),
  form_id uuid not null references public.forms(id) on delete cascade,
  url text not null,
  secret text not null default encode(gen_random_bytes(24), 'hex'),
  active boolean not null default true,
  events text[] not null default '{submission.created}',
  created_at timestamptz not null default now()
);
alter table public.webhooks enable row level security;

create policy "Owners manage webhooks" on public.webhooks for all
  using (exists (select 1 from public.forms f where f.id = form_id and f.owner_id = auth.uid()))
  with check (exists (select 1 from public.forms f where f.id = form_id and f.owner_id = auth.uid()));

create table public.webhook_deliveries (
  id uuid primary key default gen_random_uuid(),
  webhook_id uuid not null references public.webhooks(id) on delete cascade,
  status int,
  payload jsonb,
  response text,
  attempted_at timestamptz not null default now()
);
alter table public.webhook_deliveries enable row level security;
create index on public.webhook_deliveries (webhook_id, attempted_at desc);

create policy "Owners view deliveries" on public.webhook_deliveries for select
  using (exists (
    select 1 from public.webhooks w join public.forms f on f.id = w.form_id
    where w.id = webhook_id and f.owner_id = auth.uid()
  ));

-- ============ INCREMENT SUBMISSIONS COUNT ============
create or replace function public.tg_increment_submissions()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.forms set submissions_count = submissions_count + 1 where id = new.form_id;
  return new;
end;
$$;
create trigger submissions_count_trigger after insert on public.form_submissions
  for each row execute function public.tg_increment_submissions();

-- ============ STORAGE BUCKET ============
insert into storage.buckets (id, name, public) values ('form-uploads', 'form-uploads', false)
on conflict (id) do nothing;

create policy "Owners view form uploads" on storage.objects for select
  using (bucket_id = 'form-uploads' and auth.uid()::text = (storage.foldername(name))[1]);
create policy "Anyone can upload to form-uploads" on storage.objects for insert
  with check (bucket_id = 'form-uploads');