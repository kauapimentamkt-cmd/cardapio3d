# 041 — Mesa digitada (sem QR): cliente acompanha só o próprio pedido (aplicada em 14/12/2026)
- `meu_pedido_mesa(p_pedido)`: status, itens e total do próprio pedido + se a conta da mesa já fechou (sem dados da mesa).
- `fazer_pedido` devolve `pedido_id` também sem QR (a comanda continua escondida).
- `avisa_cliente`: conta fechada avisa os pedidos sem QR daquela comanda (`ped:<id>`).
- Cardápio: barra "Meu pedido · Mesa X" + tela com status; some quando a conta fecha. Chamar garçom e pedir a conta seguem exigindo o QR.
