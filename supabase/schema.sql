-- ============================================================
-- ReservaLocal — esquema Supabase (Postgres + Row Level Security)
-- ------------------------------------------------------------
-- Cómo usarlo: Supabase → SQL Editor → pegar todo → Run.
-- Es idempotente: se puede ejecutar varias veces sin romper nada
-- (no borra datos; las políticas y funciones se recrean).
--
-- Modelo de seguridad:
--  * Público (anon): ve el negocio, sus servicios y profesionales
--    activos, y la DISPONIBILIDAD (huecos ocupados/bloqueados) a
--    través de la función disponibilidad(), SIN nombres ni teléfonos.
--  * Cliente: crea su cita con reservar_cita() y la cancela con
--    cancelar_cita() usando el token secreto que recibe al reservar.
--    Nunca puede leer la tabla citas directamente.
--  * Negocio autenticado (owner_id = auth.uid()): gestiona todo lo
--    suyo (negocio, servicios, profesionales, citas y bloqueos).
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- Tablas ----------
create table if not exists public.negocios (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references auth.users (id) on delete cascade,
  slug        text not null unique
              check (slug ~ '^[a-z0-9][a-z0-9-]{1,60}$'),
  nombre      text not null,
  eslogan     text not null default '',
  sector      text not null default 'otro'
              check (sector in ('peluqueria','estetica','clinica','fisio','taller','otro')),
  color       text not null default '#0f766e',
  telefono    text not null default '',
  direccion   text not null default '',
  -- Horario semanal: {"1":[["09:00","14:00"],["16:00","20:00"]], ...}
  -- Clave = día de la semana (0 domingo … 6 sábado); null/ausente = cerrado.
  horario     jsonb not null default
              '{"1":[["09:00","14:00"],["16:00","20:00"]],
                "2":[["09:00","14:00"],["16:00","20:00"]],
                "3":[["09:00","14:00"],["16:00","20:00"]],
                "4":[["09:00","14:00"],["16:00","20:00"]],
                "5":[["09:00","14:00"],["16:00","20:00"]],
                "6":[["09:00","14:00"]]}'::jsonb,
  activo      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.servicios (
  id           uuid primary key default gen_random_uuid(),
  negocio_id   uuid not null references public.negocios (id) on delete cascade,
  nombre       text not null,
  descripcion  text not null default '',
  duracion_min int  not null check (duracion_min between 5 and 480),
  precio       numeric(10,2) not null default 0 check (precio >= 0),
  activo       boolean not null default true,
  orden        int not null default 0,
  created_at   timestamptz not null default now()
);

create table if not exists public.profesionales (
  id          uuid primary key default gen_random_uuid(),
  negocio_id  uuid not null references public.negocios (id) on delete cascade,
  nombre      text not null,
  puesto      text not null default '',
  color       text not null default '#0f766e',
  activo      boolean not null default true,
  orden       int not null default 0,
  created_at  timestamptz not null default now()
);

create table if not exists public.citas (
  id              uuid primary key default gen_random_uuid(),
  negocio_id      uuid not null references public.negocios (id) on delete cascade,
  servicio_id     uuid not null references public.servicios (id),
  profesional_id  uuid not null references public.profesionales (id),
  fecha           date not null,
  hora            time not null,
  duracion_min    int  not null check (duracion_min between 5 and 480),
  cliente_nombre  text not null check (char_length(cliente_nombre) between 2 and 120),
  cliente_telefono text not null check (char_length(regexp_replace(cliente_telefono, '\D', '', 'g')) >= 9),
  nota            text not null default '',
  estado          text not null default 'pendiente'
                  check (estado in ('pendiente','confirmada','completada','cancelada','no_presentado')),
  -- Hash SHA-256 del token de cancelación que recibe el cliente.
  -- El token en claro nunca se guarda.
  cancel_token_hash text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists public.bloqueos (
  id              uuid primary key default gen_random_uuid(),
  negocio_id      uuid not null references public.negocios (id) on delete cascade,
  -- null = todo el negocio
  profesional_id  uuid references public.profesionales (id) on delete cascade,
  fecha           date not null,
  hora_desde      time not null,
  hora_hasta      time not null,
  motivo          text not null default '',
  created_at      timestamptz not null default now(),
  check (hora_hasta > hora_desde)
);

create index if not exists idx_servicios_negocio    on public.servicios (negocio_id, orden);
create index if not exists idx_profesionales_negocio on public.profesionales (negocio_id, orden);
create index if not exists idx_citas_agenda          on public.citas (negocio_id, fecha, profesional_id);
create index if not exists idx_bloqueos_agenda       on public.bloqueos (negocio_id, fecha);

-- updated_at automático
create or replace function public.tocar_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

drop trigger if exists trg_negocios_updated on public.negocios;
create trigger trg_negocios_updated before update on public.negocios
  for each row execute function public.tocar_updated_at();
drop trigger if exists trg_citas_updated on public.citas;
create trigger trg_citas_updated before update on public.citas
  for each row execute function public.tocar_updated_at();

-- ---------- Row Level Security ----------
alter table public.negocios      enable row level security;
alter table public.servicios     enable row level security;
alter table public.profesionales enable row level security;
alter table public.citas         enable row level security;
alter table public.bloqueos      enable row level security;

-- ¿Es el usuario autenticado dueño de este negocio?
create or replace function public.es_dueno(p_negocio_id uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.negocios n
    where n.id = p_negocio_id and n.owner_id = auth.uid()
  );
$$;

-- Negocios: lectura pública si está activo; el dueño gestiona el suyo.
drop policy if exists negocios_lectura_publica on public.negocios;
create policy negocios_lectura_publica on public.negocios
  for select to anon, authenticated using (activo);
drop policy if exists negocios_dueno on public.negocios;
create policy negocios_dueno on public.negocios
  for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- Servicios y profesionales: lectura pública de los activos; dueño, todo.
drop policy if exists servicios_lectura_publica on public.servicios;
create policy servicios_lectura_publica on public.servicios
  for select to anon, authenticated
  using (activo and exists (select 1 from public.negocios n
                            where n.id = negocio_id and n.activo));
drop policy if exists servicios_dueno on public.servicios;
create policy servicios_dueno on public.servicios
  for all to authenticated
  using (public.es_dueno(negocio_id)) with check (public.es_dueno(negocio_id));

drop policy if exists profesionales_lectura_publica on public.profesionales;
create policy profesionales_lectura_publica on public.profesionales
  for select to anon, authenticated
  using (activo and exists (select 1 from public.negocios n
                            where n.id = negocio_id and n.activo));
drop policy if exists profesionales_dueno on public.profesionales;
create policy profesionales_dueno on public.profesionales
  for all to authenticated
  using (public.es_dueno(negocio_id)) with check (public.es_dueno(negocio_id));

-- Citas y bloqueos: SOLO el dueño accede a las tablas.
-- El público usa disponibilidad() / reservar_cita() / cancelar_cita().
drop policy if exists citas_dueno on public.citas;
create policy citas_dueno on public.citas
  for all to authenticated
  using (public.es_dueno(negocio_id)) with check (public.es_dueno(negocio_id));

drop policy if exists bloqueos_dueno on public.bloqueos;
create policy bloqueos_dueno on public.bloqueos
  for all to authenticated
  using (public.es_dueno(negocio_id)) with check (public.es_dueno(negocio_id));

-- ---------- Disponibilidad pública (sin datos personales) ----------
-- Devuelve los intervalos ocupados (citas que bloquean hueco) y los
-- bloqueos, solo con profesional, fecha, hora y duración.
create or replace function public.disponibilidad(
  p_slug text, p_desde date, p_hasta date
)
returns table (
  tipo text, profesional_id uuid, fecha date, hora time, duracion_min int
)
language sql stable security definer set search_path = public as $$
  select 'cita', c.profesional_id, c.fecha, c.hora, c.duracion_min
  from public.citas c
  join public.negocios n on n.id = c.negocio_id
  where n.slug = p_slug and n.activo
    and c.fecha between p_desde and p_hasta
    and c.estado in ('pendiente','confirmada','completada')
  union all
  select 'bloqueo', b.profesional_id, b.fecha, b.hora_desde,
         (extract(epoch from (b.hora_hasta - b.hora_desde)) / 60)::int
  from public.bloqueos b
  join public.negocios n on n.id = b.negocio_id
  where n.slug = p_slug and n.activo
    and b.fecha between p_desde and p_hasta;
$$;

-- ---------- Reservar (cliente, sin cuenta) ----------
-- Valida negocio/servicio/profesional, horario de apertura y solapes.
-- Devuelve el id de la cita y el token secreto de cancelación.
create or replace function public.reservar_cita(
  p_slug text,
  p_servicio_id uuid,
  p_profesional_id uuid,
  p_fecha date,
  p_hora time,
  p_cliente_nombre text,
  p_cliente_telefono text,
  p_nota text default ''
)
returns table (cita_id uuid, cancel_token text)
language plpgsql security definer set search_path = public as $$
declare
  v_negocio public.negocios%rowtype;
  v_servicio public.servicios%rowtype;
  v_fin time;
  v_token text;
  v_id uuid;
  v_tramos jsonb;
  v_en_horario boolean := false;
  v_tramo jsonb;
begin
  select * into v_negocio from public.negocios
   where slug = p_slug and activo;
  if not found then raise exception 'Negocio no encontrado'; end if;

  select * into v_servicio from public.servicios
   where id = p_servicio_id and negocio_id = v_negocio.id and activo;
  if not found then raise exception 'Servicio no disponible'; end if;

  if not exists (select 1 from public.profesionales
                  where id = p_profesional_id
                    and negocio_id = v_negocio.id and activo) then
    raise exception 'Profesional no disponible';
  end if;

  if char_length(trim(p_cliente_nombre)) < 2 then
    raise exception 'Nombre no válido';
  end if;
  if char_length(regexp_replace(p_cliente_telefono, '\D', '', 'g')) < 9 then
    raise exception 'Teléfono no válido';
  end if;
  if p_fecha < current_date or p_fecha > current_date + 60 then
    raise exception 'Fecha fuera del rango de reserva';
  end if;
  if p_fecha = current_date
     and p_hora <= (now() at time zone 'Europe/Madrid')::time + interval '30 minutes' then
    raise exception 'Ese hueco ya ha pasado o es demasiado pronto';
  end if;

  v_fin := p_hora + make_interval(mins => v_servicio.duracion_min);

  -- Dentro del horario de apertura del negocio ese día de la semana
  v_tramos := v_negocio.horario -> extract(dow from p_fecha)::int::text;
  if v_tramos is not null then
    for v_tramo in select * from jsonb_array_elements(v_tramos) loop
      if p_hora >= (v_tramo ->> 0)::time and v_fin <= (v_tramo ->> 1)::time then
        v_en_horario := true;
      end if;
    end loop;
  end if;
  if not v_en_horario then raise exception 'Fuera del horario de apertura'; end if;

  -- Serializa reservas del mismo profesional y día para evitar dobles
  perform pg_advisory_xact_lock(
    hashtextextended(p_profesional_id::text || p_fecha::text, 0));

  if exists (
    select 1 from public.citas c
    where c.profesional_id = p_profesional_id and c.fecha = p_fecha
      and c.estado in ('pendiente','confirmada','completada')
      and p_hora < c.hora + make_interval(mins => c.duracion_min)
      and c.hora < v_fin
  ) then raise exception 'Ese hueco acaba de ocuparse'; end if;

  if exists (
    select 1 from public.bloqueos b
    where b.negocio_id = v_negocio.id and b.fecha = p_fecha
      and (b.profesional_id is null or b.profesional_id = p_profesional_id)
      and p_hora < b.hora_hasta and b.hora_desde < v_fin
  ) then raise exception 'Ese hueco está bloqueado por el negocio'; end if;

  v_token := encode(gen_random_bytes(24), 'hex');
  insert into public.citas (
    negocio_id, servicio_id, profesional_id, fecha, hora, duracion_min,
    cliente_nombre, cliente_telefono, nota, estado, cancel_token_hash)
  values (
    v_negocio.id, p_servicio_id, p_profesional_id, p_fecha, p_hora,
    v_servicio.duracion_min, trim(p_cliente_nombre),
    trim(p_cliente_telefono), coalesce(trim(p_nota), ''), 'pendiente',
    encode(digest(v_token, 'sha256'), 'hex'))
  returning id into v_id;

  return query select v_id, v_token;
end;
$$;

-- ---------- Cancelar (cliente, con su token) ----------
create or replace function public.cancelar_cita(
  p_cita_id uuid, p_cancel_token text, p_cliente_telefono text
)
returns boolean
language plpgsql security definer set search_path = public as $$
declare v_filas int;
begin
  update public.citas
     set estado = 'cancelada'
   where id = p_cita_id
     and estado in ('pendiente','confirmada')
     and fecha >= current_date
     and cancel_token_hash = encode(digest(p_cancel_token, 'sha256'), 'hex')
     and regexp_replace(cliente_telefono, '\D', '', 'g')
         = regexp_replace(p_cliente_telefono, '\D', '', 'g');
  get diagnostics v_filas = row_count;
  return v_filas > 0;
end;
$$;

-- ---------- Permisos de ejecución ----------
revoke all on function public.disponibilidad(text, date, date) from public;
revoke all on function public.reservar_cita(text, uuid, uuid, date, time, text, text, text) from public;
revoke all on function public.cancelar_cita(uuid, text, text) from public;
grant execute on function public.disponibilidad(text, date, date) to anon, authenticated;
grant execute on function public.reservar_cita(text, uuid, uuid, date, time, text, text, text) to anon, authenticated;
grant execute on function public.cancelar_cita(uuid, text, text) to anon, authenticated;

-- ============================================================
-- ALTA DE UN NEGOCIO (plantilla, ejecutar una vez por cliente)
-- ------------------------------------------------------------
-- 1) Crea el usuario del negocio en Authentication → Users
--    (email + contraseña) y copia su UUID.
-- 2) Sustituye los valores y ejecuta este bloque SIN los -- :
--
-- insert into public.negocios (owner_id, slug, nombre, eslogan, sector, color, telefono, direccion)
-- values ('UUID-DEL-USUARIO', 'estudio-brisa', 'Estudio Brisa',
--         'Peluquería y estética — reserva tu cita en 30 segundos',
--         'peluqueria', '#0f766e', '600 123 456', 'Calle Mayor 12, La Carlota')
-- on conflict (slug) do nothing;
--
-- insert into public.servicios (negocio_id, nombre, descripcion, duracion_min, precio, orden)
-- select id, 'Corte de pelo', 'Lavado, corte y peinado', 30, 14, 1
--   from public.negocios where slug = 'estudio-brisa';
--
-- insert into public.profesionales (negocio_id, nombre, puesto, color, orden)
-- select id, 'Lucía Romero', 'Estilista', '#0f766e', 1
--   from public.negocios where slug = 'estudio-brisa';
-- ============================================================
