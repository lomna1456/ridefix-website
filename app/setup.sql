begin;
create schema ridefix;
revoke all on schema ridefix from public, anon, authenticated;
create table ridefix.people(
 id uuid primary key references auth.users,
 name text not null check(length(trim(name)) between 2 and 100),
 phone text not null check(phone ~ '^[6-9][0-9]{9}$'),
 kind text not null check(kind in ('customer','mechanic','admin')),
 approval text not null default 'pending' check(approval in ('pending','approved','declined')),
 workshop text check(length(workshop)<=120),
 check(kind!='mechanic' or coalesce(length(trim(workshop)),0)>1)
);
create table ridefix.jobs(
 id uuid primary key default gen_random_uuid(), created timestamptz default now(),
 customer uuid not null references ridefix.people, mechanic uuid references ridefix.people,
 vehicle text not null check(vehicle in ('Bike','Scooty')),
 model text not null check(length(trim(model)) between 2 and 70),
 service text not null check(service in ('General service','Puncture repair','Battery help','Brake repair','Oil change','Other repair')),
 address text not null check(length(trim(address)) between 8 and 250),
 visit timestamptz not null, notes text check(length(notes)<=350),
 state text not null default 'Requested',
 quote integer check(quote between 1 and 100000), detail text check(length(detail)<=400),
 finished timestamptz, commission numeric(10,2), rate numeric default 0.15 check(rate between 0 and 1)
);
create index on ridefix.jobs(customer);
create index on ridefix.jobs(mechanic);
alter table ridefix.people enable row level security;
alter table ridefix.jobs enable row level security;
revoke all on all tables in schema ridefix from public,anon,authenticated;

create function ridefix.advance(s text, actor text, action text) returns text language sql immutable set search_path='' as $$
select case
when actor='mechanic' and s='Requested' and action='accept' then 'Accepted'
when actor='mechanic' and s='Accepted' and action='estimate' then 'Estimate ready'
when actor='customer' and s='Estimate ready' and action='approve' then 'Approved'
when actor='mechanic' and s='Approved' and action='start' then 'In repair'
when actor='mechanic' and s='In repair' and action='finish' then 'Completed'
when actor in ('admin','customer') and s in ('Requested','Accepted','Estimate ready') and action='cancel' then 'Cancelled'
end
$$;
create function public.ridefix_api(op text, p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 u uuid := auth.uid();
 a ridefix.people;
 j ridefix.jobs;
 target uuid := (p->>'id')::uuid;
 nxt text;
 available boolean;
begin
 if u is null then raise exception 'Sign in first'; end if;
 if op='read' then
   insert into ridefix.people(id,name,phone,kind,workshop)
   select u, pr.full_name, right(pr.phone,10),
     case when w is not null then 'mechanic' else 'customer' end,w
   from public.profiles pr join auth.users au on au.id=pr.id
   cross join lateral (select case when length(trim(au.raw_user_meta_data->>'workshop')) between 2 and 120 then trim(au.raw_user_meta_data->>'workshop') end as w) x
   where pr.id=u and not exists(select 1 from ridefix.people where id=u)
   on conflict(id) do nothing;
 end if;
 select * into a from ridefix.people where id=u;
 if a.id is null then raise exception 'Complete your profile'; end if;
 if exists(select 1 from public.user_roles where user_id=u and role='admin') then a.kind:='admin'; end if;
 available := a.kind='mechanic' and a.approval='approved';
 if op='read' then null;
 elsif op in ('allow','decline') and a.kind='admin' then
 update ridefix.people set approval=case when op='allow' then 'approved' else 'declined' end
 where id=target and kind='mechanic' and approval='pending';
 if not found then raise exception 'Application already reviewed'; end if;
 if op='allow' then
   insert into public.user_roles(user_id,role) values(target,'mechanic') on conflict do nothing;
 end if;
 elsif op='book' and a.kind='customer' then
 if p->>'area' is distinct from 'Amar Colony' then raise exception 'Service is limited to Amar Colony'; end if;
 if length(trim(p->>'address')) < 8 then raise exception 'Include your house number and landmark'; end if;
 if (p->>'visit')::timestamptz<=now() then raise exception 'Choose a future visit'; end if;
 insert into ridefix.jobs(customer,vehicle,model,service,address,visit,notes)
 values(u,p->>'vehicle',p->>'model',p->>'service',(p->>'address') || ', Amar Colony',(p->>'visit')::timestamptz,p->>'notes');
 else
 select * into j from ridefix.jobs where id=target for update;
 nxt:=ridefix.advance(j.state,a.kind,op);
 if nxt is null or not coalesce((a.kind='customer' and j.customer=u) or a.kind='admin' or
 (available and (j.mechanic=u or (op='accept' and j.mechanic is null))),false)
 then raise exception 'Action unavailable. Refresh your dashboard.'; end if;
 if op='accept' then
 if j.visit<=now() then raise exception 'Visit time has passed'; end if;
 j.mechanic:=u;
 elsif op='estimate' then
 j.quote:=(p->>'quote')::integer; j.detail:=trim(p->>'detail');
 if j.quote is null or coalesce(length(j.detail),0)<3 then raise exception 'Include the estimate and work details'; end if;
 elsif op='finish' then
 j.commission:=round(j.quote*j.rate,2); j.finished:=now();
 end if;
 update ridefix.jobs set state=nxt, mechanic=j.mechanic,quote=j.quote,detail=j.detail,
 commission=j.commission,finished=j.finished where id=target;
 end if;
 return jsonb_build_object('me',a,
 'people',(select jsonb_agg(t order by t.name) from ridefix.people t where a.kind='admin' and t.kind='mechanic'),
 'jobs',(select jsonb_agg(
 case when available and b.mechanic is null then jsonb_build_object('id',b.id,'vehicle',b.vehicle,'service',b.service,'visit',b.visit,'state',b.state)
 else (to_jsonb(b)-'customer'-'mechanic'-
 (case when available and b.state in ('Cancelled','Completed') then array['address','notes'] else array[]::text[] end)) ||
 jsonb_build_object('client',c.name,'worker',m.name,'contact',case when b.state in ('Cancelled','Completed') then null when available then c.phone else m.phone end)
 end order by b.created desc)
 from ridefix.jobs b join ridefix.people c on c.id=b.customer left join ridefix.people m on m.id=b.mechanic
 where a.kind='admin' or b.customer=u or (available and (b.mechanic=u or (b.state='Requested' and b.visit>now())))));
end $$;
revoke all on function public.ridefix_api(text,jsonb) from public,anon;
grant execute on function public.ridefix_api(text,jsonb) to authenticated;
create function public.ridefix_ready() returns boolean language sql stable set search_path='' as $$ select true $$;
grant execute on function public.ridefix_ready() to anon,authenticated;
commit;
