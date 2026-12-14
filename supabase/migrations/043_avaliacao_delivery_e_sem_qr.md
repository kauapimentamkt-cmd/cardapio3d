# 043 — Avaliação também no delivery e na mesa digitada (aplicada em 14/12/2026)
- `avaliacoes`: comanda_id e ambiente opcionais; novas colunas pedido_id (único), entrega, tipo ('salao'|'delivery').
- `avaliar_pedido(pedido, atendimento, comida, terceira, comentario)`: delivery entregue (até 48 h) → Comida/Atendimento/Entrega;
  pedido de mesa digitada → avalia a conta da mesa depois que fecha (até 24 h), uma vez por conta.
- `meu_pedido_mesa` e `acompanhar_pedido` devolvem `avaliada`; `nota_restaurante` junta salão + delivery (ambiente e entrega separados).
- Cardápio: convite para avaliar quando o delivery é entregue (e botão "Avaliar o pedido"); mesa digitada avalia ao fechar a conta.
- Painel: aba Avaliações aparece também para restaurantes só de delivery; mostra "Delivery" e a nota de Entrega.
