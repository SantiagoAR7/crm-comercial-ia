begin;
create or replace function public.mark_ticket_paid(p_id uuid,p_version integer,p_actor text)
returns public.ticket_submissions language plpgsql security definer set search_path='' as $$
declare r public.ticket_submissions; prior_state jsonb;
begin
  if length(trim(coalesce(p_actor,'')))=0 then raise exception 'Actor required'; end if;
  select * into r from public.ticket_submissions where id=p_id for update;
  if not found or r.status<>'APROBADA' or r.paid_at is not null or r.version<>p_version then raise exception 'El ticket debe estar aprobado, sin pagar y sin cambios pendientes'; end if;
  update public.ticket_submissions set paid_at=now(),paid_by=p_actor,version=version+1 where id=p_id returning * into r;
  insert into public.ticket_audit(submission_id,actor,previous_status,new_status,reason,reviewed_data)
    values(p_id,p_actor,'APROBADA','PAGADO','Marcado pagado manualmente',r.reviewed_data);
  insert into public.ticket_outbox(submission_id,destination,version,result)
    values(p_id,'TELEGRAM',r.version,jsonb_build_object('event','PAID','ticket_id',r.id));
  select result into prior_state from public.ticket_outbox where submission_id=p_id and destination='ARCHIVE_EXPORT'
    and result ? 'allocation' order by version desc limit 1;
  if prior_state is not null then prior_state=jsonb_set(prior_state-'action','{phase}','"excel_write"'::jsonb); end if;
  insert into public.ticket_outbox(submission_id,destination,version,result) values(p_id,'ARCHIVE_EXPORT',r.version,prior_state);
  return r;
end $$;
commit;
