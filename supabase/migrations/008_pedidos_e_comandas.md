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

## 011/012 — Delivery completo
- `restaurantes.entrega_config` (jsonb): retirada, taxa fixa ou por bairro, bairros atendidos, pedido mínimo, grátis acima de, tempo mín/máx, formas de pagamento.
- `pedidos`: número, modo (entrega/retirada), telefone, CEP, bairro, referência, pagamento, troco, observação, subtotal, taxa, total; status ganha `saiu` e `pronto`.
- `public.fazer_entrega(slug, itens, dados)`: valida aberto, modalidade, retirada, nome, WhatsApp, pagamento aceito, mínimo, bairro atendido, troco ≥ total; calcula taxa e total no servidor.
- `public.acompanhar_pedido(pedido)`: status e resumo do pedido para o cliente (até 24 h).
- `fazer_pedido` passa a aceitar só pedidos de mesa.

## 013_pix_delivery
- `pedidos.pago_em` (timestamptz): quando o restaurante confirma que o Pix caiu.
- `entrega_config.pix` = `{tipo, chave, nome, cidade}` — chave Pix pública do restaurante para o delivery.
- `acompanhar_pedido` passa a devolver `pago_em` e `pix`; o cardápio gera o BR Code (QR + copia e cola) com o valor do pedido via `pix.js` (padrão EMV do Banco Central, CRC16 conferido com o exemplo oficial).

## 014_tempo_real_pedidos
- `pedidos` e `comandas` entram na publicação `supabase_realtime`. O painel assina as mudanças do próprio restaurante (filtro `restaurante_id`), e o RLS de leitura (`ped_ler`, `com_ler`) garante que cada restaurante só recebe os seus pedidos. Consulta de reserva a cada 10 s só quando a conexão ao vivo cai, e a cada 60 s por segurança.
