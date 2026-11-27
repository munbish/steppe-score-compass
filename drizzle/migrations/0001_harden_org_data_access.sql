create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name',new.raw_user_meta_data->>'full_name',split_part(new.email,'@',1)),new.email);
  insert into public.user_roles (user_id, role) values (new.id, 'business_owner') on conflict do nothing;
  return new;
end; $$;
alter policy "Read profiles" on public.profiles using (id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'super_admin')));
create or replace function public.validate_assessment_org() returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if not exists (select 1 from public.assessments where id=new.assessment_id and organization_id=new.organization_id) then
    raise exception 'Assessment organization mismatch';
  end if;
  return new;
end; $$;
do $$ declare t text; begin
foreach t in array array['business_profiles','financial_records','assessment_answers','score_results','recommendations','uploaded_documents'] loop
execute format('create trigger validate_parent_org before insert or update on public.%I for each row execute function public.validate_assessment_org()',t);
end loop;
end $$;
alter policy "Read benchmarks" on public.benchmark_data using ((select public.has_role((select auth.uid()), 'super_admin')));
create or replace function public.benchmark_summary(_business_type text, _location text default null, _period text default null)
returns table(metric text, average numeric, observations bigint)
language sql stable security definer set search_path = public as $$
  select b.metric, avg(b.value), count(*) from public.benchmark_data b
  where b.verified and b.business_type=_business_type
  and (_location is null or b.location=_location)
  and (_period is null or b.period=_period)
  group by b.metric having count(*)>=10
$$;
revoke execute on function public.benchmark_summary(text,text,text) from public,anon;
grant execute on function public.benchmark_summary(text,text,text) to authenticated,service_role;