// Utilitários: construção segura de HTML, protocolo e rótulos.

/** Cria elementos DOM sem usar innerHTML (evita XSS: o conteúdo dos relatos é sempre texto). */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v === true) node.setAttribute(k, "");
    else node.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    node.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return node;
}

// ---------- Protocolo ----------
// 12 caracteres aleatórios (60 bits) sem letras/números ambíguos (sem I, O, 0, 1).
// ATENÇÃO: o padrão abaixo deve ser igual ao do arquivo firestore.rules.
const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 32 símbolos = 5 bits cada
export const PADRAO_PROTOCOLO = /^[A-HJ-NP-Z2-9]{12}$/;

export function gerarProtocolo() {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  let s = "";
  for (const b of bytes) s += ALFABETO[b & 31]; // 256 é múltiplo de 32: sem viés
  return s;
}
export const formatarProtocolo = (p) => p.match(/.{1,4}/g).join("-");
export const normalizarProtocolo = (txt) => String(txt || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
export const protocoloValido = (p) => PADRAO_PROTOCOLO.test(p);

// ---------- Rótulos (os códigos gravados no banco são sem acento) ----------
export const CATEGORIAS = {
  assedio_moral: "Assédio moral",
  assedio_sexual: "Assédio sexual",
  discriminacao: "Discriminação",
  outra: "Outra situação",
};
export const TIPOS = { anonimo: "Anônimo", identificado: "Identificado" };
export const SITUACOES = { recebido: "Recebido", em_analise: "Em análise", concluido: "Concluído" };
export const CLASSIFICACOES = {
  nao_classificado: "Não classificado",
  baixa: "Prioridade baixa",
  media: "Prioridade média",
  alta: "Prioridade alta",
};

// ATENÇÃO: MENSAGENS_PADRAO.recebido deve ser IDÊNTICA ao texto exigido em firestore.rules.
export const MENSAGENS_PADRAO = {
  recebido: "Seu relato foi recebido e ainda não foi analisado.",
  em_analise: "Seu relato está em análise pela pessoa responsável.",
  concluido: "A análise do seu relato foi encerrada conforme o procedimento definido.",
};

export function formatarData(ts) {
  try {
    if (ts && typeof ts.toDate === "function") {
      return ts.toDate().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
    }
  } catch { /* ignora */ }
  return "—";
}

export function selectDe(mapa, { id, name, valorAtual, vazio } = {}) {
  const s = el("select", { id, name });
  if (vazio) s.append(el("option", { value: "" }, vazio));
  for (const [valor, rotulo] of Object.entries(mapa)) {
    const o = el("option", { value: valor }, rotulo);
    if (valor === valorAtual) o.selected = true;
    s.append(o);
  }
  return s;
}
