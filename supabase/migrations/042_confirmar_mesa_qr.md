# 042 — Confirmar a mesa pelo QR depois do pedido (aplicada em 14/12/2026)
- `confirmar_mesa_qr(slug, pedidos[], mesa, chave)`: confere a chave do QR, exige que o pedido seja daquela mesa
  (senão: "mesa diferente: X"), tira o `sem_qr` dos pedidos e devolve a comanda → o celular passa a ter Minha mesa, garçom e conta.
- Cardápio: botão "Escanear QR para confirmar sua mesa" no canto da tela "Meu pedido".
