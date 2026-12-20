-- Keep older bookings readable and editable even when a service is retired.
create function ridefix.check_new_service() returns trigger
language plpgsql set search_path='' as $$
begin
 if new.service not in ('General service','Puncture repair','Oil change','Other repair') then
   raise exception 'This service is unavailable. Please refresh the service list.';
 end if;
 return new;
end $$;
create trigger ridefix_catalogue before insert or update of service on ridefix.jobs
for each row execute function ridefix.check_new_service();
