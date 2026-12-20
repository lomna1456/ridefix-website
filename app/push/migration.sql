begin;
create extension if not exists pg_net with schema extensions;
revoke all on net.http_request_queue, net._http_response from public, anon, authenticated;
create extension if not exists pg_cron;
create table ridefix.push_devices (
 endpoint text primary key check(length(endpoint) between 35 and 1500 and endpoint ~ '^https://(fcm[.]googleapis[.]com/fcm/send/|updates[.]push[.]services[.]mozilla[.]com/wpush/v[0-9]+/|web[.]push[.]apple[.]com/)[A-Za-z0-9_:=.-]+$'),
 staff uuid not null references auth.users on delete cascade
);
create table ridefix.push_keys(singleton boolean primary key default true check(singleton), pair jsonb not null);
create table ridefix.push_queue (
 id uuid primary key default gen_random_uuid(), job uuid references ridefix.jobs on delete cascade,
 endpoint text references ridefix.push_devices on delete cascade not null,
 ticket uuid unique, attempts int default 0, due timestamptz default now(), created timestamptz default now(),
 unique(job,endpoint)
);
alter table ridefix.push_devices enable row level security;
alter table ridefix.push_keys enable row level security;
alter table ridefix.push_queue enable row level security;
revoke all on ridefix.push_devices,ridefix.push_keys,ridefix.push_queue from public,anon,authenticated;
create function ridefix.staff(u uuid) returns boolean language sql stable set search_path='' as $$
select exists(select from public.user_roles where user_id=u and role='admin')
or exists(select from ridefix.people where id=u and kind='mechanic' and approval='approved')
$$;
create function ridefix.dispatch(q uuid) returns void language plpgsql security definer set search_path='' as $$
declare t uuid;
begin
 update ridefix.push_queue set ticket=gen_random_uuid(), attempts=attempts+1,due=now()+interval '90 seconds'
 where id=q and due<=now() and attempts<4 returning ticket into t;
 if found then
 perform net.http_post(url:='https://bgnqpftsslybiywuvbun.supabase.co/functions/v1/ridefix-alerts',body:=jsonb_build_object('ticket',t),timeout_milliseconds:=30000);
 end if;
exception when others then raise warning 'Ridefix push dispatch postponed';
end $$;
create function ridefix.new_alert() returns trigger language plpgsql security definer set search_path='' as $$
declare q uuid;
begin
 for q in insert into ridefix.push_queue(job,endpoint) select new.id,endpoint from ridefix.push_devices where ridefix.staff(staff) returning id
 loop perform ridefix.dispatch(q); end loop;
 return new;
exception when others then raise warning 'Ridefix alert queue unavailable'; return new;
end $$;
create trigger booking_alert after insert on ridefix.jobs for each row execute function ridefix.new_alert();
create function ridefix.retry_alerts() returns void language plpgsql security definer set search_path='' as $$
declare q uuid;
begin
 delete from ridefix.push_queue where created<now()-interval '15 minutes' or (attempts>=4 and due<=now());
 for q in select id from ridefix.push_queue where due<=now() limit 100 loop perform ridefix.dispatch(q); end loop;
end $$;
select cron.schedule('ridefix-alert-retry','* * * * *','select ridefix.retry_alerts()');
revoke execute on function ridefix.staff(uuid),ridefix.new_alert(),ridefix.dispatch(uuid),ridefix.retry_alerts() from public,anon,authenticated;

create function public.rf_device(action text,device text) returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); q uuid;
begin
 if u is null then raise exception 'Sign in first'; end if;
 if action='off' then delete from ridefix.push_devices where endpoint=device and staff=u; return false; end if;
 if not ridefix.staff(u) then raise exception 'Staff only'; end if;
 perform pg_advisory_xact_lock(hashtext(u::text));
 if action='on' and not exists(select from ridefix.push_devices where endpoint=device and staff=u) then
 if (select count(*) from ridefix.push_devices where staff=u)>=10 then raise exception 'Device limit'; end if;
 insert into ridefix.push_devices values(device,u);
 elsif action='test' then
 if not exists(select from ridefix.push_devices where endpoint=device and staff=u) then return false; end if;
 if exists(select from ridefix.push_queue where endpoint=device and job is null) then return true; end if;
 insert into ridefix.push_queue(endpoint) values(device) returning id into q;
 perform ridefix.dispatch(q);
 end if;
 return exists(select from ridefix.push_devices where endpoint=device and staff=u);
end $$;
revoke all on function public.rf_device(text,text) from public,anon;
grant execute on function public.rf_device(text,text) to authenticated;

create function public.rf_keys(seed jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if seed is not null then insert into ridefix.push_keys(pair) values(seed) on conflict do nothing; end if;
 return (select pair from ridefix.push_keys);
end $$;
create function public.rf_claim(t uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare r ridefix.push_queue;
begin
 update ridefix.push_queue set ticket=null where ticket=t and due>now() returning * into r;
 if not found then return null; end if;
 if not exists(select from ridefix.push_devices where endpoint=r.endpoint and ridefix.staff(staff))
 or (r.job is not null and not exists(select from ridefix.jobs where id=r.job and state='Requested')) then
 delete from ridefix.push_queue where id=r.id; return null; end if;
 return jsonb_build_object('id',r.id,'endpoint',r.endpoint);
end $$;
create function public.rf_finish(q uuid,code integer) returns void language plpgsql security definer set search_path='' as $$
begin
 if code in (404,410) then delete from ridefix.push_devices where endpoint=(select endpoint from ridefix.push_queue where id=q);
 elsif code between 200 and 299 then delete from ridefix.push_queue where id=q; end if;
end $$;
revoke all on function public.rf_keys(jsonb),public.rf_claim(uuid),public.rf_finish(uuid,integer) from public,anon,authenticated;
grant execute on function public.rf_keys(jsonb),public.rf_claim(uuid),public.rf_finish(uuid,integer) to service_role;
commit;
