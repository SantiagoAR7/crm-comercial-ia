begin;

create or replace function public.review_ticket(p_id uuid, p_version integer, p_status text, p_actor text, p_reason text, p_data jsonb)
returns public.ticket_submissions language plpgsql security definer set search_path = '' as $$
declare r public.ticket_submissions;
begin
  if p_status not in ('APROBADA','RECHAZADA') or length(trim(coalesce(p_actor,''))) = 0 then raise exception 'Invalid decision'; end if;
  if p_status = 'RECHAZADA' and (length(trim(coalesce(p_reason,''))) = 0 or length(p_reason) > 2000) then raise exception 'Rejection reason required'; end if;
  select * into r from public.ticket_submissions where id = p_id for update;
  if not found or r.status <> 'PENDIENTE' or r.version <> p_version then raise exception 'Ticket already reviewed or version changed'; end if;
  if p_status = 'APROBADA' then
    if coalesce(p_data->>'technician','') !~ '^TECNICO (0[1-9]|1[0-7])$'
      or coalesce(p_data->>'category','') not in ('Aparcamientos','Combustible','Revisión','Supermercados','Autopista','Comidas','Varios')
      or coalesce(p_data->>'payment_method','') not in ('Pago con tarjeta','Pago en efectivo')
      or coalesce(p_data->>'document_type','') not in ('TICKET','FACTURA')
      or coalesce(p_data->>'amount','') !~ '^\d{1,9}(\.\d{1,2})?$'
      or coalesce(p_data->>'ticket_date','') !~ '^\d{4}-\d{2}-\d{2}$'
      or length(trim(coalesce(p_data->>'establishment',''))) = 0
      or coalesce(p_data->>'currency','') !~ '^[A-Z]{3}$' then raise exception 'Invalid reviewed data'; end if;
    if (p_data->>'amount')::numeric <= 0 then raise exception 'Invalid amount'; end if;
    perform (p_data->>'ticket_date')::date;
  end if;
  update public.ticket_submissions set status = p_status, reviewed_at = now(), reviewed_by = p_actor,
    rejection_reason = case when p_status = 'RECHAZADA' then trim(p_reason) else null end,
    reviewed_data = case when p_status = 'APROBADA' then p_data else '{}'::jsonb end,
    technician = case when p_status = 'APROBADA' then p_data->>'technician' else technician end,
    version = version + 1 where id = p_id returning * into r;
  insert into public.ticket_audit(submission_id,actor,previous_status,new_status,reason,reviewed_data)
    values(p_id,p_actor,'PENDIENTE',p_status,r.rejection_reason,r.reviewed_data);
  if r.bot_alias <> 'Carga manual' then
    insert into public.ticket_outbox(submission_id,destination,version) values(p_id,'TELEGRAM',r.version);
  end if;
  if p_status = 'APROBADA' then
    insert into public.ticket_outbox(submission_id,destination,version) values(p_id,'ARCHIVE_EXPORT',r.version);
  end if;
  return r;
end $$;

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
  if r.bot_alias <> 'Carga manual' then
    insert into public.ticket_outbox(submission_id,destination,version,result)
      values(p_id,'TELEGRAM',r.version,jsonb_build_object('event','PAID','ticket_number',r.ticket_number));
  end if;
  select result into prior_state from public.ticket_outbox where submission_id=p_id and destination='ARCHIVE_EXPORT'
    and result ? 'allocation' order by version desc limit 1;
  if prior_state is not null then prior_state=jsonb_set(prior_state-'action','{phase}','"excel_write"'::jsonb); end if;
  insert into public.ticket_outbox(submission_id,destination,version,result) values(p_id,'ARCHIVE_EXPORT',r.version,prior_state);
  return r;
end $$;

revoke all on function public.review_ticket(uuid,integer,text,text,text,jsonb) from public,anon,authenticated;
revoke all on function public.mark_ticket_paid(uuid,integer,text) from public,anon,authenticated;
grant execute on function public.review_ticket(uuid,integer,text,text,text,jsonb), public.mark_ticket_paid(uuid,integer,text) to service_role;

commit;
