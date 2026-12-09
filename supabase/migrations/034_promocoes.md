# 034 — Promoções (aplicada em 09/12/2026)
- `itens.promo_tipo` ('desconto' % | 'preco' de/por), `promo_valor`, `promo_ate` (opcional), `promo_selo` (oferta/dia/relampago/especial).
- `restaurantes.promo_popup`: janela de promoções ao abrir o cardápio (padrão ligado).
- `privado.preco_atual(item)`: preço com promoção ativa; `fazer_pedido` e `fazer_entrega` cobram esse preço.
- Pedrô (função garcom) informa o preço promocional.
