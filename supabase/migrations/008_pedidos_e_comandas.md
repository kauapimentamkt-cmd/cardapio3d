# 008 — Pedidos, comandas por mesa e dados da conta

Aplicada no projeto Supabase `cardapio3d` em 04/12/2026.

- `restaurantes`: `razao_social`, `cnpj` (14 dígitos) — aparecem na conta e servirão para a NFC-e.
- `comandas` (conta da mesa): `numero` sequencial por restaurante, `mesa`, `status` aberta/fechada/cancelada,
  `conta_pedida_em`, `taxa_servico_pct`, `desconto`, `forma_pagamento`, `total`. Só uma comanda aberta por mesa.
- `pedidos` (mesa ou entrega) e `pedido_itens` (nome e preço copiados do cardápio no momento do pedido).
- RLS: só a equipe do restaurante lê/atualiza. O cliente não lê nada.
- `public.fazer_pedido(slug, tipo, itens, mesa, nome, endereco)`: preço vem do banco, só itens disponíveis,
  restaurante com plano liberado, até 40 linhas, limite de 30 pedidos/minuto por restaurante.
- `public.pedir_conta(slug, mesa)`: marca a comanda aberta da mesa como "pediu a conta".

## 009 — Minha mesa
- `fazer_pedido` devolve também `comanda` (código da comanda).
- `public.minha_mesa(comanda)`: o cliente vê os pedidos, status e subtotal só da comanda cujo código recebeu (aberta ou fechada há até 6 h).
- `public.pedir_conta_comanda(comanda)`: pede a conta pela própria comanda.

## 010 — Modalidade do restaurante
- `restaurantes.modalidade`: `salao` | `delivery` | `ambos` (padrão `ambos`).
- `criar_restaurante(nome, whatsapp, modalidade)` — escolhida no primeiro acesso.
- `fazer_pedido` recusa pedido de mesa em restaurante só delivery e entrega em restaurante só salão.
