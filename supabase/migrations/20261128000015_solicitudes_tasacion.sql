-- =====================================================================
-- Level Cars · Migración 0015: solicitudes de tasación de la web pública.
--
-- La landing (carpeta /landing) envía el formulario "Cotizar mi auto" a la
-- función public.solicitar_tasacion por la API de Supabase, con la clave
-- PUBLICABLE. Reglas:
--   * El rol anónimo NO puede leer ni escribir la tabla: solo puede llamar
--     a la función, que valida cada dato y limita la cantidad de envíos.
--   * Solo los administradores ven y actualizan las solicitudes (seguimiento).
--   * Toda modificación queda en public.auditoria, como el resto del sistema.
--   * Las fotos no pasan por acá: el cliente las manda por WhatsApp.
-- =====================================================================

create table public.solicitudes_tasacion (
  id              bigint generated always as identity primary key,
  marca           text not null check (char_length(marca) between 1 and 40),
  modelo          text not null check (char_length(modelo) between 1 and 60),
  anio            int  not null check (anio between 1950 and 2100),
  version         text check (char_length(version) <= 80),
  kilometraje     int  not null check (kilometraje between 0 and 2000000),
  transmision     text not null check (transmision in ('manual', 'automatica')),
  estado_general  text not null check (estado_general in ('excelente', 'muy_bueno', 'con_detalles')),
  operacion       text not null check (operacion in ('venta_directa', 'consignacion', 'parte_de_pago')),
  nombre          text not null check (char_length(nombre) between 3 and 80),
  localidad       text not null check (char_length(localidad) between 2 and 80),
  whatsapp        text not null check (whatsapp ~ '^[0-9]{10,13}$'),
  cantidad_fotos  int  not null default 0 check (cantidad_fotos between 0 and 10),
  -- Seguimiento interno
  seguimiento     text not null default 'nueva'
                  check (seguimiento in ('nueva', 'contactada', 'tasada', 'cerrada', 'descartada')),
  notas           text check (char_length(notas) <= 2000),
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now()
);
create index solicitudes_tasacion_creado_idx on public.solicitudes_tasacion (creado_en desc);
create index solicitudes_tasacion_whatsapp_idx on public.solicitudes_tasacion (whatsapp, creado_en desc);

create trigger solicitudes_tasacion_auditoria
  after insert or update or delete on public.solicitudes_tasacion
  for each row execute function private.registrar_auditoria();
create trigger solicitudes_tasacion_actualizado
  before update on public.solicitudes_tasacion
  for each row execute function private.tocar_actualizado();

-- RLS forzado: nadie entra sin política, ni siquiera el dueño de la tabla.
alter table public.solicitudes_tasacion enable row level security;
alter table public.solicitudes_tasacion force row level security;
revoke all on public.solicitudes_tasacion from anon, authenticated;
grant select, update on public.solicitudes_tasacion to authenticated;

create policy solicitudes_tasacion_ver on public.solicitudes_tasacion
  for select to authenticated using ((select private.es_admin()));
create policy solicitudes_tasacion_seguimiento on public.solicitudes_tasacion
  for update to authenticated
  using ((select private.es_admin())) with check ((select private.es_admin()));

-- Única puerta de entrada desde la web. Devuelve nada: el visitante no lee datos.
create or replace function public.solicitar_tasacion(
  p_marca          text,
  p_modelo         text,
  p_anio           int,
  p_version        text,
  p_kilometraje    int,
  p_transmision    text,
  p_estado_general text,
  p_operacion      text,
  p_nombre         text,
  p_localidad      text,
  p_whatsapp       text,
  p_cantidad_fotos int default 0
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
    marca, modelo, anio, version, kilometraje, transmision, estado_general,
    operacion, nombre, localidad, whatsapp, cantidad_fotos
  ) values (
    btrim(p_marca), btrim(p_modelo), p_anio, nullif(btrim(coalesce(p_version, '')), ''),
    p_kilometraje, p_transmision, p_estado_general, p_operacion,
    btrim(p_nombre), btrim(p_localidad), v_whatsapp,
    least(greatest(coalesce(p_cantidad_fotos, 0), 0), 10)
  );
end;
$$;

revoke all on function public.solicitar_tasacion(text, text, int, text, int, text, text, text, text, text, text, int)
  from public;
grant execute on function public.solicitar_tasacion(text, text, int, text, int, text, text, text, text, text, text, int)
  to anon, authenticated;
