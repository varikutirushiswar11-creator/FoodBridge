-- ==============================================================================
-- FOODBRIDGE — STRICT ADDRESS VALIDATION & CLEANUP OF JUNK-ADDRESS ACCOUNTS
-- Rejects placeholder/invalid addresses ('hi', 'hello', 'test', < 10 chars)
-- at the database layer and removes existing non-admin fake-address users.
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

-- 1. Remove existing non-admin users who registered with fake/invalid addresses
delete from public.ngo_profiles where not public.is_valid_physical_address(full_address);
delete from public.donor_profiles where not public.is_valid_physical_address(address);
delete from public.volunteer_profiles where length(trim(coalesce(address, ''))) > 0 and not public.is_valid_physical_address(address);

delete from public.profiles p
where p.role <> 'ADMIN'
  and not exists (select 1 from public.donor_profiles d where d.user_id = p.id)
  and not exists (select 1 from public.ngo_profiles n where n.user_id = p.id)
  and not exists (select 1 from public.volunteer_profiles v where v.user_id = p.id)
  and (
    lower(trim(p.full_name)) in ('hi','hello','test','karna karna')
    or p.email = 'karnayashvirat@gmail.com'
  );

-- 2. Enforce strict address validation on future inserts/updates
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

  if tg_table_name = 'volunteer_profiles' and trim(coalesce(v_addr, '')) = '' then
    return new;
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
