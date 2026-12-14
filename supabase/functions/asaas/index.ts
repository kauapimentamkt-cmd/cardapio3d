// Cobrança do plano Pratô pelo Asaas (Pix e cartão).
// Chamada pelo painel com o login do restaurante (JWT) + cabeçalho x-gestao (área do responsável).
// A chave do Asaas fica só aqui (secret ASAAS_API_KEY) — nunca vai pro navegador.
import { createClient } from "npm:@supabase/supabase-js@2";

const API = "https://api.asaas.com/v3";
const ORIGENS = ["https://painelpratocardapio.com.br", "https://pratocardapio.com.br"];

function cors(req: Request) {
  const o = req.headers.get("origin") || "";
  return {
    "Access-Control-Allow-Origin": ORIGENS.includes(o) ? o : ORIGENS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-gestao",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
const json = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } });

async function asaas(path: string, init: RequestInit = {}) {
  const r = await fetch(API + path, {
    ...init,
    headers: {
      "access_token": Deno.env.get("ASAAS_API_KEY") ?? "",
      "Content-Type": "application/json",
      "User-Agent": "PratoCardapio/1.0",
      ...(init.headers || {}),
    },
  });
  const t = await r.text();
  let d: any = null;
  try { d = t ? JSON.parse(t) : null; } catch { d = { raw: t.slice(0, 300) }; }
  if (!r.ok) {
    const msg = d?.errors?.map((e: any) => e.description).join(" ") || `Asaas respondeu ${r.status}`;
    throw new Error(msg);
  }
  return d;
}

const so = (s: unknown) => String(s ?? "").replace(/\D/g, "");
function cpfOk(c: string) {
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  for (const n of [9, 10]) {
    let s = 0;
    for (let i = 0; i < n; i++) s += +c[i] * (n + 1 - i);
    if (((s * 10) % 11) % 10 !== +c[n]) return false;
  }
  return true;
}
function cnpjOk(c: string) {
  if (c.length !== 14 || /^(\d)\1+$/.test(c)) return false;
  const calc = (n: number) => {
    const p = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const s = p.reduce((a, w, i) => a + +c[i] * w, 0) % 11;
    return s < 2 ? 0 : 11 - s;
  };
  return calc(12) === +c[12] && calc(13) === +c[13];
}
const docOk = (d: string) => cpfOk(d) || cnpjOk(d);
const mascara = (d?: string | null) =>
  !d ? null : d.length === 11 ? `***.${d.slice(3, 6)}.***-${d.slice(9)}` : `**.${d.slice(2, 5)}.***/****-${d.slice(12)}`;

function hojeSP() {
  return new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
}
function proximoVenc(vence_em: string | null) {
  const h = hojeSP();
  if (!vence_em) return h;
  const v = new Date(new Date(vence_em).getTime() - 3 * 3600e3).toISOString().slice(0, 10);
  return v > h ? v : h;
}

async function situacao(ctx: any) {
  if (!ctx.subscription_id) {
    return { tem_assinatura: false, valor: ctx.valor, doc: mascara(ctx.doc), email: ctx.email || ctx.email_login, nome: ctx.nome_cobranca || ctx.nome };
  }
  const sub = await asaas(`/subscriptions/${ctx.subscription_id}`);
  // mantém o valor da assinatura igual ao valor do plano (o admin pode mudar no painel de admin)
  if (Number(sub.value) !== Number(ctx.valor)) {
    await asaas(`/subscriptions/${ctx.subscription_id}`, {
      method: "PUT",
      body: JSON.stringify({ value: Number(ctx.valor), updatePendingPayments: true }),
    });
  }
  const lista = await asaas(`/subscriptions/${ctx.subscription_id}/payments?limit=20`);
  const abertas = (lista?.data || [])
    .filter((p: any) => ["PENDING", "OVERDUE"].includes(p.status))
    .sort((a: any, b: any) => a.dueDate.localeCompare(b.dueDate));
  const pagas = (lista?.data || []).filter((p: any) => ["RECEIVED", "CONFIRMED", "RECEIVED_IN_CASH"].includes(p.status));
  let cobranca: any = null;
  // plano vencido e nenhuma cobrança aberta (ex.: a próxima da assinatura ainda não foi gerada):
  // gera uma cobrança avulsa pra pagar agora. O webhook reconhece pelo externalReference.
  const vencido = ctx.vence_em && new Date(ctx.vence_em).getTime() < Date.now();
  if (!abertas[0] && vencido && ctx.customer_id) {
    const av = await asaas(`/payments?customer=${ctx.customer_id}&externalReference=${ctx.restaurante_id}&status=PENDING&limit=10`);
    const pend = (av?.data || []).filter((p: any) => !p.subscription && !p.deleted);
    for (const x of pend.filter((x: any) => Number(x.value) !== Number(ctx.valor))) {
      try { await asaas(`/payments/${x.id}`, { method: "DELETE" }); } catch (_) { /* segue */ }
    }
    const p = pend.find((x: any) => Number(x.value) === Number(ctx.valor)) || await asaas("/payments", {
      method: "POST",
      body: JSON.stringify({
        customer: ctx.customer_id,
        billingType: sub.billingType === "CREDIT_CARD" ? "CREDIT_CARD" : "PIX",
        value: Number(ctx.valor),
        dueDate: hojeSP(),
        description: `Pratô Cardápio — plano mensal (${ctx.codigo || ctx.nome})`,
        externalReference: ctx.restaurante_id,
      }),
    });
    abertas.push(p);
  }
  // mudança de plano aguardando pagamento da diferença
  let troca: any = null;
  if (ctx.pend_plano) {
    troca = { plano: ctx.pend_plano, nome: ctx.pend_nome, valor: Number(ctx.pend_valor), dias: ctx.pend_dias, junto: !ctx.pend_payment };
    if (ctx.pend_payment) {
      try {
        const up = await asaas(`/payments/${ctx.pend_payment}`);
        if (["PENDING", "OVERDUE"].includes(up.status) && !up.deleted) abertas.unshift({ ...up, _troca: true });
        else troca = null;
      } catch (_) { troca = null; }
    }
  }
  if (abertas[0]) {
    const p = abertas[0];
    cobranca = { id: p.id, valor: p.value, vencimento: p.dueDate, status: p.status, forma: p.billingType, link: p.invoiceUrl, troca: !!p._troca };
    if (p.billingType === "PIX") {
      try {
        const q = await asaas(`/payments/${p.id}/pixQrCode`);
        cobranca.pix = { img: q.encodedImage, copia: q.payload, expira: q.expirationDate };
      } catch (_) { /* sem QR: o link da fatura continua funcionando */ }
    }
  }
  return {
    tem_assinatura: true,
    forma: sub.billingType,
    ativa: sub.status === "ACTIVE",
    valor: Number(ctx.valor),
    proximo: sub.nextDueDate,
    doc: mascara(ctx.doc),
    email: ctx.email,
    nome: ctx.nome_cobranca,
    cartao: sub.creditCard ? { final: sub.creditCard.creditCardNumber, bandeira: sub.creditCard.creditCardBrand } : null,
    cobranca,
    troca,
    ultima_paga: pagas[0] ? { valor: pagas[0].value, data: pagas[0].paymentDate || pagas[0].confirmedDate, forma: pagas[0].billingType } : null,
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { erro: "método não permitido" }, 405);
  if (!Deno.env.get("ASAAS_API_KEY")) return json(req, { erro: "Pagamento ainda não configurado. Fale com o suporte." }, 503);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const auth = req.headers.get("authorization") || "";
  const usuario = createClient(url, anon, {
    global: { headers: { Authorization: auth, "x-gestao": req.headers.get("x-gestao") || "" } },
    auth: { persistSession: false },
  });
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  let body: any = {};
  try { body = await req.json(); } catch { return json(req, { erro: "pedido inválido" }, 400); }
  const rid = String(body.restaurante || "");
  if (!/^[0-9a-f-]{36}$/.test(rid)) return json(req, { erro: "restaurante inválido" }, 400);

  // confere login, vínculo com o restaurante e a senha do responsável
  const { data: ctx, error } = await usuario.rpc("asaas_contexto", { p_rid: rid });
  if (error || !ctx) {
    const trancado = /trancada/.test(error?.message || "");
    return json(req, { erro: trancado ? "Destrave a área do responsável para pagar o plano." : "Sem acesso a este restaurante.", trancado }, 403);
  }

  try {
    if (body.acao === "ver") return json(req, await situacao(ctx));

    if (body.acao === "assinar") {
      const forma = body.forma === "CREDIT_CARD" ? "CREDIT_CARD" : body.forma === "PIX" ? "PIX" : null;
      if (!forma) return json(req, { erro: "Escolha Pix ou cartão." }, 400);
      const doc = so(body.doc) || ctx.doc || "";
      if (!docOk(doc)) return json(req, { erro: "CPF ou CNPJ inválido." }, 400);
      const nome = String(body.nome || ctx.nome_cobranca || ctx.nome || "").trim().slice(0, 100);
      if (nome.length < 3) return json(req, { erro: "Informe o nome ou a razão social." }, 400);
      const email = String(body.email || ctx.email || ctx.email_login || "").trim().slice(0, 120);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(req, { erro: "E-mail inválido." }, 400);

      let customer = ctx.customer_id;
      const dadosCliente = { name: nome, cpfCnpj: doc, email, externalReference: rid, notificationDisabled: false };
      if (!customer) {
        // evita cliente duplicado se uma tentativa anterior criou o cliente e caiu antes de salvar
        const achou = await asaas(`/customers?externalReference=${rid}&limit=1`);
        customer = achou?.data?.[0]?.id || (await asaas("/customers", { method: "POST", body: JSON.stringify(dadosCliente) })).id;
      } else if (doc !== ctx.doc || email !== ctx.email || nome !== ctx.nome_cobranca) {
        await asaas(`/customers/${customer}`, { method: "PUT", body: JSON.stringify(dadosCliente) });
      }
      await admin.rpc("asaas_salvar", { p_rid: rid, p_customer: customer, p_subscription: null, p_forma: null, p_doc: doc, p_email: email, p_nome: nome });

      let sub = ctx.subscription_id;
      if (!sub) {
        const achou = await asaas(`/subscriptions?externalReference=${rid}&status=ACTIVE&limit=1`);
        sub = achou?.data?.[0]?.id;
      }
      if (!sub) {
        const s = await asaas("/subscriptions", {
          method: "POST",
          body: JSON.stringify({
            customer,
            billingType: forma,
            value: Number(ctx.valor),
            nextDueDate: proximoVenc(ctx.vence_em),
            cycle: "MONTHLY",
            description: `Pratô Cardápio — plano mensal (${ctx.codigo || ctx.nome})`,
            externalReference: rid,
          }),
        });
        sub = s.id;
      } else {
        await asaas(`/subscriptions/${sub}`, {
          method: "PUT",
          body: JSON.stringify({ billingType: forma, value: Number(ctx.valor), updatePendingPayments: true }),
        });
      }
      await admin.rpc("asaas_salvar", { p_rid: rid, p_customer: customer, p_subscription: sub, p_forma: forma, p_doc: doc, p_email: email, p_nome: nome });
      return json(req, await situacao({ ...ctx, customer_id: customer, subscription_id: sub, forma, doc, email, nome_cobranca: nome }));
    }


    if (body.acao === "upgrade" || body.acao === "cancelar_troca") {
      if (!ctx.subscription_id || !ctx.customer_id) return json(req, { erro: "Faça a assinatura primeiro.", sem_assinatura: true }, 400);
      // desfaz uma mudança pendente anterior (cobrança avulsa ou valor da mensalidade)
      if (ctx.pend_payment) { try { await asaas(`/payments/${ctx.pend_payment}`, { method: "DELETE" }); } catch (_) { /* já paga ou apagada */ } }
      const base = { ...ctx, pend_plano: null, pend_nome: null, pend_valor: null, pend_payment: null, pend_dias: null, valor: Number(ctx.valor_atual) };
      if (body.acao === "cancelar_troca") {
        await admin.rpc("asaas_pendente", { p_rid: rid, p_plano: null, p_valor: null, p_payment: null, p_dias: null });
        return json(req, await situacao(base));
      }
      const { data: pl } = await admin.from("planos").select("id,nome,valor,ordem,ativo").eq("id", String(body.plano || "")).maybeSingle();
      const { data: at } = await admin.from("planos").select("id,nome,valor,ordem").eq("id", ctx.plano).maybeSingle();
      if (!pl?.ativo) return json(req, { erro: "Plano inválido." }, 400);
      if (at && pl.ordem <= at.ordem) return json(req, { erro: "Esse plano não é maior que o atual." }, 400);
      const nome = pl.nome[0] + pl.nome.slice(1).toLowerCase();
      const vence = ctx.vence_em ? new Date(ctx.vence_em).getTime() : 0;
      if (!vence || vence < Date.now()) {
        // plano vencido: a mensalidade em aberto já passa a ser do plano novo; libera quando pagar
        await admin.rpc("asaas_pendente", { p_rid: rid, p_plano: pl.id, p_valor: Number(pl.valor), p_payment: null, p_dias: null });
        await asaas(`/subscriptions/${ctx.subscription_id}`, { method: "PUT", body: JSON.stringify({ value: Number(pl.valor), updatePendingPayments: true }) });
        return json(req, await situacao({ ...base, valor: Number(pl.valor), pend_plano: pl.id, pend_nome: pl.nome, pend_valor: Number(pl.valor) }));
      }
      // em dia: cobra só a diferença proporcional aos dias que faltam até o vencimento
      const dias = Math.min(31, Math.max(1, Math.ceil((vence - Date.now()) / 864e5)));
      const valor = Math.max(5, Math.round((Number(pl.valor) - Number(ctx.valor_atual)) * dias / 30 * 100) / 100);
      const p = await asaas("/payments", {
        method: "POST",
        body: JSON.stringify({
          customer: ctx.customer_id,
          billingType: ctx.forma === "CREDIT_CARD" ? "CREDIT_CARD" : "PIX",
          value: valor,
          dueDate: hojeSP(),
          description: `Pratô Cardápio — mudança para o plano ${nome} (diferença de ${dias} dias até o vencimento)`,
          externalReference: `upg:${rid}:${pl.id}`,
        }),
      });
      await admin.rpc("asaas_pendente", { p_rid: rid, p_plano: pl.id, p_valor: valor, p_payment: p.id, p_dias: dias });
      return json(req, await situacao({ ...base, pend_plano: pl.id, pend_nome: pl.nome, pend_valor: valor, pend_payment: p.id, pend_dias: dias }));
    }
    return json(req, { erro: "ação desconhecida" }, 400);
  } catch (e) {
    console.error("asaas:", (e as Error).message);
    return json(req, { erro: "Não foi possível falar com o Asaas agora: " + (e as Error).message }, 502);
  }
});
