begin;

alter table public.ticket_submissions
  add column liquidated_at timestamptz,
  add column liquidated_by text;

alter table public.ticket_submissions
  add constraint ticket_liquidated_requires_approval
  check(liquidated_at is null or (status = 'APROBADA' and liquidated_by is not null));

create function public.mark_ticket_liquidated(p_id uuid,p_version integer,p_actor text)
returns public.ticket_submissions language plpgsql security definer set search_path='' as $$
declare r public.ticket_submissions; prior_state jsonb; prior_status text;
begin
  if length(trim(coalesce(p_actor,'')))=0 then raise exception 'Actor required'; end if;
  select * into r from public.ticket_submissions where id=p_id for update;
  if not found or r.status<>'APROBADA' or r.liquidated_at is not null or r.version<>p_version then
    raise exception 'El ticket debe estar aprobado, sin liquidar y sin cambios pendientes';
  end if;
  prior_status = case when r.paid_at is not null then 'PAGADO' else 'APROBADA' end;
  update public.ticket_submissions set liquidated_at=now(),liquidated_by=p_actor,version=version+1 where id=p_id returning * into r;
  insert into public.ticket_audit(submission_id,actor,previous_status,new_status,reason,reviewed_data)
    values(p_id,p_actor,prior_status,'LIQUIDADO','Marcado liquidado manualmente',r.reviewed_data);
  select result into prior_state from public.ticket_outbox where submission_id=p_id and destination='ARCHIVE_EXPORT'
    and result ? 'allocation' order by version desc limit 1;
  if prior_state is not null then prior_state=jsonb_set(prior_state-'action','{phase}','"excel_write"'::jsonb); end if;
  insert into public.ticket_outbox(submission_id,destination,version,result) values(p_id,'ARCHIVE_EXPORT',r.version,prior_state);
  return r;
end $$;

revoke all on function public.mark_ticket_liquidated(uuid,integer,text) from public,anon,authenticated;
grant execute on function public.mark_ticket_liquidated(uuid,integer,text) to service_role;

commit;
