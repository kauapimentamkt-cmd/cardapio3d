-- 029 — Cobrança do plano pelo Asaas (Pix e cartão)
-- Só a mensalidade do Pratô. Os pagamentos que o restaurante recebe dos clientes não passam por aqui.

create table if not exists privado.asaas_clientes (
  restaurante_id uuid primary key references public.restaurantes(id) on delete cascade,
  customer_id text,
  subscription_id text unique,
  forma text check (forma in ('PIX','CREDIT_CARD')),
  doc text,              -- CPF/CNPJ só com dígitos
  email text,
  nome text,
  atualizado_em timestamptz not null default now()
);

create table if not exists privado.asaas_eventos (
  id text primary key,          -- id do evento do Asaas (entrega "pelo menos uma vez")
  evento text not null,
  payment_id text,
  recebido_em timestamptz not null default now(),
  corpo jsonb
);

create table if not exists privado.asaas_pagamentos (
  payment_id text primary key,
  restaurante_id uuid references public.restaurantes(id) on delete set null,
  valor numeric,
  vencimento date,
  forma text,
  status text not null,          -- pago | estornado
  vence_antes timestamptz,       -- vence_em antes de aplicar (pra desfazer em estorno)
  vence_depois timestamptz,
  atualizado_em timestamptz not null default now()
);

alter table privado.asaas_clientes enable row level security;
alter table privado.asaas_eventos enable row level security;
alter table privado.asaas_pagamentos enable row level security;
revoke all on privado.asaas_clientes, privado.asaas_eventos, privado.asaas_pagamentos from public, anon, authenticated;

-- Chamado pela Edge Function com o login do próprio usuário: confere que ele é do restaurante
-- e que destravou a área do responsável. Devolve o que a função precisa para falar com o Asaas.
create or replace function public.asaas_contexto(p_rid uuid)
returns json language plpgsql security definer set search_path to '' as $$
declare r public.restaurantes; a public.assinaturas; c privado.asaas_clientes;
begin
  if auth.uid() is null or not exists (select 1 from public.membros m where m.restaurante_id = p_rid and m.user_id = auth.uid()) then
    raise exception 'sem acesso';
  end if;
  if not privado.gestao_ok(p_rid) then raise exception 'area do responsavel trancada'; end if;
  select * into r from public.restaurantes where id = p_rid;
  select * into a from public.assinaturas where restaurante_id = p_rid;
  select * into c from privado.asaas_clientes where restaurante_id = p_rid;
  return json_build_object(
    'restaurante_id', r.id, 'nome', r.nome, 'codigo', r.codigo,
    'email_login', (select email from auth.users where id = auth.uid()),
    'valor', coalesce(a.valor_mensal, 350), 'vence_em', a.vence_em, 'status', a.status,
    'customer_id', c.customer_id, 'subscription_id', c.subscription_id, 'forma', c.forma,
    'doc', c.doc, 'email', c.email, 'nome_cobranca', c.nome);
end $$;
revoke all on function public.asaas_contexto(uuid) from public, anon;
grant execute on function public.asaas_contexto(uuid) to authenticated;

-- Só a Edge Function (service_role) grava os ids do Asaas.
create or replace function public.asaas_salvar(p_rid uuid, p_customer text, p_subscription text, p_forma text, p_doc text, p_email text, p_nome text)
returns void language sql security definer set search_path to '' as $$
  insert into privado.asaas_clientes(restaurante_id, customer_id, subscription_id, forma, doc, email, nome)
  values (p_rid, p_customer, p_subscription, p_forma, p_doc, p_email, p_nome)
  on conflict (restaurante_id) do update set
    customer_id = coalesce(excluded.customer_id, privado.asaas_clientes.customer_id),
    subscription_id = coalesce(excluded.subscription_id, privado.asaas_clientes.subscription_id),
    forma = coalesce(excluded.forma, privado.asaas_clientes.forma),
    doc = coalesce(excluded.doc, privado.asaas_clientes.doc),
    email = coalesce(excluded.email, privado.asaas_clientes.email),
    nome = coalesce(excluded.nome, privado.asaas_clientes.nome),
    atualizado_em = now();
$$;
revoke all on function public.asaas_salvar(uuid,text,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.asaas_salvar(uuid,text,text,text,text,text,text) to service_role;

-- Webhook: aplica um evento do Asaas uma única vez.
-- Pago (Pix: RECEIVED; cartão: CONFIRMED) → plano ativo até vencimento da cobrança + 1 mês (nunca encurta).
-- Estorno/chargeback → desfaz o mês que aquele pagamento tinha dado.
create or replace function public.asaas_evento(p jsonb)
returns text language plpgsql security definer set search_path to '' as $$
declare ev text := p->>'event'; pg jsonb := p->'payment'; pid text; rid uuid; ref text; venc date;
        ant timestamptz; novo timestamptz; ja privado.asaas_pagamentos;
begin
  if coalesce(p->>'id','') = '' or ev is null then return 'ignorado'; end if;
  insert into privado.asaas_eventos(id, evento, payment_id, corpo) values (p->>'id', ev, pg->>'id', p)
  on conflict (id) do nothing;
  if not found then return 'repetido'; end if;
  if pg is null then return 'sem cobranca'; end if;
  pid := pg->>'id';
  ref := pg->>'externalReference';
  if ref ~ '^[0-9a-f-]{36}$' then rid := ref::uuid; end if;
  if rid is null or not exists (select 1 from public.restaurantes where id = rid) then
    select restaurante_id into rid from privado.asaas_clientes where subscription_id = pg->>'subscription';
  end if;
  if rid is null then return 'restaurante nao encontrado'; end if;
  select * into ja from privado.asaas_pagamentos where payment_id = pid;

  if ev in ('PAYMENT_RECEIVED','PAYMENT_CONFIRMED') then
    if ja.payment_id is not null and ja.status = 'pago' then return 'ja aplicado'; end if;
    venc := coalesce((pg->>'dueDate')::date, current_date);
    select vence_em into ant from public.assinaturas where restaurante_id = rid for update;
    novo := greatest(coalesce(ant, now()), ((venc + interval '1 month')::date + time '23:59:59') at time zone 'America/Sao_Paulo');
    update public.assinaturas set status = 'ativo', vence_em = novo where restaurante_id = rid;
    insert into privado.asaas_pagamentos(payment_id, restaurante_id, valor, vencimento, forma, status, vence_antes, vence_depois)
    values (pid, rid, (pg->>'value')::numeric, venc, pg->>'billingType', 'pago', ant, novo)
    on conflict (payment_id) do update set status = 'pago', vence_antes = excluded.vence_antes, vence_depois = excluded.vence_depois, atualizado_em = now();
    return 'liberado';
  elsif ev in ('PAYMENT_REFUNDED','PAYMENT_CHARGEBACK_REQUESTED','PAYMENT_CHARGEBACK_DISPUTE','PAYMENT_DELETED') then
    if ja.payment_id is null or ja.status <> 'pago' then return 'nada a desfazer'; end if;
    -- só volta se ninguém mexeu no vencimento depois
    update public.assinaturas set vence_em = ja.vence_antes
      where restaurante_id = rid and vence_em = ja.vence_depois and ja.vence_antes is not null;
    update privado.asaas_pagamentos set status = 'estornado', atualizado_em = now() where payment_id = pid;
    return 'estornado';
  end if;
  return 'ok';
end $$;
revoke all on function public.asaas_evento(jsonb) from public, anon, authenticated;
grant execute on function public.asaas_evento(jsonb) to service_role;
