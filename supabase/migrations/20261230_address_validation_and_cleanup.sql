-- ==============================================================================
-- FOODBRIDGE — STRICT ADDRESS VALIDATION, ADMIN DELETE RLS & JUNK USER CLEANUP
-- ==============================================================================

create or replace function public.is_valid_physical_address(p_addr text)
returns boolean
language plpgsql
immutable
as $$
declare
  v_clean text := trim(coalesce(p_addr, ''));
  v_lower text := lower(v_clean);
begin
  if length(v_clean) < 10 then
    return false;
  end if;
  if v_lower in ('hi','hii','hello','hey','test','testing','asdf','qwerty','abc','abcd','xyz','na','n/a','none','nil','null','fake','sample','demo','ok','yes','no','nothing','unknown') then
    return false;
  end if;
  if v_clean !~ '[a-zA-Z\u0C00-\u0C7F]{3,}' then
    return false;
  end if;
  return true;
end;
$$;

-- 1. Grant Admin DELETE RLS policies so Admin Remove button works in Supabase
drop policy if exists "Admins can delete non-admin profiles" on public.profiles;
create policy "Admins can delete non-admin profiles"
  on public.profiles for delete
  using (public.is_admin() and role <> 'ADMIN');

drop policy if exists "Admins can delete donor_profiles" on public.donor_profiles;
create policy "Admins can delete donor_profiles"
  on public.donor_profiles for delete
  using (public.is_admin());

drop policy if exists "Admins can delete ngo_profiles" on public.ngo_profiles;
create policy "Admins can delete ngo_profiles"
  on public.ngo_profiles for delete
  using (public.is_admin());

drop policy if exists "Admins can delete volunteer_profiles" on public.volunteer_profiles;
create policy "Admins can delete volunteer_profiles"
  on public.volunteer_profiles for delete
  using (public.is_admin());

-- 2. Secure Admin RPC to cleanly remove a non-admin user & all their dependent records
create or replace function public.admin_delete_user(p_target_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_role user_role;
begin
  if not public.is_admin() then
    raise exception 'Unauthorized: Admin privileges required';
  end if;

  select role into v_role from public.profiles where id = p_target_user_id;
  if v_role = 'ADMIN' then
    raise exception 'Administrator accounts cannot be removed';
  end if;

  delete from public.notifications where user_id = p_target_user_id;
  delete from public.complaints where reporter_id = p_target_user_id;
  delete from public.volunteer_tasks where volunteer_id = p_target_user_id or ngo_id = p_target_user_id;
  delete from public.donation_requests where ngo_id = p_target_user_id;
  delete from public.donations where donor_id = p_target_user_id;
  delete from public.donor_profiles where user_id = p_target_user_id;
  delete from public.ngo_profiles where user_id = p_target_user_id;
  delete from public.volunteer_profiles where user_id = p_target_user_id;
  delete from public.profiles where id = p_target_user_id and role <> 'ADMIN';
  delete from auth.users where id = p_target_user_id;

  return true;
end;
$$;

grant execute on function public.admin_delete_user(uuid) to authenticated;

-- 3. Immediately remove existing non-admin users who registered with fake/invalid addresses
do $$
declare
  v_uid uuid;
begin
  for v_uid in
    select p.id
    from public.profiles p
    left join public.donor_profiles d on d.user_id = p.id
    left join public.ngo_profiles n on n.user_id = p.id
    left join public.volunteer_profiles v on v.user_id = p.id
    where p.role <> 'ADMIN'
      and (
        (p.role = 'NGO' and not public.is_valid_physical_address(n.full_address))
        or (p.role = 'DONOR' and not public.is_valid_physical_address(d.address))
        or (p.role = 'VOLUNTEER' and not public.is_valid_physical_address(v.address))
      )
  loop
    delete from public.notifications where user_id = v_uid;
    delete from public.complaints where reporter_id = v_uid;
    delete from public.volunteer_tasks where volunteer_id = v_uid or ngo_id = v_uid;
    delete from public.donation_requests where ngo_id = v_uid;
    delete from public.donations where donor_id = v_uid;
    delete from public.donor_profiles where user_id = v_uid;
    delete from public.ngo_profiles where user_id = v_uid;
    delete from public.volunteer_profiles where user_id = v_uid;
    delete from public.profiles where id = v_uid and role <> 'ADMIN';
    delete from auth.users where id = v_uid;
  end loop;
end $$;

-- 4. Enforce strict address validation on future inserts/updates
create or replace function public.enforce_valid_profile_address()
returns trigger
language plpgsql
as $$
declare
  v_addr text;
begin
  if tg_table_name = 'ngo_profiles' then
    v_addr := new.full_address;
  else
    v_addr := new.address;
  end if;

  if not public.is_valid_physical_address(v_addr) then
    raise exception 'Invalid address: please provide a complete street, area, and city address (at least 10 characters).';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_validate_donor_address on public.donor_profiles;
create trigger trg_validate_donor_address
before insert or update of address on public.donor_profiles
for each row execute function public.enforce_valid_profile_address();

drop trigger if exists trg_validate_ngo_address on public.ngo_profiles;
create trigger trg_validate_ngo_address
before insert or update of full_address on public.ngo_profiles
for each row execute function public.enforce_valid_profile_address();

drop trigger if exists trg_validate_volunteer_address on public.volunteer_profiles;
create trigger trg_validate_volunteer_address
before insert or update of address on public.volunteer_profiles
for each row execute function public.enforce_valid_profile_address();
