# 040 — Aviso instantâneo no celular do cliente (aplicada em 14/12/2026)
- Gatilho `privado.avisa_cliente()` em `comandas` (status / conta pedida) e `pedidos` (novo / status).
- Manda `realtime.send(..., 'mudou', 'mesa:<comanda>' | 'ped:<pedido>', false)` — canal público, sem dados;
  o cardápio só recarrega a mesa/pedido pelas funções que já existem. Falha no aviso nunca trava a operação.
- Cardápio: WebSocket do Realtime (rtLiga) + checagem a cada 10 s como reserva.
