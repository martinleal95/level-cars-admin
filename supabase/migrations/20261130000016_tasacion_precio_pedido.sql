-- =====================================================================
-- Level Cars · Migración 0016: formulario corto de la web.
--
-- La landing ahora pide solo lo esencial: marca, modelo, año, kilometraje
-- (opcional), cuánto pide el cliente y sus datos (nombre y WhatsApp).
--   * Se suma el precio pedido y su moneda.
--   * Transmisión, estado, modalidad y localidad pasan a ser opcionales
--     (se completan después, en el seguimiento).
--   * La función solicitar_tasacion cambia de firma. Mantiene las mismas
--     reglas: el visitante no lee nada, validación y límite anti abuso.
-- =====================================================================

alter table public.solicitudes_tasacion
  add column precio_pedido bigint check (precio_pedido between 1 and 10000000000),
  add column moneda text check (moneda in ('ARS', 'USD')),
  alter column kilometraje drop not null,
  alter column transmision drop not null,
  alter column estado_general drop not null,
  alter column operacion drop not null,
  alter column localidad drop not null;

drop function public.solicitar_tasacion(text, text, int, text, int, text, text, text, text, text, text, int);

create or replace function public.solicitar_tasacion(
  p_marca         text,
  p_modelo        text,
  p_anio          int,
  p_version       text,
  p_kilometraje   int,
  p_precio_pedido bigint,
  p_moneda        text,
  p_nombre        text,
  p_whatsapp      text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_whatsapp text := regexp_replace(coalesce(p_whatsapp, ''), '[^0-9]', '', 'g');
begin
  if v_whatsapp !~ '^[0-9]{10,13}$' then
    raise exception 'Número de WhatsApp inválido' using errcode = '22023';
  end if;
  if p_anio is null or p_anio < 1950 or p_anio > extract(year from now())::int + 1 then
    raise exception 'Año inválido' using errcode = '22023';
  end if;
  if p_precio_pedido is null or p_precio_pedido < 1 then
    raise exception 'Indicá cuánto pedís por tu auto' using errcode = '22023';
  end if;

  -- Límite anti abuso: 3 solicitudes por número por hora y 120 en total por hora.
  if (select count(*) from public.solicitudes_tasacion
       where whatsapp = v_whatsapp and creado_en > now() - interval '1 hour') >= 3 then
    raise exception 'Ya recibimos tu solicitud. Te contactamos a la brevedad.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.solicitudes_tasacion
       where creado_en > now() - interval '1 hour') >= 120 then
    raise exception 'Recibimos muchas solicitudes. Probá de nuevo en un rato o escribinos por WhatsApp.'
      using errcode = 'P0001';
  end if;

  insert into public.solicitudes_tasacion (
    marca, modelo, anio, version, kilometraje, precio_pedido, moneda, nombre, whatsapp
  ) values (
    btrim(p_marca), btrim(p_modelo), p_anio, nullif(btrim(coalesce(p_version, '')), ''),
    p_kilometraje, p_precio_pedido, coalesce(p_moneda, 'USD'), btrim(p_nombre), v_whatsapp
  );
end;
$$;

revoke all on function public.solicitar_tasacion(text, text, int, text, int, bigint, text, text, text)
  from public;
grant execute on function public.solicitar_tasacion(text, text, int, text, int, bigint, text, text, text)
  to anon, authenticated;
