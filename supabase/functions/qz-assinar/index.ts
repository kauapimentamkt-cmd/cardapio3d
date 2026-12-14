// Assina os pedidos de impressão do painel para o QZ Tray imprimir direto (sem a janela do Chrome).
// A chave privada fica no servidor: secret QZ_PRIVATE_KEY ou Vault (qz_private_key). Nunca vai pro navegador.
import { createClient } from "npm:@supabase/supabase-js@2";

const ORIGENS = ["https://painelpratocardapio.com.br", "https://pratocardapio.com.br"];
const cors = (req: Request) => {
  const o = req.headers.get("origin") || "";
  return {
    "Access-Control-Allow-Origin": ORIGENS.includes(o) ? o : ORIGENS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
};
const json = (req: Request, b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors(req), "Content-Type": "application/json" } });

let chave: CryptoKey | null = null;
async function pegaChave(admin: any) {
  if (chave) return chave;
  let pem = Deno.env.get("QZ_PRIVATE_KEY") || "";
  if (!pem) { const { data } = await admin.rpc("qz_chave"); pem = data || ""; }
  if (!pem.includes("PRIVATE KEY")) throw new Error("chave de impressão não configurada");
  const b64 = pem.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  chave = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-512" }, false, ["sign"]);
  return chave;
}

// limite simples por usuário (por instância): 120 assinaturas por minuto
const uso = new Map<string, number[]>();

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { erro: "método não permitido" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const usuario = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("authorization") || "" } }, auth: { persistSession: false },
  });
  const { data: u } = await usuario.auth.getUser();
  if (!u?.user) return json(req, { erro: "faça login" }, 401);
  // só quem é membro de algum restaurante
  const { data: m } = await usuario.from("membros").select("restaurante_id").eq("user_id", u.user.id).limit(1);
  if (!m?.length) return json(req, { erro: "sem restaurante" }, 403);
  const agora = Date.now(), lista = (uso.get(u.user.id) || []).filter((t) => agora - t < 60000);
  if (lista.length >= 120) return json(req, { erro: "muitas impressões seguidas" }, 429);
  lista.push(agora); uso.set(u.user.id, lista);
  let body: any = {};
  try { body = await req.json(); } catch { return json(req, { erro: "pedido inválido" }, 400); }
  const texto = String(body.assinar || "");
  if (!texto || texto.length > 4096) return json(req, { erro: "pedido inválido" }, 400);
  try {
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const k = await pegaChave(admin);
    const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", k, new TextEncoder().encode(texto)));
    let s = ""; sig.forEach((b) => s += String.fromCharCode(b));
    return json(req, { assinatura: btoa(s) });
  } catch (e) {
    return json(req, { erro: (e as Error).message }, 503);
  }
});
