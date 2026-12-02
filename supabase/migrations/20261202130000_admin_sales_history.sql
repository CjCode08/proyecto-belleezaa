begin;

create function public.admin_sales_history(p_from date, p_to date, p_offset integer)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_actor uuid := (select auth.uid());
  v_result jsonb;
begin
  if p_from is null or p_to is null or p_from > p_to
    or p_offset is null or p_offset not between 0 and 1000000 then
    raise exception 'Rango de ventas invalido' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = v_actor and p.role = 'admin' and p.is_active is true
  ) then
    raise exception 'Acceso de administrador requerido' using errcode = '42501';
  end if;

  with receipts as (
    select r.id as receipt_id, r.order_id, r.paid_on, r.currency, r.amount,
      coalesce((r.snapshot->>'total_usd')::numeric, 0) as usd_equivalent,
      coalesce(r.snapshot->>'seller_id', o.seller_id::text) as seller_id,
      coalesce(nullif(r.snapshot->>'advisor_name', ''), advisor.full_name, 'Vendedor') as seller_name,
      coalesce(nullif(r.snapshot->>'advisor_username', ''), advisor.username, '') as seller_username,
      coalesce(o.attention_channel, r.snapshot->>'attention_channel') as attention_channel
    from public.pos_receipts r
    join public.seller_orders o on o.id = r.order_id
    left join public.profiles advisor on advisor.id = o.seller_id
    where r.paid_on between p_from and p_to
  )
  select jsonb_build_object(
    'sales', (
      select jsonb_build_object(
        'receipt_count', count(*),
        'usd_collected', coalesce(sum(amount) filter (where currency = 'divisas'), 0),
        'ves_collected', coalesce(sum(amount) filter (where currency = 'bolivares'), 0),
        'usd_equivalent', coalesce(sum(usd_equivalent), 0)
      ) from receipts
    ),
    'sellers', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'seller_id', ranked.seller_id,
        'seller_name', ranked.seller_name,
        'seller_username', ranked.seller_username,
        'sales_count', ranked.sales_count,
        'usd_collected', ranked.usd_collected,
        'ves_collected', ranked.ves_collected,
        'usd_equivalent', ranked.usd_equivalent
      ) order by ranked.usd_equivalent desc, ranked.seller_name), '[]'::jsonb)
      from (
        select seller_id,
          max(seller_name) as seller_name,
          max(seller_username) as seller_username,
          count(*) as sales_count,
          coalesce(sum(amount) filter (where currency = 'divisas'), 0) as usd_collected,
          coalesce(sum(amount) filter (where currency = 'bolivares'), 0) as ves_collected,
          coalesce(sum(usd_equivalent), 0) as usd_equivalent
        from receipts
        group by seller_id
      ) ranked
    ),
    'rows', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'receipt_id', sale.receipt_id,
        'order_id', sale.order_id,
        'paid_on', sale.paid_on,
        'amount', sale.amount,
        'currency', sale.currency,
        'attention_channel', sale.attention_channel,
        'seller_id', sale.seller_id,
        'seller_name', sale.seller_name,
        'seller_username', sale.seller_username
      ) order by sale.paid_on desc, sale.receipt_id desc), '[]'::jsonb)
      from (
        select * from receipts
        order by paid_on desc, receipt_id desc
        limit 25 offset p_offset
      ) sale
    )
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.admin_sales_history(date,date,integer) from public, anon, authenticated;
grant execute on function public.admin_sales_history(date,date,integer) to authenticated;

commit;
