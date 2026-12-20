-- Only the hash of the incoming message ID and the processing time are retained.
create table ridefix.wa_receipts(
 digest text primary key check(digest ~ '^[a-f0-9]{64}$'),
 received timestamptz not null default now()
);
alter table ridefix.wa_receipts enable row level security;
revoke all on ridefix.wa_receipts from public,anon,authenticated;
create function public.ridefix_wa_claim(d text, release_claim boolean default false)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if release_claim then
   delete from ridefix.wa_receipts where digest=d;
   return found;
 end if;
 delete from ridefix.wa_receipts where received<now()-interval '26 hours';
 insert into ridefix.wa_receipts(digest) values(d) on conflict do nothing;
 return found;
end $$;
revoke all on function public.ridefix_wa_claim(text,boolean) from public,anon,authenticated;
grant execute on function public.ridefix_wa_claim(text,boolean) to service_role;
