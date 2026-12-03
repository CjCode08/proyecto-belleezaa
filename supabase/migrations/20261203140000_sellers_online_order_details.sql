begin;

alter table public.seller_orders
  add column if not exists customer_phone text,
  add column if not exists fulfillment text,
  add column if not exists fulfillment_state text,
  add column if not exists municipality text,
  add column if not exists address text,
  add column if not exists cash_tender text;

alter table public.seller_orders
  add constraint seller_order_customer_phone_format
  check (customer_phone is null or (char_length(customer_phone) between 1 and 30
    and customer_phone !~ '[[:cntrl:]]'));

alter table public.seller_orders
  add constraint seller_order_fulfillment_format
  check (fulfillment is null or fulfillment in ('pickup', 'delivery', 'envio_nacional'));

alter table public.seller_orders
  add constraint seller_order_delivery_details_format
  check (
    fulfillment is null
    or fulfillment = 'pickup'
    or (
      fulfillment in ('delivery', 'envio_nacional')
      and fulfillment_state is not null
      and municipality is not null
      and address is not null
      and char_length(address) between 1 and 500
      and address !~ '[[:cntrl:]]'
    )
  );

alter table public.seller_orders
  add constraint seller_order_cash_tender_format
  check (cash_tender is null or (char_length(cash_tender) between 1 and 200
    and cash_tender !~ '[[:cntrl:]]'));

drop function public.sellers_create_order(uuid, text, text, text, jsonb, text);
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
  p_cash_tender text
)
returns table (order_id uuid, status text, total_usd numeric, total_ves numeric, exchange_rate numeric,
  rate_date date, expires_at timestamptz, reused boolean)
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_result record;
  v_previous public.seller_orders%rowtype;
  v_phone text := nullif(btrim(p_customer_phone), '');
  v_state text := nullif(btrim(p_state), '');
  v_municipality text := nullif(btrim(p_municipality), '');
  v_address text := nullif(btrim(p_address), '');
  v_cash_tender text := nullif(btrim(p_cash_tender), '');
begin
  if not exists (select 1 from public.profiles p where p.id = v_actor and p.role = 'vendedor' and p.is_active is true) then
    raise exception 'Acceso de vendedor requerido' using errcode = '42501';
  end if;
  if p_attention_channel is null or p_attention_channel not in ('online', 'tienda') then
    raise exception 'Selecciona Online o En tienda' using errcode = '22023';
  end if;
  if p_fulfillment is null or p_fulfillment not in ('pickup', 'delivery', 'envio_nacional') then
    raise exception 'Selecciona una forma de entrega valida' using errcode = '22023';
  end if;
  if p_attention_channel = 'online' then
    if v_phone is null or char_length(v_phone) > 30 or v_phone ~ '[[:cntrl:]]' then
      raise exception 'Telefono invalido' using errcode = '22023';
    end if;
    if p_fulfillment <> 'pickup' then
      if v_state is null or v_municipality is null or v_address is null
        or char_length(v_address) > 500 or v_address ~ '[[:cntrl:]]' then
        raise exception 'Completa estado, municipio y direccion' using errcode = '22023';
      end if;
      if p_fulfillment = 'delivery' and v_state <> 'Carabobo' then
        raise exception 'El delivery esta disponible solo en Carabobo' using errcode = '22023';
      end if;
    end if;
  else
    v_phone := null;
    p_fulfillment := 'pickup';
    v_state := null;
    v_municipality := null;
    v_address := null;
    v_cash_tender := null;
  end if;
  if p_fulfillment = 'envio_nacional' and p_payment_method = 'efectivo' then
    raise exception 'El efectivo no esta disponible para envio nacional' using errcode = '22023';
  end if;
  if p_fulfillment = 'delivery' and p_payment_method = 'efectivo'
    and (v_cash_tender is null or char_length(v_cash_tender) > 200 or v_cash_tender ~ '[[:cntrl:]]') then
    raise exception 'Indica con que billete o billetes cancelara el cliente' using errcode = '22023';
  end if;

  select * into v_previous
  from public.seller_orders o
  where o.seller_id = v_actor and o.idempotency_key = p_key;
  if found and (
    v_previous.attention_channel is distinct from p_attention_channel
    or v_previous.customer_phone is distinct from v_phone
    or v_previous.fulfillment is distinct from p_fulfillment
    or v_previous.fulfillment_state is distinct from v_state
    or v_previous.municipality is distinct from v_municipality
    or v_previous.address is distinct from v_address
    or v_previous.cash_tender is distinct from v_cash_tender
  ) then
    raise exception 'Clave reutilizada con datos distintos' using errcode = '22023';
  end if;

  select * into v_result
  from public.sellers_create_order_base(p_key, p_payment_method, p_customer_name, p_customer_id, p_items);
  if not v_result.reused then
    update public.seller_orders o
    set attention_channel = p_attention_channel,
        customer_phone = v_phone,
        fulfillment = p_fulfillment,
        fulfillment_state = v_state,
        municipality = v_municipality,
        address = v_address,
        cash_tender = v_cash_tender
    where o.id = v_result.order_id;
  end if;
  return query select v_result.order_id, v_result.status, v_result.total_usd, v_result.total_ves,
    v_result.exchange_rate, v_result.rate_date, v_result.expires_at, v_result.reused;
end;
$$;

create function public.sellers_create_order(
  p_key uuid,
  p_payment_method text,
  p_customer_name text,
  p_customer_id text,
  p_items jsonb,
  p_attention_channel text
)
returns table (order_id uuid, status text, total_usd numeric, total_ves numeric, exchange_rate numeric,
  rate_date date, expires_at timestamptz, reused boolean)
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_result record;
  v_previous_channel text;
begin
  if not exists (select 1 from public.profiles p where p.id = v_actor and p.role = 'vendedor' and p.is_active is true) then
    raise exception 'Acceso de vendedor requerido' using errcode = '42501';
  end if;
  if p_attention_channel is null or p_attention_channel not in ('online', 'tienda') then
    raise exception 'Selecciona Online o En tienda' using errcode = '22023';
  end if;
  select o.attention_channel into v_previous_channel
  from public.seller_orders o
  where o.seller_id = v_actor and o.idempotency_key = p_key;
  if found and v_previous_channel is not null and v_previous_channel <> p_attention_channel then
    raise exception 'No puedes cambiar la atencion de un pedido ya creado al reintentar' using errcode = '22023';
  end if;
  select * into v_result
  from public.sellers_create_order_base(p_key, p_payment_method, p_customer_name, p_customer_id, p_items);
  if not v_result.reused then
    update public.seller_orders o
    set attention_channel = p_attention_channel,
        fulfillment = 'pickup'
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
  customer_phone text, fulfillment text, fulfillment_state text, municipality text, address text, cash_tender text
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  return query
    select listed.id, listed.customer_name, listed.customer_id, listed.status, listed.payment_method,
      listed.total_usd, listed.total_ves, listed.exchange_rate, listed.created_at, listed.expires_at,
      listed.items, o.attention_channel, o.deleted_at, actor.full_name, o.deleted_by_role,
      o.customer_phone, o.fulfillment, o.fulfillment_state, o.municipality, o.address, o.cash_tender
    from public.sellers_list_orders_base(p_status, p_offset) listed
      join public.seller_orders o on o.id = listed.id
      left join public.profiles actor on actor.id = o.deleted_by
    order by listed.created_at desc, listed.id;
end;
$$;

revoke all on function public.sellers_create_order(uuid, text, text, text, jsonb, text),
  public.sellers_create_order(uuid, text, text, text, jsonb, text, text, text, text, text, text, text),
  public.sellers_list_orders(text, integer) from public, anon, authenticated;
grant execute on function public.sellers_create_order(uuid, text, text, text, jsonb, text),
  public.sellers_create_order(uuid, text, text, text, jsonb, text, text, text, text, text, text, text),
  public.sellers_list_orders(text, integer) to authenticated;

commit;
