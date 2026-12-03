-- Propuesta: validar y ejecutar manualmente una sola vez antes del despliegue.
begin;

alter table public.orders add column if not exists checkout_cash_tender text;

create or replace function public.checkout_create_commercial_request(
  p_key text, p_customer_name text, p_customer_phone text, p_fulfillment text, p_payment text,
  p_state text, p_municipality text, p_address text, p_items jsonb, p_is_test boolean, p_cash_tender text
) returns table (order_id uuid, reused boolean)
language plpgsql security definer set search_path = ''
as $$
declare
  v_cash_tender text := nullif(btrim(p_cash_tender), '');
  v_database_payment text := p_payment;
  v_result record;
  v_order record;
begin
  if p_fulfillment = 'delivery' and p_payment = 'efectivo' then
    if v_cash_tender is null or char_length(v_cash_tender) > 200 or v_cash_tender ~ '[[:cntrl:]]' then
      raise exception 'Billete o monto en efectivo inválido' using errcode = '22023';
    end if;
    v_database_payment := 'binance';
  elsif v_cash_tender is not null then
    raise exception 'El detalle de efectivo solo aplica al delivery' using errcode = '22023';
  end if;

  select * into v_result
  from public.checkout_create_commercial_request(
    p_key, p_customer_name, p_customer_phone, p_fulfillment, v_database_payment,
    p_state, p_municipality, p_address, p_items, p_is_test
  );

  select o.payment, o.checkout_cash_tender
  into v_order
  from public.orders o
  where o.id = v_result.order_id;

  if v_result.reused then
    if (p_fulfillment = 'delivery' and p_payment = 'efectivo'
      and (v_order.payment is distinct from 'efectivo' or v_order.checkout_cash_tender is distinct from v_cash_tender))
      or (not (p_fulfillment = 'delivery' and p_payment = 'efectivo')
      and (v_order.payment is distinct from p_payment::public.payment_method or v_order.checkout_cash_tender is not null)) then
      raise exception 'Clave usada por otra solicitud' using errcode = '22023';
    end if;
  else
    update public.orders
    set payment = p_payment::public.payment_method,
        checkout_cash_tender = v_cash_tender
    where id = v_result.order_id;
  end if;

  return query select v_result.order_id, v_result.reused;
end;
$$;

revoke all on function public.checkout_create_commercial_request(text, text, text, text, text, text, text, text, jsonb, boolean, text) from public, anon, authenticated;
grant execute on function public.checkout_create_commercial_request(text, text, text, text, text, text, text, text, jsonb, boolean, text) to service_role;

commit;
