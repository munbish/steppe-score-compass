drop policy if exists "Read versions" on public.scoring_versions;
create policy "Staff read versions" on public.scoring_versions for select to authenticated using ((select public.is_staff()));