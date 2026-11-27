create type public.app_role as enum ('super_admin','consultant','business_owner');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  email text,
  phone text,
  preferred_language text not null default 'mn',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select, insert, delete on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create policy "Own or admin read roles" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'super_admin')));
create policy "Admin insert roles" on public.user_roles for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'super_admin')));
create policy "Admin delete roles" on public.user_roles for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'super_admin')));

create policy "Read profiles" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'super_admin')) or (select public.has_role((select auth.uid()), 'consultant')));
create policy "Insert own profile" on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));
create policy "Update own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'super_admin')))
  with check (id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'super_admin')));

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)), new.email);
  if not exists (select 1 from public.user_roles where role = 'super_admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'super_admin');
  end if;
  insert into public.user_roles (user_id, role) values (new.id, 'business_owner') on conflict do nothing;
  return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  business_type text not null default 'restaurant',
  location text,
  consultant_id uuid references public.profiles(id) on delete set null,
  benchmark_consent boolean not null default false,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.organizations (consultant_id);
create index on public.organizations (created_by);
grant select, insert, update, delete on public.organizations to authenticated;
grant all on public.organizations to service_role;

create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  member_role text not null default 'owner',
  created_at timestamptz not null default now(),
  unique (organization_id, user_id)
);
create index on public.organization_members (user_id, organization_id);
grant select, insert, delete on public.organization_members to authenticated;
grant all on public.organization_members to service_role;

create or replace function public.accessible_org_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select id from public.organizations where public.has_role(auth.uid(), 'super_admin')
  union select organization_id from public.organization_members where user_id = auth.uid()
  union select id from public.organizations where consultant_id = auth.uid() and public.has_role(auth.uid(), 'consultant')
$$;
revoke execute on function public.accessible_org_ids() from public, anon;
grant execute on function public.accessible_org_ids() to authenticated, service_role;

alter table public.organizations enable row level security;
create policy "Read accessible orgs" on public.organizations for select to authenticated
  using (id in (select public.accessible_org_ids()) or created_by = (select auth.uid()));
create policy "Create orgs" on public.organizations for insert to authenticated
  with check (created_by = (select auth.uid()));
create policy "Update accessible orgs" on public.organizations for update to authenticated
  using (id in (select public.accessible_org_ids())) with check (id in (select public.accessible_org_ids()));
create policy "Admin delete orgs" on public.organizations for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'super_admin')));

create or replace function public.add_creator_membership()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.organization_members (organization_id, user_id, member_role) values (new.id, new.created_by, 'owner') on conflict do nothing;
  return new;
end; $$;
create trigger on_org_created after insert on public.organizations for each row execute function public.add_creator_membership();

alter table public.organization_members enable row level security;
create policy "Read memberships" on public.organization_members for select to authenticated
  using (user_id = (select auth.uid()) or organization_id in (select public.accessible_org_ids()));
create policy "Admin add members" on public.organization_members for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'super_admin')));
create policy "Admin remove members" on public.organization_members for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'super_admin')));

create table public.scoring_versions (
  id uuid primary key default gen_random_uuid(),
  version text not null unique,
  description text,
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);
grant select on public.scoring_versions to authenticated;
grant insert, update, delete on public.scoring_versions to authenticated;
grant all on public.scoring_versions to service_role;
alter table public.scoring_versions enable row level security;
create policy "Read versions" on public.scoring_versions for select to authenticated using (true);
create policy "Admin insert versions" on public.scoring_versions for insert to authenticated with check ((select public.has_role((select auth.uid()), 'super_admin')));
create policy "Admin update versions" on public.scoring_versions for update to authenticated using ((select public.has_role((select auth.uid()), 'super_admin'))) with check ((select public.has_role((select auth.uid()), 'super_admin')));
create policy "Admin delete versions" on public.scoring_versions for delete to authenticated using ((select public.has_role((select auth.uid()), 'super_admin')));
insert into public.scoring_versions (version, description, is_active) values ('1.0', 'FOOD BIZ SCORE V1.0 — 70 шалгуур, 7 ангилал', true);

create table public.assessments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  scoring_version text not null default '1.0',
  period text,
  status text not null default 'draft',
  current_step int not null default 1,
  created_by uuid not null default auth.uid(),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.assessments (organization_id, created_at desc);
grant select, insert, update, delete on public.assessments to authenticated;
grant all on public.assessments to service_role;
alter table public.assessments enable row level security;
create policy "Read assessments" on public.assessments for select to authenticated using (organization_id in (select public.accessible_org_ids()));
create policy "Insert assessments" on public.assessments for insert to authenticated with check (organization_id in (select public.accessible_org_ids()));
create policy "Update assessments" on public.assessments for update to authenticated using (organization_id in (select public.accessible_org_ids())) with check (organization_id in (select public.accessible_org_ids()));
create policy "Delete assessments" on public.assessments for delete to authenticated using (organization_id in (select public.accessible_org_ids()));

-- One row per assessment for each data block
create table public.business_profiles (
  assessment_id uuid primary key references public.assessments(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  data jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
create table public.financial_records (
  assessment_id uuid primary key references public.assessments(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  data jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
create table public.assessment_answers (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.assessments(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  criterion_id text not null,
  score int check (score between 0 and 5),
  note text,
  updated_at timestamptz not null default now(),
  unique (assessment_id, criterion_id)
);
create table public.score_results (
  assessment_id uuid primary key references public.assessments(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  overall numeric,
  coverage numeric,
  category_scores jsonb not null default '{}',
  kpis jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
create table public.recommendations (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.assessments(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  content jsonb not null,
  model text,
  created_at timestamptz not null default now()
);
create table public.uploaded_documents (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid references public.assessments(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  file_name text not null,
  storage_path text not null,
  created_at timestamptz not null default now()
);
create index on public.business_profiles (organization_id);
create index on public.financial_records (organization_id);
create index on public.assessment_answers (organization_id);
create index on public.score_results (organization_id);
create index on public.recommendations (assessment_id, created_at desc);
create index on public.recommendations (organization_id);
create index on public.uploaded_documents (organization_id);
create index on public.uploaded_documents (assessment_id);

do $$ declare t text; begin
  foreach t in array array['business_profiles','financial_records','assessment_answers','score_results','recommendations','uploaded_documents'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "Read %1$s" on public.%1$I for select to authenticated using (organization_id in (select public.accessible_org_ids()))', t);
    execute format('create policy "Insert %1$s" on public.%1$I for insert to authenticated with check (organization_id in (select public.accessible_org_ids()))', t);
    execute format('create policy "Update %1$s" on public.%1$I for update to authenticated using (organization_id in (select public.accessible_org_ids())) with check (organization_id in (select public.accessible_org_ids()))', t);
    execute format('create policy "Delete %1$s" on public.%1$I for delete to authenticated using (organization_id in (select public.accessible_org_ids()))', t);
  end loop;
end $$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role(auth.uid(),'super_admin') or public.has_role(auth.uid(),'consultant')
$$;
revoke execute on function public.is_staff() from public, anon;
grant execute on function public.is_staff() to authenticated, service_role;

create table public.crm_leads (
  id uuid primary key default gen_random_uuid(),
  company_name text not null,
  contact_person text,
  contact_phone text,
  contact_email text,
  business_category text,
  organization_id uuid references public.organizations(id) on delete set null,
  assessment_status text not null default 'none',
  consulting_service text,
  quotation_amount numeric,
  proposal_status text not null default 'not_sent',
  contract_status text not null default 'none',
  project_owner uuid references public.profiles(id) on delete set null,
  next_action text,
  follow_up_date date,
  stage text not null default 'lead',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.crm_leads (organization_id);
create index on public.crm_leads (project_owner);
create table public.consulting_projects (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references public.crm_leads(id) on delete set null,
  organization_id uuid references public.organizations(id) on delete set null,
  title text not null,
  service text,
  amount numeric,
  paid boolean not null default false,
  status text not null default 'active',
  created_at timestamptz not null default now()
);
create index on public.consulting_projects (lead_id);
create index on public.consulting_projects (organization_id);
do $$ declare t text; begin
  foreach t in array array['crm_leads','consulting_projects'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "Staff read %1$s" on public.%1$I for select to authenticated using ((select public.is_staff()))', t);
    execute format('create policy "Staff insert %1$s" on public.%1$I for insert to authenticated with check ((select public.is_staff()))', t);
    execute format('create policy "Staff update %1$s" on public.%1$I for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()))', t);
    execute format('create policy "Staff delete %1$s" on public.%1$I for delete to authenticated using ((select public.is_staff()))', t);
  end loop;
end $$;

create table public.benchmark_data (
  id uuid primary key default gen_random_uuid(),
  business_type text not null,
  location text,
  revenue_range text,
  size_range text,
  period text,
  metric text not null,
  value numeric not null,
  verified boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.benchmark_data (business_type, metric);
grant select, insert, update, delete on public.benchmark_data to authenticated;
grant all on public.benchmark_data to service_role;
alter table public.benchmark_data enable row level security;
create policy "Read benchmarks" on public.benchmark_data for select to authenticated using (true);
create policy "Admin insert benchmarks" on public.benchmark_data for insert to authenticated with check ((select public.has_role((select auth.uid()), 'super_admin')));
create policy "Admin update benchmarks" on public.benchmark_data for update to authenticated using ((select public.has_role((select auth.uid()), 'super_admin'))) with check ((select public.has_role((select auth.uid()), 'super_admin')));
create policy "Admin delete benchmarks" on public.benchmark_data for delete to authenticated using ((select public.has_role((select auth.uid()), 'super_admin')));

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid default auth.uid(),
  action text not null,
  entity text,
  entity_id text,
  details jsonb,
  created_at timestamptz not null default now()
);
create index on public.audit_logs (created_at desc);
grant select, insert on public.audit_logs to authenticated;
grant all on public.audit_logs to service_role;
alter table public.audit_logs enable row level security;
create policy "Admin read audit" on public.audit_logs for select to authenticated using ((select public.has_role((select auth.uid()), 'super_admin')));
create policy "Write own audit" on public.audit_logs for insert to authenticated with check (actor_id = (select auth.uid()));