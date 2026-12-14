# 039 — Subir de plano só depois do pagamento (aplicada em 14/12/2026)
- `privado.plano_pendente` (restaurante, plano, valor, payment_id, dias).
- `trocar_plano`: com assinatura ativa, só permite descer de plano (ou trocar livremente durante o teste, sem assinatura).
- Edge `asaas` v5: ações `upgrade` (em dia: cobrança avulsa da diferença proporcional aos dias até o vencimento,
  externalReference `upg:<rid>:<plano>`; vencido: a mensalidade em aberto passa a ter o valor do plano novo) e `cancelar_troca`.
- `asaas_evento`: `upg:` pago → aplica o plano novo sem mexer no vencimento; mensalidade paga com mudança pendente → aplica junto.
  Estorno devolve o plano anterior (`asaas_pagamentos.plano_antes/plano_depois`).
- `asaas_pendente(...)` só para service_role.
