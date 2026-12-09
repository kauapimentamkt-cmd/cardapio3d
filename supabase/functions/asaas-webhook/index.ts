// Recebe os avisos do Asaas (pagamento recebido, estorno...) e libera o plano sozinho.
// Publicada sem JWT: a proteção é o token que você cadastra no webhook do Asaas
// (cabeçalho asaas-access-token), guardado no secret ASAAS_WEBHOOK_TOKEN.
import { createClient } from "npm:@supabase/supabase-js@2";

function igual(a: string, b: string) {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  if (x.length !== y.length) return false;
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok");
  const esperado = Deno.env.get("ASAAS_WEBHOOK_TOKEN") || "";
  const veio = req.headers.get("asaas-access-token") || "";
  if (esperado.length < 16 || !igual(veio, esperado)) return new Response("não autorizado", { status: 401 });

  let ev: any;
  try { ev = await req.json(); } catch { return new Response("ignorado"); }

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const { data, error } = await db.rpc("asaas_evento", { p: ev });
  if (error) {
    // 500 faz o Asaas tentar de novo mais tarde
    console.error("asaas-webhook:", ev?.event, error.message);
    return new Response("erro", { status: 500 });
  }
  console.log("asaas-webhook:", ev?.event, ev?.payment?.id, data);
  return new Response(JSON.stringify({ ok: true, resultado: data }), { headers: { "Content-Type": "application/json" } });
});
