begin;

drop function if exists public.pos_list_money_movements_filtered(date,date,text,uuid,integer);
drop function if exists public.pos_list_money_movements_filtered(date,date,text,integer);
drop function if exists public.pos_get_money_movement_summary(date,date,text,uuid);
drop function if exists public.pos_get_money_movement_summary(date,date,text);

create function public.pos_list_transaction_cashiers()
returns table (cashier_id uuid, cashier_name text, cashier_username text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.pos_require_staff();
  return query
  select profile.id, profile.full_name, profile.username
  from public.profiles profile
  where profile.role = 'cajero' and profile.is_active is true
  order by profile.full_name, profile.username, profile.id;
end;
$$;

create function public.pos_list_money_movements_filtered(
  p_from date, p_to date, p_currency text, p_seller uuid, p_cashier uuid, p_offset integer
) returns table (
  movement_type text, receipt_id uuid, order_id uuid, paid_on date, currency text,
  method text, amount numeric, reference text, comment text, registered_at timestamptz,
  cashier_name text, cashier_username text, advisor_name text, advisor_username text
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.pos_require_staff();
  if p_offset is null or p_offset not between 0 and 1000000
    or (p_from is not null and p_to is not null and p_from > p_to)
    or (p_currency is not null and p_currency not in ('bolivares','divisas')) then
    raise exception 'Filtro de transacciones invalido' using errcode = '22023';
  end if;
  if p_seller is not null and not exists (
    select 1 from public.profiles profile where profile.id = p_seller and profile.role = 'vendedor'
  ) then raise exception 'Vendedor invalido' using errcode = '22023'; end if;
  if p_cashier is not null and not exists (
    select 1 from public.profiles profile where profile.id = p_cashier and profile.role = 'cajero'
  ) then raise exception 'Usuario de caja invalido' using errcode = '22023'; end if;

  return query
  with movements as (
    select 'ingreso'::text movement_type, receipt.id receipt_id, receipt.order_id,
      receipt.paid_on, receipt.currency, receipt.method, tender.received_amount amount,
      receipt.reference, receipt.comment, receipt.created_at registered_at,
      coalesce(nullif(receipt.snapshot->>'cashier_name',''), cashier.full_name) cashier_name,
      cashier.username cashier_username,
      coalesce(nullif(receipt.snapshot->>'advisor_name',''), advisor.full_name) advisor_name,
      coalesce(nullif(receipt.snapshot->>'advisor_username',''), advisor.username) advisor_username
    from public.pos_receipts receipt
    join public.profiles cashier on cashier.id = receipt.cashier_id
    join public.seller_orders seller_order on seller_order.id = receipt.order_id
    left join public.profiles advisor on advisor.id = seller_order.seller_id
    left join public.pos_payment_tender tender on tender.receipt_id = receipt.id
    where (p_from is null or receipt.paid_on >= p_from)
      and (p_to is null or receipt.paid_on <= p_to)
      and (p_currency is null or receipt.currency = p_currency)
      and (p_seller is null or seller_order.seller_id = p_seller)
      and (p_cashier is null or receipt.cashier_id = p_cashier)
    union all
    select 'vuelto'::text, receipt.id, receipt.order_id, receipt.paid_on, receipt.currency,
      receipt.method, tender.change_amount, receipt.reference, receipt.comment, receipt.created_at,
      coalesce(nullif(receipt.snapshot->>'cashier_name',''), cashier.full_name), cashier.username,
      coalesce(nullif(receipt.snapshot->>'advisor_name',''), advisor.full_name),
      coalesce(nullif(receipt.snapshot->>'advisor_username',''), advisor.username)
    from public.pos_receipts receipt
    join public.profiles cashier on cashier.id = receipt.cashier_id
    join public.seller_orders seller_order on seller_order.id = receipt.order_id
    left join public.profiles advisor on advisor.id = seller_order.seller_id
    join public.pos_payment_tender tender on tender.receipt_id = receipt.id
    where receipt.method = 'efectivo' and tender.change_amount > 0
      and (p_from is null or receipt.paid_on >= p_from)
      and (p_to is null or receipt.paid_on <= p_to)
      and (p_currency is null or receipt.currency = p_currency)
      and (p_seller is null or seller_order.seller_id = p_seller)
      and (p_cashier is null or receipt.cashier_id = p_cashier)
  )
  select movement.movement_type, movement.receipt_id, movement.order_id, movement.paid_on,
    movement.currency, movement.method, movement.amount, movement.reference, movement.comment,
    movement.registered_at, movement.cashier_name, movement.cashier_username,
    movement.advisor_name, movement.advisor_username
  from movements movement
  order by movement.paid_on desc, movement.registered_at desc, movement.receipt_id desc,
    case when movement.movement_type = 'ingreso' then 0 else 1 end
  limit 25 offset p_offset;
end;
$$;

create function public.pos_list_money_movements_filtered(
  p_from date, p_to date, p_currency text, p_seller uuid, p_offset integer
) returns table (
  movement_type text, receipt_id uuid, order_id uuid, paid_on date, currency text,
  method text, amount numeric, reference text, comment text, registered_at timestamptz,
  cashier_name text, cashier_username text, advisor_name text, advisor_username text
)
language sql stable security definer set search_path = '' as $$
  select * from public.pos_list_money_movements_filtered(p_from,p_to,p_currency,p_seller,null,p_offset);
$$;

create function public.pos_list_money_movements_filtered(
  p_from date, p_to date, p_currency text, p_offset integer
) returns table (
  movement_type text, receipt_id uuid, order_id uuid, paid_on date, currency text,
  method text, amount numeric, reference text, comment text, registered_at timestamptz,
  cashier_name text, cashier_username text, advisor_name text, advisor_username text
)
language sql stable security definer set search_path = '' as $$
  select * from public.pos_list_money_movements_filtered(p_from,p_to,p_currency,null,null,p_offset);
$$;

create function public.pos_get_money_movement_summary(
  p_from date, p_to date, p_currency text, p_seller uuid, p_cashier uuid
) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.pos_require_staff();
  if (p_from is not null and p_to is not null and p_from > p_to)
    or (p_currency is not null and p_currency not in ('bolivares','divisas')) then
    raise exception 'Filtro de transacciones invalido' using errcode = '22023';
  end if;

  return (
    with movements as (
      select 'ingreso'::text movement_type, receipt.currency, tender.received_amount amount
      from public.pos_receipts receipt
      join public.seller_orders seller_order on seller_order.id = receipt.order_id
      left join public.pos_payment_tender tender on tender.receipt_id = receipt.id
      where (p_from is null or receipt.paid_on >= p_from)
        and (p_to is null or receipt.paid_on <= p_to)
        and (p_currency is null or receipt.currency = p_currency)
        and (p_seller is null or seller_order.seller_id = p_seller)
        and (p_cashier is null or receipt.cashier_id = p_cashier)
      union all
      select 'vuelto'::text, receipt.currency, tender.change_amount
      from public.pos_receipts receipt
      join public.seller_orders seller_order on seller_order.id = receipt.order_id
      join public.pos_payment_tender tender on tender.receipt_id = receipt.id
      where receipt.method = 'efectivo' and tender.change_amount > 0
        and (p_from is null or receipt.paid_on >= p_from)
        and (p_to is null or receipt.paid_on <= p_to)
        and (p_currency is null or receipt.currency = p_currency)
        and (p_seller is null or seller_order.seller_id = p_seller)
        and (p_cashier is null or receipt.cashier_id = p_cashier)
    ),
    totals as (
      select
        coalesce(sum(case when currency = 'bolivares' and movement_type = 'ingreso' then amount else 0 end),0) ves_income,
        coalesce(sum(case when currency = 'bolivares' and movement_type = 'vuelto' then amount else 0 end),0) ves_outgoing,
        coalesce(sum(case when currency = 'divisas' and movement_type = 'ingreso' then amount else 0 end),0) usd_income,
        coalesce(sum(case when currency = 'divisas' and movement_type = 'vuelto' then amount else 0 end),0) usd_outgoing
      from movements
    )
    select jsonb_build_object(
      'bolivares',jsonb_build_object('income',ves_income,'outgoing',ves_outgoing,'net',ves_income-ves_outgoing),
      'divisas',jsonb_build_object('income',usd_income,'outgoing',usd_outgoing,'net',usd_income-usd_outgoing)
    ) from totals
  );
end;
$$;

create function public.pos_get_money_movement_summary(
  p_from date, p_to date, p_currency text, p_seller uuid
) returns jsonb
language sql stable security definer set search_path = '' as $$
  select public.pos_get_money_movement_summary(p_from,p_to,p_currency,p_seller,null);
$$;

create function public.pos_get_money_movement_summary(
  p_from date, p_to date, p_currency text
) returns jsonb
language sql stable security definer set search_path = '' as $$
  select public.pos_get_money_movement_summary(p_from,p_to,p_currency,null,null);
$$;

revoke all on function public.pos_list_transaction_cashiers(),
  public.pos_list_money_movements_filtered(date,date,text,uuid,uuid,integer),
  public.pos_list_money_movements_filtered(date,date,text,uuid,integer),
  public.pos_list_money_movements_filtered(date,date,text,integer),
  public.pos_get_money_movement_summary(date,date,text,uuid,uuid),
  public.pos_get_money_movement_summary(date,date,text,uuid),
  public.pos_get_money_movement_summary(date,date,text) from public, anon, authenticated;
grant execute on function public.pos_list_transaction_cashiers(),
  public.pos_list_money_movements_filtered(date,date,text,uuid,uuid,integer),
  public.pos_list_money_movements_filtered(date,date,text,uuid,integer),
  public.pos_list_money_movements_filtered(date,date,text,integer),
  public.pos_get_money_movement_summary(date,date,text,uuid,uuid),
  public.pos_get_money_movement_summary(date,date,text,uuid),
  public.pos_get_money_movement_summary(date,date,text) to authenticated;

commit;
