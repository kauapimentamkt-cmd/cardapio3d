# 006/007 — Assinaturas, teste grátis, tolerância e bloqueio

Aplicadas no projeto Supabase `cardapio3d` em 04/12/2026 (ver Database → Migrations no Supabase para o SQL completo).

- `public.assinaturas` (1 por restaurante): status `teste | ativo | bloqueado | cancelado`, `valor_mensal` (padrão R$ 350), `vence_em`.
  O dono só **lê** a própria assinatura; ninguém altera pelo app.
- `privado.liberado(rid)`: status teste/ativo **e** agora < vence_em + 3 dias de tolerância.
- Leitura pública de cardápios/categorias/itens exige plano liberado; toda edição (inclusive upload de mídia) também.
- `public.cardapio_disponivel(slug)`: o cardápio público só pergunta se está no ar (sem expor dados do plano).
- `criar_restaurante` já cria a assinatura com 7 dias de teste.
- Admin (`privado.admins`): `public.admin_restaurantes()`, `public.admin_plano(rid, acao, dias, valor, obs)`
  com ações `pago`, `dias`, `bloquear`, `desbloquear`, `cancelar`, `valor`; `public.sou_admin()`.

## 015_codigo_restaurante
- `restaurantes.codigo` (ex.: `PRT-1001`), gerado automaticamente pela sequência `privado.restaurante_codigo_seq` no cadastro, único e imutável (trigger `codigo_fixo`).
- Aparece em "Meu plano" no painel do restaurante e no Admin (busca por código). `admin_restaurantes()` passou a devolver `codigo`.
- Para mudar o valor de um restaurante: Admin → botão "Valor", ou `admin_plano(<id>, 'valor', p_valor => 290)`.
