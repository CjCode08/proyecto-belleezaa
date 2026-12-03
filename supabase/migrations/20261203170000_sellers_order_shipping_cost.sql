begin;

alter table public.seller_orders
  add column if not exists shipping_cost numeric(12,2) not null default 0;

alter table public.seller_orders
  add constraint seller_order_shipping_cost_valid
  check (
    shipping_cost between 0 and 1000000
    and round(shipping_cost, 2) = shipping_cost
  );

create function public.sellers_create_order(
  p_key uuid,
  p_payment_method text,
  p_customer_name text,
  p_customer_id text,
  p_items jsonb,
  p_attention_channel text,
  p_customer_phone text,
  p_fulfillment text,
  p_state text,
  p_municipality text,
  p_address text,
  p_cash_tender text,
  p_shipping_cost numeric
)
returns table (order_id uuid, status text, total_usd numeric, total_ves numeric, exchange_rate numeric,
  rate_date date, expires_at timestamptz, reused boolean)
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_result record;
  v_previous public.seller_orders%rowtype;
  v_cost numeric := round(coalesce(p_shipping_cost, 0), 2);
begin
  if v_cost < 0 or v_cost > 1000000 or p_shipping_cost is distinct from v_cost then
    raise exception 'Costo de entrega invalido' using errcode = '22023';
  end if;
  select * into v_previous
  from public.seller_orders o
  where o.seller_id = v_actor and o.idempotency_key = p_key;
  if found and v_previous.shipping_cost is distinct from v_cost then
    raise exception 'Clave reutilizada con un costo de entrega distinto' using errcode = '22023';
  end if;
  select * into v_result
  from public.sellers_create_order(
    p_key,
    p_payment_method,
    p_customer_name,
    p_customer_id,
    p_items,
    p_attention_channel,
    p_customer_phone,
    p_fulfillment,
    p_state,
    p_municipality,
    p_address,
    p_cash_tender
  );
  if not v_result.reused then
    update public.seller_orders o
    set shipping_cost = case
      when p_fulfillment = 'delivery'
        and p_state = 'Carabobo'
        and p_municipality in ('San Diego', 'Naguanagua', 'Valencia')
        and v_result.total_usd > 10 then 0
      when p_fulfillment = 'pickup' then 0
      else v_cost
    end
    where o.id = v_result.order_id;
  end if;
  return query select v_result.order_id, v_result.status, v_result.total_usd, v_result.total_ves,
    v_result.exchange_rate, v_result.rate_date, v_result.expires_at, v_result.reused;
end;
$$;

drop function public.sellers_list_orders(text, integer);
create function public.sellers_list_orders(p_status text, p_offset integer)
returns table (
  id uuid, customer_name text, customer_id text, status text, payment_method text,
  total_usd numeric, total_ves numeric, exchange_rate numeric, created_at timestamptz, expires_at timestamptz,
  items jsonb, attention_channel text, deleted_at timestamptz, deleted_by_name text, deleted_by_role text,
  customer_phone text, fulfillment text, fulfillment_state text, municipality text, address text, cash_tender text,
  shipping_cost numeric
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  return query
    select listed.id, listed.customer_name, listed.customer_id, listed.status, listed.payment_method,
      listed.total_usd, listed.total_ves, listed.exchange_rate, listed.created_at, listed.expires_at,
      listed.items, o.attention_channel, o.deleted_at, actor.full_name, o.deleted_by_role,
      o.customer_phone, o.fulfillment, o.fulfillment_state, o.municipality, o.address, o.cash_tender,
      o.shipping_cost
    from public.sellers_list_orders_base(p_status, p_offset) listed
      join public.seller_orders o on o.id = listed.id
      left join public.profiles actor on actor.id = o.deleted_by
    order by listed.created_at desc, listed.id;
end;
$$;

revoke all on function public.sellers_create_order(uuid, text, text, text, jsonb, text, text, text, text, text, text, text, numeric),
  public.sellers_list_orders(text, integer) from public, anon, authenticated;
grant execute on function public.sellers_create_order(uuid, text, text, text, jsonb, text, text, text, text, text, text, text, numeric),
  public.sellers_list_orders(text, integer) to authenticated;

commit;
