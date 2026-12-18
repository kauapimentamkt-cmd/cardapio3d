// Importação única do cardápio do Cardápio Web (Sabor dos Reis Burger) para o Pratô (PRT-1003).
// Temporária: desativar depois de rodar.
import { createClient } from "npm:@supabase/supabase-js@2";

const TOKEN = "c9c5bd1eafe745332f9758f905bce17e";
const RID = "4d664d58-13ff-4c88-bd2f-89493d0ca58e";
const CW = "hamburgueria_sabor_dos_reis";
const API = "https://integracao.cardapioweb.com/api/menu/company/";
const HDR = { company: CW, Accept: "application/json", Origin: "https://app.cardapioweb.com", Referer: "https://app.cardapioweb.com/" };

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const brl = (v: number) => "R$ " + v.toFixed(2).replace(".", ",");
const cap = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

async function sobe(url: string, pasta: string, nome: string): Promise<string | null> {
  if (!url) return null;
  for (let t = 0; t < 3; t++) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error("http " + r.status);
      const tipo = r.headers.get("content-type") || "image/jpeg";
      const ext = /png/.test(tipo) ? "png" : /webp/.test(tipo) ? "webp" : "jpg";
      const path = `${RID}/${pasta}/cw-${nome}.${ext}`;
      const { error } = await sb.storage.from("midia").upload(path, new Uint8Array(await r.arrayBuffer()), { contentType: tipo, cacheControl: "31536000", upsert: true });
      if (error) throw error;
      return sb.storage.from("midia").getPublicUrl(path).data.publicUrl;
    } catch (_e) { await new Promise((ok) => setTimeout(ok, 400)); }
  }
  return null;
}

async function emLotes<T, R>(xs: T[], n: number, f: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < xs.length; i += n) out.push(...await Promise.all(xs.slice(i, i + n).map(f)));
  return out;
}

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const r = await rota(req);
  for (const [k, v] of Object.entries(CORS)) r.headers.set(k, v);
  return r;
});
async function rota(req: Request): Promise<Response> {
  const b = await req.json().catch(() => ({}));
  if (b.token !== TOKEN) return new Response("nao", { status: 403 });
  const cats = await fetch(API + "categories?only_available_for=delivery&origin=catalogo", { headers: HDR }).then((r) => r.json());
  const pr = await fetch(API + `profile?company=${CW}&hostname=app.cardapioweb.com`, { headers: HDR }).then((r) => r.json());
  if (!Array.isArray(cats)) return Response.json({ erro: "catalogo", cats });
  if (b.acao === "testa") return Response.json({ cats: cats.map((c: any) => [c.name, c.items.length]), nome: pr.name });

  const rel: string[] = [];
  // 1. limpa o conteúdo de teste da conta
  const { data: velhas } = await sb.from("categorias").select("id").eq("restaurante_id", RID);
  for (const v of velhas || []) {
    await sb.from("itens").delete().eq("categoria_id", v.id);
    const { error } = await sb.from("categorias").delete().eq("id", v.id);
    if (error) rel.push("nao apagou categoria velha: " + error.message);
  }
  let { data: card } = await sb.from("cardapios").select("id").eq("restaurante_id", RID).order("ordem").limit(1).maybeSingle();
  if (!card) card = (await sb.from("cardapios").insert({ restaurante_id: RID, nome: "Cardápio", ordem: 0 }).select("id").single()).data;
  await sb.from("cardapios").update({ nome: "Cardápio", ativo: true }).eq("id", card!.id);

  // 2. restaurante
  const logo = await sobe(pr.logo, "logo", "logo");
  const banner = await sobe(pr.image, "banner", "banner");
  const { data: rest } = await sb.from("restaurantes").select("entrega_config").eq("id", RID).single();
  const upd: Record<string, unknown> = {
    nome: pr.name, slug: "sabordosreis", descricao: String(pr.description || "").replace(/\s*\r?\n\s*/g, " ").replace(/\s+,/g, ",").trim(),
    endereco: [pr.street && `${pr.street}, ${pr.address_number}`, pr.neighborhood, `${pr.city}/${pr.state}`].filter(Boolean).join(" · "),
    whatsapp: pr.order_whatsapp || "", instagram: pr.instagram || "", horario: "Sexta e sábado, das 18h às 23h59",
    pagamento: "Pix, cartão de crédito, débito e dinheiro", cnpj: pr.cnpj || null,
    cor_primaria: "#080808", cor_destaque: "#080808", cor_fundo: "#ffffff", cor_texto: "#1a1a1a",
    entrega_config: { ...(rest?.entrega_config || {}), minimo: +pr.minimum_order_value || 0 },
  };
  if (logo) upd.logo_url = logo; else rel.push("logo nao subiu");
  if (banner) upd.banner_url = banner; else rel.push("banner nao subiu");
  const { error: eR } = await sb.from("restaurantes").update(upd).eq("id", RID);
  if (eR) rel.push("restaurante: " + eR.message);

  // 3. categorias e itens
  let nItens = 0, nFotos = 0;
  const pagos: string[] = [];
  for (const [ci, c] of [...cats].sort((a: any, z: any) => a.position - z.position).entries()) {
    const { data: cat, error: eC } = await sb.from("categorias").insert({ restaurante_id: RID, cardapio_id: card!.id, nome: c.name, ordem: ci }).select("id").single();
    if (eC) { rel.push("categoria " + c.name + ": " + eC.message); continue; }
    const its = [...c.items].sort((a: any, z: any) => a.position - z.position);
    const linhas = await emLotes(its, 6, async (i: any) => {
      let preco = +i.price || 0;
      const extras: string[] = [];
      for (const g of i.add_ons || []) {
        const subs = (g.subitems || []).filter((s: any) => s.status === "ACTIVE");
        if (!subs.length) continue;
        const temPreco = subs.some((s: any) => +s.price > 0);
        if (g.minimum_quantity >= 1 && g.maximum_quantity === 1 && temPreco) {
          const min = Math.min(...subs.map((s: any) => +s.price));
          if (preco === 0) {
            preco = min;
            const outros = subs.filter((s: any) => +s.price !== min || subs.length === 1);
            const base = subs.find((s: any) => +s.price === min);
            extras.push(`${cap(g.name).replace(/^escolha (a )?(sua|seu) /, "").replace(/^./, (x: string) => x.toUpperCase())}: ${cap(base.name)}` + (outros.length ? ` (${outros.map((s: any) => `${cap(s.name)} ${brl(preco - min + +s.price)}`).join(", ")})` : ""));
          } else extras.push(`${cap(g.name)}: ${subs.map((s: any) => cap(s.name) + (+s.price ? ` +${brl(+s.price)}` : "")).join(", ")}`);
        } else if (!temPreco) {
          const nm = cap(g.name).replace(/^./, (x: string) => x.toUpperCase());
          extras.push(`${nm}${g.maximum_quantity > 1 ? ` (até ${g.maximum_quantity})` : ""}: ${subs.map((s: any) => cap(s.name).replace(/^cobertura\s+/, "")).join(", ")}`);
        } else pagos.push(`${i.name}: ${g.name} (${subs.map((s: any) => `${cap(s.name)} +${s.price}`).join(", ")})`);
      }
      const desc = [String(i.description || "").trim(), ...extras].filter(Boolean).join("\n");
      const fotos: string[] = [];
      const p = await sobe(i.image_url, "itens", String(i.id));
      if (p) fotos.push(p);
      for (const [k, x] of (i.extra_images || []).entries()) { const u = await sobe(x.image_url || x.url || x, "itens", `${i.id}-${k + 1}`); if (u) fotos.push(u); }
      nFotos += fotos.length;
      const pp = i.promotional_price_active && +i.promotional_price > 0 && +i.promotional_price < preco ? +i.promotional_price : null;
      return {
        restaurante_id: RID, categoria_id: cat!.id, nome: i.name.trim(), descricao: desc, preco,
        foto_principal: fotos[0] || null, fotos, disponivel: i.status === "ACTIVE", ordem: i.position ?? 0,
        promo_tipo: pp ? "preco" : null, promo_valor: pp,
      };
    });
    const { error: eI } = await sb.from("itens").insert(linhas);
    if (eI) rel.push("itens de " + c.name + ": " + eI.message); else nItens += linhas.length;
  }
  return Response.json({ ok: true, categorias: cats.length, itens: nItens, fotos: nFotos, pagos, rel });
}
