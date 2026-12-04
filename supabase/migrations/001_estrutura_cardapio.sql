-- Estrutura do Cardápio 3D (estado final das migrations 001 + 002 aplicadas no Supabase)
create table public.restaurantes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  nome text not null, descricao text default '', horario text default '', endereco text default '',
  whatsapp text default '', instagram text default '', pagamento text default 'Pix, cartões e dinheiro',
  aviso_rodape text default '', taxa_servico numeric(5,2) default 10, aberto boolean not null default true,
  logo_url text, banner_url text, cor_destaque text default '#d9480f' check (cor_destaque ~ '^#[0-9a-fA-F]{6}$'),
  ativo boolean not null default true, criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now()
);
create table public.membros (
  restaurante_id uuid not null references public.restaurantes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  papel text not null default 'gestor' check (papel in ('dono','gestor')),
  criado_em timestamptz not null default now(), primary key (restaurante_id, user_id)
);
create table public.cardapios (
  id uuid primary key default gen_random_uuid(),
  restaurante_id uuid not null references public.restaurantes(id) on delete cascade,
  nome text not null, ordem int not null default 0, ativo boolean not null default true
);
create table public.categorias (
  id uuid primary key default gen_random_uuid(),
  restaurante_id uuid not null references public.restaurantes(id) on delete cascade,
  cardapio_id uuid not null references public.cardapios(id) on delete cascade,
  nome text not null, subgrupos text[] not null default '{}', ordem int not null default 0
);
create table public.itens (
  id uuid primary key default gen_random_uuid(),
  restaurante_id uuid not null references public.restaurantes(id) on delete cascade,
  categoria_id uuid not null references public.categorias(id) on delete cascade,
  nome text not null, descricao text default '', preco numeric(10,2) not null default 0 check (preco >= 0),
  subgrupo text, foto_principal text, fotos text[] not null default '{}', modelo_3d text, giro jsonb,
  caracteristicas text[] not null default '{}', alergenicos text[] not null default '{}',
  disponivel boolean not null default true, ordem int not null default 0,
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now()
);
create index on public.cardapios(restaurante_id, ordem);
create index on public.categorias(cardapio_id, ordem);
create index on public.categorias(restaurante_id);
create index on public.itens(categoria_id, ordem);
create index on public.itens(restaurante_id);
create index on public.membros(user_id);

create or replace function public.checa_mesmo_restaurante() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_table_name = 'categorias' then
    if (select restaurante_id from public.cardapios where id = new.cardapio_id) is distinct from new.restaurante_id then raise exception 'cardápio de outro restaurante'; end if;
  elsif tg_table_name = 'itens' then
    if (select restaurante_id from public.categorias where id = new.categoria_id) is distinct from new.restaurante_id then raise exception 'categoria de outro restaurante'; end if;
  end if;
  return new;
end $$;
create trigger t_cat_rest before insert or update on public.categorias for each row execute function public.checa_mesmo_restaurante();
create trigger t_item_rest before insert or update on public.itens for each row execute function public.checa_mesmo_restaurante();
create or replace function public.toca_atualizado() returns trigger language plpgsql set search_path = '' as $$ begin new.atualizado_em = now(); return new; end $$;
create trigger t_rest_upd before update on public.restaurantes for each row execute function public.toca_atualizado();
create trigger t_item_upd before update on public.itens for each row execute function public.toca_atualizado();

create schema if not exists privado;
revoke all on schema privado from public;
grant usage on schema privado to anon, authenticated;
create or replace function privado.e_membro(rid uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membros m where m.restaurante_id = rid and m.user_id = (select auth.uid()));
$$;
revoke all on function privado.e_membro(uuid) from public;
grant execute on function privado.e_membro(uuid) to anon, authenticated;

alter table public.restaurantes enable row level security;
alter table public.membros enable row level security;
alter table public.cardapios enable row level security;
alter table public.categorias enable row level security;
alter table public.itens enable row level security;

create policy rest_ler on public.restaurantes for select to anon, authenticated using (ativo or privado.e_membro(id));
create policy rest_editar on public.restaurantes for update to authenticated using (privado.e_membro(id)) with check (privado.e_membro(id));
create policy memb_ler on public.membros for select to authenticated using (user_id = (select auth.uid()));
create policy card_ler on public.cardapios for select to anon, authenticated using (exists (select 1 from public.restaurantes r where r.id = restaurante_id and (r.ativo or privado.e_membro(r.id))));
create policy card_ins on public.cardapios for insert to authenticated with check (privado.e_membro(restaurante_id));
create policy card_upd on public.cardapios for update to authenticated using (privado.e_membro(restaurante_id)) with check (privado.e_membro(restaurante_id));
create policy card_del on public.cardapios for delete to authenticated using (privado.e_membro(restaurante_id));
create policy cat_ler on public.categorias for select to anon, authenticated using (exists (select 1 from public.restaurantes r where r.id = restaurante_id and (r.ativo or privado.e_membro(r.id))));
create policy cat_ins on public.categorias for insert to authenticated with check (privado.e_membro(restaurante_id));
create policy cat_upd on public.categorias for update to authenticated using (privado.e_membro(restaurante_id)) with check (privado.e_membro(restaurante_id));
create policy cat_del on public.categorias for delete to authenticated using (privado.e_membro(restaurante_id));
create policy item_ler on public.itens for select to anon, authenticated using (exists (select 1 from public.restaurantes r where r.id = restaurante_id and (r.ativo or privado.e_membro(r.id))));
create policy item_ins on public.itens for insert to authenticated with check (privado.e_membro(restaurante_id));
create policy item_upd on public.itens for update to authenticated using (privado.e_membro(restaurante_id)) with check (privado.e_membro(restaurante_id));
create policy item_del on public.itens for delete to authenticated using (privado.e_membro(restaurante_id));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('midia','midia', true, 15728640, array['image/jpeg','image/png','image/webp','model/gltf-binary','application/octet-stream'])
on conflict (id) do nothing;
create policy midia_ins on storage.objects for insert to authenticated with check (bucket_id = 'midia' and privado.e_membro(((storage.foldername(name))[1])::uuid));
create policy midia_upd on storage.objects for update to authenticated using (bucket_id = 'midia' and privado.e_membro(((storage.foldername(name))[1])::uuid));
create policy midia_del on storage.objects for delete to authenticated using (bucket_id = 'midia' and privado.e_membro(((storage.foldername(name))[1])::uuid));

-- 003/004: cadastro sozinho — o dono logado cria o próprio restaurante e já vira "dono"
create or replace function public.criar_restaurante(p_nome text, p_whatsapp text default '')
returns table(id uuid, slug text)
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  base text; s text; n int := 1; rid uuid; w text;
begin
  if uid is null then raise exception 'faça login primeiro'; end if;
  if coalesce(trim(p_nome),'') = '' or length(p_nome) > 80 then raise exception 'nome inválido'; end if;
  if exists (select 1 from public.membros m where m.user_id = uid) then raise exception 'sua conta já tem um restaurante'; end if;
  base := lower(trim(p_nome));
  base := translate(base,'áàâãäéèêëíìîïóòôõöúùûüçñ','aaaaaeeeeiiiiooooouuuucn');
  base := trim(both '-' from regexp_replace(base,'[^a-z0-9]+','-','g'));
  if length(base) < 2 then base := 'restaurante'; end if;
  base := left(base,50); s := base;
  while exists (select 1 from public.restaurantes r where r.slug = s) loop n := n + 1; s := base || '-' || n; end loop;
  w := regexp_replace(coalesce(p_whatsapp,''),'\D','','g');
  if length(w) between 10 and 11 then w := '55' || w; end if;
  insert into public.restaurantes(slug,nome,whatsapp,descricao,aviso_rodape)
  values (s, trim(p_nome), w, 'Veja nossos pratos e faça seu pedido.', 'Imagens meramente ilustrativas.')
  returning restaurantes.id into rid;
  insert into public.membros(restaurante_id,user_id,papel) values (rid, uid, 'dono');
  with c as (insert into public.cardapios(restaurante_id,nome,ordem) values (rid,'Menu principal',0) returning cardapios.id)
  insert into public.categorias(restaurante_id,cardapio_id,nome,ordem) select rid, c.id, 'Destaques', 0 from c;
  return query select rid, s;
end $$;
revoke all on function public.criar_restaurante(text,text) from public, anon;
grant execute on function public.criar_restaurante(text,text) to authenticated;

-- 005: paleta de 4 cores do restaurante
alter table public.restaurantes
  add column cor_primaria text not null default '#1c1917' check (cor_primaria ~ '^#[0-9a-fA-F]{6}$'),
  add column cor_fundo text not null default '#ffffff' check (cor_fundo ~ '^#[0-9a-fA-F]{6}$'),
  add column cor_texto text not null default '#1c1917' check (cor_texto ~ '^#[0-9a-fA-F]{6}$');
alter table public.restaurantes alter column cor_destaque set not null;
