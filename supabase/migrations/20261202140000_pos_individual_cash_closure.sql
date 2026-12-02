begin;

create table public.pos_cash_closures (
  id uuid primary key default gen_random_uuid(),
  closure_key uuid not null,
  closure_date date not null,
  cashier_id uuid not null references public.profiles(id) on delete restrict,
  ves_expected numeric(14,2) not null default 0,
  usd_expected numeric(14,2) not null default 0,
  ves_declared numeric(14,2) not null,
  usd_declared numeric(14,2) not null,
  ves_difference numeric(14,2) not null,
  usd_difference numeric(14,2) not null,
  status text not null check (status in ('exacto', 'diferencia')),
  comment text not null default '',
  created_at timestamptz not null default now(),
  unique (cashier_id, closure_date),
  unique (cashier_id, closure_key)
);

create table public.pos_cash_closure_movements (
  id uuid primary key default gen_random_uuid(),
  closure_id uuid not null references public.pos_cash_closures(id) on delete restrict,
  movement_type text not null check (movement_type in ('ingreso', 'vuelto')),
  receipt_id uuid not null references public.pos_receipts(id) on delete restrict,
  order_id uuid not null references public.seller_orders(id) on delete restrict,
  paid_on date not null,
  currency text not null check (currency in ('bolivares', 'divisas')),
  method text not null,
  amount numeric(14,2) not null,
  reference text,
  comment text,
  cashier_name text,
  cashier_username text,
  advisor_name text,
  advisor_username text,
  registered_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.pos_cash_closures enable row level security;
alter table public.pos_cash_closure_movements enable row level security;
revoke all on public.pos_cash_closures, public.pos_cash_closure_movements from public, anon, authenticated;

create function public.pos_preview_cash_closure(p_date date)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_actor uuid;
  v_today date;
  v_result jsonb;
begin
  v_actor := public.pos_require_staff();
  v_today := (clock_timestamp() at time zone 'America/Caracas')::date;
  if p_date is null or p_date < date '1900-01-01' or p_date > v_today then
    raise exception 'Fecha de cierre invalida' using errcode = '22023';
  end if;

  select jsonb_build_object(
    'closure_date', p_date,
    'bolivares', coalesce((select jsonb_build_object(
      'income', sum(case when movement_type = 'ingreso' then amount else 0 end),
      'outgoing', sum(case when movement_type = 'vuelto' then amount else 0 end),
      'net', sum(case when movement_type = 'ingreso' then amount else -amount end)
    ) from (
      select 'ingreso'::text as movement_type, tender.received_amount as amount
      from public.pos_receipts receipt
      join public.pos_payment_tender tender on tender.receipt_id = receipt.id
      where receipt.cashier_id = v_actor and receipt.paid_on = p_date and receipt.currency = 'bolivares'
      union all
      select 'vuelto'::text, tender.change_amount
      from public.pos_receipts receipt
      join public.pos_payment_tender tender on tender.receipt_id = receipt.id
      where receipt.cashier_id = v_actor and receipt.paid_on = p_date
        and receipt.currency = 'bolivares' and receipt.method = 'efectivo' and tender.change_amount > 0
    ) ves),'{}'::jsonb),
    'divisas', coalesce((select jsonb_build_object(
      'income', sum(case when movement_type = 'ingreso' then amount else 0 end),
      'outgoing', sum(case when movement_type = 'vuelto' then amount else 0 end),
      'net', sum(case when movement_type = 'ingreso' then amount else -amount end)
    ) from (
      select 'ingreso'::text as movement_type, tender.received_amount as amount
      from public.pos_receipts receipt
      join public.pos_payment_tender tender on tender.receipt_id = receipt.id
      where receipt.cashier_id = v_actor and receipt.paid_on = p_date and receipt.currency = 'divisas'
      union all
      select 'vuelto'::text, tender.change_amount
      from public.pos_receipts receipt
      join public.pos_payment_tender tender on tender.receipt_id = receipt.id
      where receipt.cashier_id = v_actor and receipt.paid_on = p_date
        and receipt.currency = 'divisas' and receipt.method = 'efectivo' and tender.change_amount > 0
    ) usd),'{}'::jsonb),
    'receipt_count', (select count(*) from public.pos_receipts where cashier_id = v_actor and paid_on = p_date),
    'missing_tender_count', (
      select count(*) from public.pos_receipts receipt
      left join public.pos_payment_tender tender on tender.receipt_id = receipt.id
      where receipt.cashier_id = v_actor and receipt.paid_on = p_date and tender.receipt_id is null
    ),
    'existing_closure_id', (
      select closure.id from public.pos_cash_closures closure
      where closure.cashier_id = v_actor and closure.closure_date = p_date
    )
  ) into v_result;
  return v_result;
end;
$$;

create function public.pos_create_cash_closure(
  p_date date,
  p_key uuid,
  p_ves_declared numeric,
  p_usd_declared numeric,
  p_comment text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid;
  v_today date;
  v_existing public.pos_cash_closures%rowtype;
  v_closure public.pos_cash_closures%rowtype;
  v_ves_income numeric := 0;
  v_ves_outgoing numeric := 0;
  v_usd_income numeric := 0;
  v_usd_outgoing numeric := 0;
begin
  v_actor := public.pos_require_staff();
  v_today := (clock_timestamp() at time zone 'America/Caracas')::date;
  if p_date is null or p_key is null or p_date < date '1900-01-01' or p_date > v_today
    or p_ves_declared is null or p_usd_declared is null
    or p_ves_declared < 0 or p_usd_declared < 0
    or p_ves_declared > 999999999999.99 or p_usd_declared > 999999999999.99
    or p_ves_declared <> round(p_ves_declared,2) or p_usd_declared <> round(p_usd_declared,2)
    or p_ves_declared::text in ('NaN','Infinity','-Infinity')
    or p_usd_declared::text in ('NaN','Infinity','-Infinity')
    or p_comment is null or length(p_comment) > 1000 then
    raise exception 'Datos del cierre invalidos' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('pos-cierre:' || v_actor::text || ':' || p_date::text,0));

  select * into v_existing
  from public.pos_cash_closures closure
  where closure.cashier_id = v_actor and closure.closure_date = p_date;
  if found then
    if v_existing.closure_key = p_key then
      return public.pos_get_cash_closure(v_existing.id);
    end if;
    raise exception 'Este usuario ya proceso el cierre de esta fecha' using errcode = '23505';
  end if;

  if exists (
    select 1
    from public.pos_receipts receipt
    left join public.pos_payment_tender tender on tender.receipt_id = receipt.id
    where receipt.cashier_id = v_actor and receipt.paid_on = p_date and tender.receipt_id is null
  ) then
    raise exception 'Hay cobros sin monto recibido registrado; no se puede procesar el cierre' using errcode = '22023';
  end if;

  select
    coalesce(sum(case when currency = 'bolivares' and movement_type = 'ingreso' then amount else 0 end),0),
    coalesce(sum(case when currency = 'bolivares' and movement_type = 'vuelto' then amount else 0 end),0),
    coalesce(sum(case when currency = 'divisas' and movement_type = 'ingreso' then amount else 0 end),0),
    coalesce(sum(case when currency = 'divisas' and movement_type = 'vuelto' then amount else 0 end),0)
  into v_ves_income, v_ves_outgoing, v_usd_income, v_usd_outgoing
  from (
    select 'ingreso'::text as movement_type, receipt.currency, tender.received_amount as amount
    from public.pos_receipts receipt
    join public.pos_payment_tender tender on tender.receipt_id = receipt.id
    where receipt.cashier_id = v_actor and receipt.paid_on = p_date
    union all
    select 'vuelto'::text, receipt.currency, tender.change_amount
    from public.pos_receipts receipt
    join public.pos_payment_tender tender on tender.receipt_id = receipt.id
    where receipt.cashier_id = v_actor and receipt.paid_on = p_date
      and receipt.method = 'efectivo' and tender.change_amount > 0
  ) movements;

  insert into public.pos_cash_closures(
    closure_key, closure_date, cashier_id,
    ves_expected, usd_expected,
    ves_declared, usd_declared,
    ves_difference, usd_difference,
    status, comment
  ) values (
    p_key, p_date, v_actor,
    round(v_ves_income - v_ves_outgoing,2),
    round(v_usd_income - v_usd_outgoing,2),
    round(p_ves_declared,2),
    round(p_usd_declared,2),
    round(p_ves_declared - (v_ves_income - v_ves_outgoing),2),
    round(p_usd_declared - (v_usd_income - v_usd_outgoing),2),
    case
      when p_ves_declared = round(v_ves_income - v_ves_outgoing,2)
        and p_usd_declared = round(v_usd_income - v_usd_outgoing,2) then 'exacto'
      else 'diferencia'
    end,
    btrim(p_comment)
  ) returning * into v_closure;

  insert into public.pos_cash_closure_movements(
    closure_id, movement_type, receipt_id, order_id, paid_on, currency, method,
    amount, reference, comment, cashier_name, cashier_username,
    advisor_name, advisor_username, registered_at
  )
  select
    v_closure.id, movement.movement_type, movement.receipt_id, movement.order_id,
    movement.paid_on, movement.currency, movement.method, movement.amount,
    movement.reference, movement.comment,
    movement.cashier_name, movement.cashier_username,
    movement.advisor_name, movement.advisor_username, movement.registered_at
  from (
    select 'ingreso'::text as movement_type, receipt.id as receipt_id, receipt.order_id,
      receipt.paid_on, receipt.currency, receipt.method, tender.received_amount as amount,
      receipt.reference, receipt.comment, receipt.created_at as registered_at,
      coalesce(nullif(receipt.snapshot->>'cashier_name',''), cashier.full_name) as cashier_name,
      cashier.username as cashier_username,
      advisor.full_name as advisor_name, advisor.username as advisor_username
    from public.pos_receipts receipt
    join public.profiles cashier on cashier.id = receipt.cashier_id
    join public.seller_orders seller_order on seller_order.id = receipt.order_id
    left join public.profiles advisor on advisor.id = seller_order.seller_id
    join public.pos_payment_tender tender on tender.receipt_id = receipt.id
    where receipt.cashier_id = v_actor and receipt.paid_on = p_date
    union all
    select 'vuelto'::text, receipt.id, receipt.order_id, receipt.paid_on, receipt.currency,
      receipt.method, tender.change_amount, receipt.reference, receipt.comment,
      receipt.created_at,
      coalesce(nullif(receipt.snapshot->>'cashier_name',''), cashier.full_name),
      cashier.username, advisor.full_name, advisor.username
    from public.pos_receipts receipt
    join public.profiles cashier on cashier.id = receipt.cashier_id
    join public.seller_orders seller_order on seller_order.id = receipt.order_id
    left join public.profiles advisor on advisor.id = seller_order.seller_id
    join public.pos_payment_tender tender on tender.receipt_id = receipt.id
    where receipt.cashier_id = v_actor and receipt.paid_on = p_date
      and receipt.method = 'efectivo' and tender.change_amount > 0
  ) movement
  order by movement.registered_at, movement.receipt_id,
    case when movement.movement_type = 'ingreso' then 0 else 1 end;

  return public.pos_get_cash_closure(v_closure.id);
end;
$$;

create function public.pos_list_cash_closures(p_from date, p_to date, p_offset integer)
returns table (
  id uuid, closure_date date, status text,
  ves_expected numeric, usd_expected numeric,
  ves_declared numeric, usd_declared numeric,
  ves_difference numeric, usd_difference numeric,
  comment text, created_at timestamptz,
  cashier_name text, cashier_username text
)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_actor uuid;
  v_role text;
begin
  v_actor := public.pos_require_staff();
  select p.role into v_role from public.profiles p where p.id = v_actor;
  if p_offset is null or p_offset not between 0 and 1000000
    or (p_from is not null and p_to is not null and p_from > p_to) then
    raise exception 'Filtro de cierres invalido' using errcode = '22023';
  end if;

  return query
  select closure.id, closure.closure_date, closure.status,
    closure.ves_expected, closure.usd_expected,
    closure.ves_declared, closure.usd_declared,
    closure.ves_difference, closure.usd_difference,
    closure.comment, closure.created_at,
    cashier.full_name, cashier.username
  from public.pos_cash_closures closure
  join public.profiles cashier on cashier.id = closure.cashier_id
  where (v_role = 'admin' or closure.cashier_id = v_actor)
    and (p_from is null or closure.closure_date >= p_from)
    and (p_to is null or closure.closure_date <= p_to)
  order by closure.closure_date desc, closure.created_at desc, closure.id desc
  limit 25 offset p_offset;
end;
$$;

create function public.pos_get_cash_closure(p_closure uuid)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_actor uuid;
  v_role text;
  v_closure public.pos_cash_closures%rowtype;
begin
  v_actor := public.pos_require_staff();
  select p.role into v_role from public.profiles p where p.id = v_actor;
  select * into v_closure from public.pos_cash_closures where id = p_closure;
  if v_closure.id is null then raise exception 'Cierre no encontrado' using errcode = 'P0002'; end if;
  if v_role <> 'admin' and v_closure.cashier_id <> v_actor then
    raise exception 'No puedes consultar el cierre de otro cajero' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'id', v_closure.id,
    'closure_key', v_closure.closure_key,
    'closure_date', v_closure.closure_date,
    'status', v_closure.status,
    'ves_expected', v_closure.ves_expected,
    'usd_expected', v_closure.usd_expected,
    'ves_declared', v_closure.ves_declared,
    'usd_declared', v_closure.usd_declared,
    'ves_difference', v_closure.ves_difference,
    'usd_difference', v_closure.usd_difference,
    'comment', v_closure.comment,
    'created_at', v_closure.created_at,
    'cashier_name', (select full_name from public.profiles where id = v_closure.cashier_id),
    'cashier_username', (select username from public.profiles where id = v_closure.cashier_id),
    'movements', coalesce((
      select jsonb_agg(jsonb_build_object(
        'movement_type', movement.movement_type,
        'receipt_id', movement.receipt_id,
        'order_id', movement.order_id,
        'paid_on', movement.paid_on,
        'currency', movement.currency,
        'method', movement.method,
        'amount', movement.amount,
        'reference', movement.reference,
        'comment', movement.comment,
        'cashier_name', movement.cashier_name,
        'cashier_username', movement.cashier_username,
        'advisor_name', movement.advisor_name,
        'advisor_username', movement.advisor_username,
        'registered_at', movement.registered_at
      ) order by movement.registered_at, movement.receipt_id,
        case when movement.movement_type = 'ingreso' then 0 else 1 end)
      from public.pos_cash_closure_movements movement
      where movement.closure_id = v_closure.id
    ), '[]'::jsonb)
  );
end;
$$;

create function public.pos_list_closure_cashiers()
returns table (cashier_id uuid, cashier_name text, cashier_username text)
language plpgsql stable security definer set search_path = '' as $$
declare v_actor uuid; v_role text;
begin
  v_actor := public.pos_require_staff();
  select p.role into v_role from public.profiles p where p.id = v_actor;
  if v_role <> 'admin' then
    return query
      select v_actor, p.full_name, p.username
      from public.profiles p where p.id = v_actor;
  else
    return query
      select p.id, p.full_name, p.username
      from public.profiles p
      where p.role = 'cajero' and p.is_active is true
      order by p.full_name, p.username, p.id;
  end if;
end;
$$;

create or replace function public.pos_preview_cash_closure(p_date date, p_cashier uuid)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_actor uuid;
  v_role text;
  v_cashier uuid;
  v_today date;
begin
  v_actor := public.pos_require_staff();
  select p.role into v_role from public.profiles p where p.id = v_actor;
  v_cashier := case when v_role = 'admin' then p_cashier else v_actor end;
  v_today := (clock_timestamp() at time zone 'America/Caracas')::date;
  if p_date is null or p_date < date '1900-01-01' or p_date > v_today then
    raise exception 'Fecha de cierre invalida' using errcode = '22023';
  end if;
  if v_role = 'admin' and (v_cashier is null or not exists (
    select 1 from public.profiles p where p.id = v_cashier and p.role = 'cajero' and p.is_active is true
  )) then
    raise exception 'Selecciona una caja valida' using errcode = '22023';
  end if;

  return jsonb_build_object(
    'closure_date', p_date,
    'bolivares', (
      select jsonb_build_object(
        'income', coalesce(sum(case when movement_type = 'ingreso' then amount else 0 end),0),
        'outgoing', coalesce(sum(case when movement_type = 'vuelto' then amount else 0 end),0),
        'net', coalesce(sum(case when movement_type = 'ingreso' then amount else -amount end),0)
      )
      from (
        select 'ingreso'::text as movement_type, tender.received_amount as amount
        from public.pos_receipts receipt
        join public.pos_payment_tender tender on tender.receipt_id = receipt.id
        where receipt.cashier_id = v_cashier and receipt.paid_on = p_date and receipt.currency = 'bolivares'
        union all
        select 'vuelto'::text, tender.change_amount
        from public.pos_receipts receipt
        join public.pos_payment_tender tender on tender.receipt_id = receipt.id
        where receipt.cashier_id = v_cashier and receipt.paid_on = p_date
          and receipt.currency = 'bolivares' and receipt.method = 'efectivo' and tender.change_amount > 0
      ) ves
    ),
    'divisas', (
      select jsonb_build_object(
        'income', coalesce(sum(case when movement_type = 'ingreso' then amount else 0 end),0),
        'outgoing', coalesce(sum(case when movement_type = 'vuelto' then amount else 0 end),0),
        'net', coalesce(sum(case when movement_type = 'ingreso' then amount else -amount end),0)
      )
      from (
        select 'ingreso'::text as movement_type, tender.received_amount as amount
        from public.pos_receipts receipt
        join public.pos_payment_tender tender on tender.receipt_id = receipt.id
        where receipt.cashier_id = v_cashier and receipt.paid_on = p_date and receipt.currency = 'divisas'
        union all
        select 'vuelto'::text, tender.change_amount
        from public.pos_receipts receipt
        join public.pos_payment_tender tender on tender.receipt_id = receipt.id
        where receipt.cashier_id = v_cashier and receipt.paid_on = p_date
          and receipt.currency = 'divisas' and receipt.method = 'efectivo' and tender.change_amount > 0
      ) usd
    ),
    'receipt_count', (select count(*) from public.pos_receipts receipt where receipt.cashier_id = v_cashier and receipt.paid_on = p_date),
    'missing_tender_count', (
      select count(*) from public.pos_receipts receipt
      left join public.pos_payment_tender tender on tender.receipt_id = receipt.id
      where receipt.cashier_id = v_cashier and receipt.paid_on = p_date and tender.receipt_id is null
    ),
    'existing_closure_id', (
      select closure.id from public.pos_cash_closures closure
      where closure.cashier_id = v_cashier and closure.closure_date = p_date
    ),
    'cashier_id', v_cashier
  );
end;
$$;

create or replace function public.pos_create_cash_closure(
  p_date date, p_key uuid, p_ves_declared numeric, p_usd_declared numeric, p_comment text, p_cashier uuid
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid; v_role text; v_cashier uuid; v_today date;
  v_existing public.pos_cash_closures%rowtype; v_closure public.pos_cash_closures%rowtype;
  v_ves_income numeric := 0; v_ves_outgoing numeric := 0;
  v_usd_income numeric := 0; v_usd_outgoing numeric := 0;
  v_ves_expected numeric; v_usd_expected numeric;
begin
  v_actor := public.pos_require_staff();
  select p.role into v_role from public.profiles p where p.id = v_actor;
  v_cashier := case when v_role = 'admin' then p_cashier else v_actor end;
  v_today := (clock_timestamp() at time zone 'America/Caracas')::date;
  if p_date is null or p_key is null or p_date < date '1900-01-01' or p_date > v_today
    or p_ves_declared is null or p_usd_declared is null
    or p_ves_declared < 0 or p_usd_declared < 0
    or p_ves_declared > 999999999999.99 or p_usd_declared > 999999999999.99
    or p_ves_declared <> round(p_ves_declared,2) or p_usd_declared <> round(p_usd_declared,2)
    or p_comment is null or length(p_comment) > 1000 then
    raise exception 'Datos del cierre invalidos' using errcode = '22023';
  end if;
  if v_role = 'admin' and (v_cashier is null or not exists (
    select 1 from public.profiles p where p.id = v_cashier and p.role = 'cajero' and p.is_active is true
  )) then
    raise exception 'Selecciona una caja valida' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('pos-cierre:' || v_cashier::text || ':' || p_date::text,0));
  select * into v_existing from public.pos_cash_closures closure
  where closure.cashier_id = v_cashier and closure.closure_date = p_date;
  if found then
    if v_existing.closure_key = p_key then return public.pos_get_cash_closure(v_existing.id); end if;
    raise exception 'Esta caja ya proceso el cierre de esta fecha' using errcode = '23505';
  end if;
  if exists (
    select 1 from public.pos_receipts receipt
    left join public.pos_payment_tender tender on tender.receipt_id = receipt.id
    where receipt.cashier_id = v_cashier and receipt.paid_on = p_date and tender.receipt_id is null
  ) then
    raise exception 'Hay cobros sin monto recibido registrado; no se puede procesar el cierre' using errcode = '22023';
  end if;

  select
    coalesce(sum(case when currency = 'bolivares' and movement_type = 'ingreso' then amount else 0 end),0),
    coalesce(sum(case when currency = 'bolivares' and movement_type = 'vuelto' then amount else 0 end),0),
    coalesce(sum(case when currency = 'divisas' and movement_type = 'ingreso' then amount else 0 end),0),
    coalesce(sum(case when currency = 'divisas' and movement_type = 'vuelto' then amount else 0 end),0)
  into v_ves_income, v_ves_outgoing, v_usd_income, v_usd_outgoing
  from (
    select 'ingreso'::text as movement_type, receipt.currency, tender.received_amount as amount
    from public.pos_receipts receipt join public.pos_payment_tender tender on tender.receipt_id = receipt.id
    where receipt.cashier_id = v_cashier and receipt.paid_on = p_date
    union all
    select 'vuelto'::text, receipt.currency, tender.change_amount
    from public.pos_receipts receipt join public.pos_payment_tender tender on tender.receipt_id = receipt.id
    where receipt.cashier_id = v_cashier and receipt.paid_on = p_date
      and receipt.method = 'efectivo' and tender.change_amount > 0
  ) movements;
  v_ves_expected := round(v_ves_income - v_ves_outgoing,2);
  v_usd_expected := round(v_usd_income - v_usd_outgoing,2);
  if (round(p_ves_declared,2) <> v_ves_expected or round(p_usd_declared,2) <> v_usd_expected)
    and btrim(p_comment) = '' then
    raise exception 'Agrega un comentario obligatorio por la diferencia del cierre' using errcode = '22023';
  end if;

  insert into public.pos_cash_closures(
    closure_key,closure_date,cashier_id,ves_expected,usd_expected,
    ves_declared,usd_declared,ves_difference,usd_difference,status,comment
  ) values (
    p_key,p_date,v_cashier,v_ves_expected,v_usd_expected,
    round(p_ves_declared,2),round(p_usd_declared,2),
    round(p_ves_declared-v_ves_expected,2),round(p_usd_declared-v_usd_expected,2),
    case when round(p_ves_declared,2)=v_ves_expected and round(p_usd_declared,2)=v_usd_expected
      then 'exacto' else 'diferencia' end,btrim(p_comment)
  ) returning * into v_closure;

  insert into public.pos_cash_closure_movements(
    closure_id,movement_type,receipt_id,order_id,paid_on,currency,method,amount,
    reference,comment,cashier_name,cashier_username,advisor_name,advisor_username,registered_at
  )
  select v_closure.id,movement.movement_type,movement.receipt_id,movement.order_id,
    movement.paid_on,movement.currency,movement.method,movement.amount,movement.reference,
    movement.comment,movement.cashier_name,movement.cashier_username,movement.advisor_name,
    movement.advisor_username,movement.registered_at
  from (
    select 'ingreso'::text movement_type,receipt.id receipt_id,receipt.order_id,receipt.paid_on,
      receipt.currency,receipt.method,tender.received_amount amount,receipt.reference,
      receipt.comment,receipt.created_at registered_at,
      coalesce(nullif(receipt.snapshot->>'cashier_name',''),cashier.full_name) cashier_name,
      cashier.username cashier_username,advisor.full_name advisor_name,advisor.username advisor_username
    from public.pos_receipts receipt
    join public.profiles cashier on cashier.id=receipt.cashier_id
    join public.seller_orders seller_order on seller_order.id=receipt.order_id
    left join public.profiles advisor on advisor.id=seller_order.seller_id
    join public.pos_payment_tender tender on tender.receipt_id=receipt.id
    where receipt.cashier_id=v_cashier and receipt.paid_on=p_date
    union all
    select 'vuelto',receipt.id,receipt.order_id,receipt.paid_on,receipt.currency,receipt.method,
      tender.change_amount,receipt.reference,receipt.comment,receipt.created_at,
      coalesce(nullif(receipt.snapshot->>'cashier_name',''),cashier.full_name),cashier.username,
      advisor.full_name,advisor.username
    from public.pos_receipts receipt
    join public.profiles cashier on cashier.id=receipt.cashier_id
    join public.seller_orders seller_order on seller_order.id=receipt.order_id
    left join public.profiles advisor on advisor.id=seller_order.seller_id
    join public.pos_payment_tender tender on tender.receipt_id=receipt.id
    where receipt.cashier_id=v_cashier and receipt.paid_on=p_date
      and receipt.method='efectivo' and tender.change_amount>0
  ) movement
  order by movement.registered_at,movement.receipt_id,
    case when movement.movement_type='ingreso' then 0 else 1 end;

  return public.pos_get_cash_closure(v_closure.id);
end;
$$;

create or replace function public.pos_preview_cash_closure(p_date date)
returns jsonb
language sql stable security definer set search_path = '' as $$
  select public.pos_preview_cash_closure(p_date,null::uuid);
$$;

create or replace function public.pos_create_cash_closure(
  p_date date, p_key uuid, p_ves_declared numeric, p_usd_declared numeric, p_comment text
) returns jsonb
language sql security definer set search_path = '' as $$
  select public.pos_create_cash_closure(p_date,p_key,p_ves_declared,p_usd_declared,p_comment,null::uuid);
$$;

revoke all on function public.pos_preview_cash_closure(date),
  public.pos_preview_cash_closure(date,uuid),
  public.pos_list_closure_cashiers(),
  public.pos_create_cash_closure(date,uuid,numeric,numeric,text),
  public.pos_create_cash_closure(date,uuid,numeric,numeric,text,uuid),
  public.pos_list_cash_closures(date,date,integer),
  public.pos_get_cash_closure(uuid) from public, anon, authenticated;
grant execute on function public.pos_preview_cash_closure(date),
  public.pos_preview_cash_closure(date,uuid),
  public.pos_list_closure_cashiers(),
  public.pos_create_cash_closure(date,uuid,numeric,numeric,text),
  public.pos_create_cash_closure(date,uuid,numeric,numeric,text,uuid),
  public.pos_list_cash_closures(date,date,integer),
  public.pos_get_cash_closure(uuid) to authenticated;

commit;
