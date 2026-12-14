# 044 — Impressão direta pelo QZ Tray (aplicada em 14/12/2026)
- `qz_chave()` (só service_role) lê do Vault o segredo `qz_private_key`.
- Edge `qz-assinar`: assina (RSA SHA-512) os pedidos de impressão do painel; exige login de membro; limite por usuário.
- Certificado público: supabase/functions/qz-assinar/prato-qz.crt (vai no `override.crt` do QZ Tray do restaurante).
- A chave privada NÃO fica no repositório.
