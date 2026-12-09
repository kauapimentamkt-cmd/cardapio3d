-- Garçom virtual (IA) no cardápio do cliente. Já aplicada no projeto em 09/12/2026.

-- dono pode desligar o garçom virtual do cardápio
alter table public.restaurantes add column if not exists garcom_ia boolean not null default true;

-- limite de uso: por restaurante/dia e por aparelho do cliente/hora
create table if not exists privado.garcom_uso (
  chave text not null,
  janela timestamptz not null,
  qtd integer not null default 0,
  primary key (chave, janela)
);
alter table privado.garcom_uso enable row level security;

create or replace function public.garcom_consumir(p_rid uuid, p_cliente text)
returns integer
language plpgsql
security definer
set search_path to ''
as $$
declare
  lim_dia constant integer := 600;   -- mensagens por restaurante por dia
  lim_hora constant integer := 40;   -- mensagens por cliente por hora
  dia timestamptz := date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
  hora timestamptz := date_trunc('hour', now());
  n_dia integer; n_hora integer;
begin
  insert into privado.garcom_uso as u (chave, janela, qtd) values ('r:' || p_rid, dia, 1)
    on conflict (chave, janela) do update set qtd = u.qtd + 1 returning qtd into n_dia;
  insert into privado.garcom_uso as u (chave, janela, qtd) values ('c:' || left(coalesce(p_cliente, '?'), 80), hora, 1)
    on conflict (chave, janela) do update set qtd = u.qtd + 1 returning qtd into n_hora;
  delete from privado.garcom_uso where janela < now() - interval '3 days';
  if n_hora > lim_hora then raise exception 'limite cliente' using errcode = 'P0429'; end if;
  if n_dia > lim_dia then raise exception 'limite restaurante' using errcode = 'P0430'; end if;
  return lim_dia - n_dia;
end $$;

revoke all on function public.garcom_consumir(uuid, text) from public, anon, authenticated;
grant execute on function public.garcom_consumir(uuid, text) to service_role;
