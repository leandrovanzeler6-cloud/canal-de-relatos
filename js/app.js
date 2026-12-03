// Canal de Relatos — telas públicas (início, menu, relato, confirmação, acompanhamento, apoio)
import { configurado } from "./firebase-config.js";
import { db, doc, getDoc, writeBatch, serverTimestamp } from "./firebase.js";
import {
  el, gerarProtocolo, formatarProtocolo, normalizarProtocolo, protocoloValido,
  CATEGORIAS, SITUACOES, MENSAGENS_PADRAO, formatarData, selectDe,
} from "./util.js";

const main = document.getElementById("conteudo");
let limparAdmin = null;
let idRota = 0;

const LIMITE_DESCRICAO = 5000;
const INTERVALO_ENVIO_MS = 30_000; // um envio a cada 30 s por navegador (freio simples contra spam)
const MAX_TENTATIVAS = 5;          // consultas inválidas seguidas antes de uma pausa
const PAUSA_CONSULTA_MS = 60_000;

// ---------------------------------------------------------------- componentes comuns
const avisoPrototipo = () =>
  el("div", { class: "aviso", role: "note" },
    el("strong", {}, "Protótipo acadêmico. "),
    "Não insira dados reais: use apenas informações fictícias.");

const avisoConfig = () =>
  configurado ? null
    : el("div", { class: "msg erro", role: "alert" },
        "O Firebase ainda não foi configurado. Edite o arquivo js/firebase-config.js (veja o PASSO_A_PASSO.md).");

const botaoLink = (texto, href, classe = "") => el("a", { class: `botao ${classe}`.trim(), href }, texto);

function cartaoApoio() {
  return el("section", { class: "cartao", "aria-labelledby": "t-apoio" },
    el("h2", { id: "t-apoio" }, "Canais de apoio"),
    el("ul", { class: "lista-apoio" },
      el("li", {}, el("a", { href: "tel:180" }, "Ligue 180"), " — orientação e apoio a mulheres."),
      el("li", {}, el("a", { href: "tel:100" }, "Disque 100"), " — violações de direitos humanos, incluindo discriminação."),
      el("li", {}, el("a", { href: "tel:190" }, "190"), " — ", el("strong", {}, "emergência"), " (Polícia)."),
    ));
}

// ---------------------------------------------------------------- telas
function viewInicio() {
  main.append(
    el("h1", {}, "Canal de Relatos"),
    el("p", { class: "lead" },
      "Um espaço para registrar e acompanhar relatos de assédio e de discriminação contra mulheres, " +
      "com opção de envio anônimo. Você recebe um protocolo para acompanhar o andamento, sem criar conta."),
    avisoPrototipo(),
    el("section", { class: "cartao", "aria-labelledby": "t-limites" },
      el("h2", { id: "t-limites" }, "Privacidade e limites do canal"),
      el("ul", {},
        el("li", {}, "Pedimos apenas os dados necessários. Não há cadastro, rastreadores nem análise de uso."),
        el("li", {}, "O canal não determina se um relato é verdadeiro, não investiga, não aplica sanções e não encaminha relatos a autoridades."),
        el("li", {}, "Este canal não é um serviço de emergência. Em perigo imediato, ligue 190."),
      )),
    cartaoApoio(),
    el("p", { class: "acoes" }, botaoLink("Acessar Canal de ajuda", "#menu", "primario grande")),
  );
}

function viewMenu() {
  main.append(
    el("h1", {}, "O que você deseja fazer?"),
    el("div", { class: "menu-botoes" },
      botaoLink("Realizar relato", "#relato", "primario grande"),
      botaoLink("Acompanhar relato", "#acompanhar", "primario grande"),
      botaoLink("Canais de apoio", "#apoio", "secundario grande"),
    ),
  );
}

function viewApoio() {
  main.append(
    el("h1", {}, "Canais de apoio"),
    el("p", { class: "lead" }, "Se você precisa de ajuda agora, estes são os canais oficiais de orientação e emergência no Brasil."),
    el("div", { class: "cartao" },
      el("h2", {}, el("a", { href: "tel:180" }, "Ligue 180")),
      el("p", {}, "Central de Atendimento à Mulher: orientação, acolhimento e encaminhamento a serviços da rede. Ligação gratuita.")),
    el("div", { class: "cartao" },
      el("h2", {}, el("a", { href: "tel:100" }, "Disque 100")),
      el("p", {}, "Disque Direitos Humanos: recebe relatos de violações de direitos humanos, incluindo discriminação. Ligação gratuita.")),
    el("div", { class: "cartao destaque" },
      el("h2", {}, el("a", { href: "tel:190" }, "190 — Emergência")),
      el("p", {}, "Polícia Militar: use em situações de perigo imediato. Este canal de relatos não substitui o atendimento de emergência.")),
    el("p", { class: "acoes" }, botaoLink("Voltar ao menu", "#menu", "secundario")),
  );
}

// ---------------------------------------------------------------- relato
function viewRelato() {
  const erro = el("p", { id: "erro-form", class: "msg erro", role: "alert", hidden: true });
  const mostrarErro = (t) => { erro.textContent = t; erro.hidden = !t; if (t) erro.scrollIntoView({ block: "center" }); };

  const contador = el("span", { class: "contador", "aria-hidden": "true" }, `0/${LIMITE_DESCRICAO}`);
  const descricao = el("textarea", {
    id: "descricao", name: "descricao", rows: 7, required: true, minlength: 10,
    maxlength: LIMITE_DESCRICAO, "aria-describedby": "ajuda-descricao",
  });
  descricao.addEventListener("input", () => { contador.textContent = `${descricao.value.length}/${LIMITE_DESCRICAO}`; });

  const radioAnonimo = el("input", { type: "radio", id: "tipo-anonimo", name: "tipoEnvio", value: "anonimo", checked: true });
  const radioIdent = el("input", { type: "radio", id: "tipo-ident", name: "tipoEnvio", value: "identificado" });

  const nome = el("input", { type: "text", id: "c-nome", name: "nome", maxlength: 120, autocomplete: "off" });
  const telefone = el("input", { type: "tel", id: "c-tel", name: "telefone", maxlength: 40, autocomplete: "off" });
  const email = el("input", { type: "email", id: "c-email", name: "email", maxlength: 160, autocomplete: "off" });
  const blocoContato = el("fieldset", { class: "campo-grupo", hidden: true },
    el("legend", {}, "Contato (opcional)"),
    el("p", { class: "ajuda" }, "Preencha somente o que você aceita compartilhar."),
    el("div", { class: "campo" }, el("label", { for: "c-nome" }, "Nome"), nome),
    el("div", { class: "campo" }, el("label", { for: "c-tel" }, "Telefone"), telefone),
    el("div", { class: "campo" }, el("label", { for: "c-email" }, "E-mail"), email),
  );
  const alternarContato = () => {
    const ident = radioIdent.checked;
    blocoContato.hidden = !ident;
    if (!ident) { nome.value = ""; telefone.value = ""; email.value = ""; }
  };
  radioAnonimo.addEventListener("change", alternarContato);
  radioIdent.addEventListener("change", alternarContato);

  const categoria = selectDe(CATEGORIAS, { id: "categoria", name: "categoria", vazio: "Selecione…" });
  categoria.required = true;
  const hoje = new Date().toISOString().slice(0, 10);
  const data = el("input", { type: "date", id: "data", name: "dataAproximada", max: hoje });
  const local = el("input", { type: "text", id: "local", name: "local", maxlength: 200, autocomplete: "off" });
  // Campo isca (honeypot): pessoas não veem; robôs costumam preencher.
  const isca = el("input", { type: "text", id: "website", name: "website", tabindex: "-1", autocomplete: "off" });

  const botao = el("button", { type: "submit", class: "botao primario grande" }, "Enviar relato");

  const form = el("form", { novalidate: true },
    avisoPrototipo(),
    avisoConfig(),
    el("fieldset", { class: "campo-grupo" },
      el("legend", {}, "Como você deseja enviar? ", el("span", { class: "obrig" }, "(obrigatório)")),
      el("div", { class: "radio" }, radioAnonimo, el("label", { for: "tipo-anonimo" }, "Anônimo")),
      el("div", { class: "radio" }, radioIdent, el("label", { for: "tipo-ident" }, "Identificado")),
      el("details", {},
        el("summary", {}, "Limites do anonimato"),
        el("p", {}, "O canal não pede nem guarda seu nome, IP ou dados de navegação no modo anônimo. Mesmo assim, " +
          "provedores de internet e de hospedagem podem registrar dados técnicos de conexão fora do nosso controle, " +
          "e o texto que você escreve pode permitir que alguém a reconheça (nomes, lugares, horários). " +
          "Revise o que escrever."),
      ),
    ),
    blocoContato,
    el("div", { class: "campo" },
      el("label", { for: "categoria" }, "Categoria ", el("span", { class: "obrig" }, "(obrigatório)")),
      categoria),
    el("div", { class: "campo" },
      el("label", { for: "descricao" }, "Descrição do relato ", el("span", { class: "obrig" }, "(obrigatório)")),
      el("p", { id: "ajuda-descricao", class: "ajuda" }, "Conte o que aconteceu com o máximo de clareza que você quiser (mínimo de 10 caracteres)."),
      descricao, contador),
    el("div", { class: "campo" },
      el("label", { for: "data" }, "Data aproximada ", el("span", { class: "opc" }, "(opcional)")), data),
    el("div", { class: "campo" },
      el("label", { for: "local" }, "Local ", el("span", { class: "opc" }, "(opcional)")), local),
    el("p", { class: "ajuda" }, "Anexo de evidências: previsto para uma fase futura do projeto."),
    el("div", { class: "isca", "aria-hidden": "true" }, el("label", { for: "website" }, "Não preencha este campo"), isca),
    erro,
    el("div", { class: "acoes" }, botao, botaoLink("Cancelar", "#menu", "secundario")),
  );

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    mostrarErro("");
    const tipo = radioIdent.checked ? "identificado" : "anonimo";
    const texto = descricao.value.trim();

    if (!categoria.value) { mostrarErro("Selecione a categoria do relato."); categoria.focus(); return; }
    if (texto.length < 10) { mostrarErro("Descreva o relato com pelo menos 10 caracteres."); descricao.focus(); return; }
    if (tipo === "identificado" && email.value && !email.checkValidity()) {
      mostrarErro("O e-mail informado não parece válido."); email.focus(); return;
    }

    // Robô: finge sucesso, mas não grava nada.
    if (isca.value) { mostrarConfirmacao(gerarProtocolo()); return; }

    if (!configurado) { mostrarErro("O Firebase ainda não foi configurado. Veja o PASSO_A_PASSO.md."); return; }

    try {
      const ultimo = Number(localStorage.getItem("ultimoEnvio") || 0);
      if (Date.now() - ultimo < INTERVALO_ENVIO_MS) {
        mostrarErro("Aguarde alguns segundos antes de enviar outro relato."); return;
      }
    } catch { /* sem localStorage: segue */ }

    botao.disabled = true;
    botao.textContent = "Enviando…";
    try {
      const protocolo = gerarProtocolo();
      const relato = {
        protocolo, tipoEnvio: tipo, categoria: categoria.value, descricao: texto,
        situacao: "recebido", classificacao: "nao_classificado", criadoEm: serverTimestamp(),
      };
      if (data.value) relato.dataAproximada = data.value;
      if (local.value.trim()) relato.local = local.value.trim();
      if (tipo === "identificado") {
        const contato = {};
        if (nome.value.trim()) contato.nome = nome.value.trim();
        if (telefone.value.trim()) contato.telefone = telefone.value.trim();
        if (email.value.trim()) contato.email = email.value.trim();
        if (Object.keys(contato).length) relato.contato = contato;
      }

      // Relato (privado) + registro público de consulta, gravados juntos: ou os dois, ou nenhum.
      const lote = writeBatch(db);
      lote.set(doc(db, "relatos", protocolo), relato);
      lote.set(doc(db, "consulta_publica", protocolo), {
        protocolo, situacao: "recebido", mensagem: MENSAGENS_PADRAO.recebido, atualizadoEm: serverTimestamp(),
      });
      await lote.commit();

      try { localStorage.setItem("ultimoEnvio", String(Date.now())); } catch { /* ignora */ }
      mostrarConfirmacao(protocolo);
    } catch (err) {
      console.error("Falha no envio:", err && (err.code || err.name)); // nunca registra o conteúdo do relato
      mostrarErro(err && err.code === "permission-denied"
        ? "O envio foi recusado pelas regras de segurança. Revise os campos e tente novamente. Nenhum protocolo foi gerado."
        : "Não foi possível enviar o relato agora. Nenhum protocolo foi gerado. Verifique sua conexão e tente novamente.");
      botao.disabled = false;
      botao.textContent = "Enviar relato";
    }
  });

  main.append(el("h1", {}, "Realizar relato"), form);
}

function mostrarConfirmacao(protocolo) {
  main.replaceChildren();
  const codigo = formatarProtocolo(protocolo);
  const aviso = el("p", { class: "msg ok", role: "status" });
  const copiar = el("button", { type: "button", class: "botao secundario" }, "Copiar protocolo");
  copiar.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(codigo); aviso.textContent = "Protocolo copiado."; }
    catch { aviso.textContent = "Não foi possível copiar automaticamente. Anote o código na tela."; }
  });
  main.append(
    el("h1", {}, "Relato registrado com sucesso"),
    el("p", {}, "Seu protocolo é:"),
    el("p", { class: "protocolo", "aria-label": `Protocolo ${codigo.split("").join(" ")}` }, codigo),
    el("div", { class: "aviso", role: "note" },
      el("strong", {}, "Guarde este código. "),
      "Ele é a única forma de acompanhar o relato e não pode ser recuperado depois que você sair desta tela."),
    el("div", { class: "acoes" }, copiar),
    aviso,
    el("div", { class: "acoes" },
      botaoLink("Acompanhar relato", "#acompanhar", "primario"),
      botaoLink("Voltar ao menu", "#menu", "secundario")),
  );
  foco();
  document.title = "Relato registrado — Canal de Relatos (protótipo)";
}

// ---------------------------------------------------------------- acompanhamento
let falhasConsulta = 0;
let bloqueadoAte = 0;

function viewAcompanhar() {
  const msg = el("p", { id: "msg-consulta", class: "msg erro", role: "alert", hidden: true });
  const mostrar = (t) => { msg.textContent = t; msg.hidden = !t; };
  const campo = el("input", {
    type: "text", id: "protocolo", name: "protocolo", maxlength: 20, autocomplete: "off",
    autocapitalize: "characters", spellcheck: "false", placeholder: "XXXX-XXXX-XXXX", required: true,
  });
  const botao = el("button", { type: "submit", class: "botao primario" }, "Acessar");

  const form = el("form", { novalidate: true },
    avisoConfig(),
    el("div", { class: "campo" },
      el("label", { for: "protocolo" }, "Digite seu protocolo"),
      el("p", { class: "ajuda" }, "É o código de 12 caracteres que você recebeu ao enviar o relato."),
      campo),
    msg,
    el("div", { class: "acoes" }, botao, botaoLink("Voltar ao menu", "#menu", "secundario")),
  );

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    mostrar("");
    if (!configurado) { mostrar("O Firebase ainda não foi configurado. Veja o PASSO_A_PASSO.md."); return; }
    if (Date.now() < bloqueadoAte) {
      mostrar("Muitas tentativas seguidas. Aguarde um minuto e tente novamente."); return;
    }
    const p = normalizarProtocolo(campo.value);
    const naoEncontrado = () => {
      falhasConsulta += 1;
      if (falhasConsulta >= MAX_TENTATIVAS) { bloqueadoAte = Date.now() + PAUSA_CONSULTA_MS; falhasConsulta = 0; }
      // Mensagem neutra: não revela se o código existe.
      mostrar("Não foi possível localizar um relato com este protocolo. Confira o código digitado e tente novamente.");
      campo.focus();
    };
    if (!protocoloValido(p)) { naoEncontrado(); return; }

    botao.disabled = true; botao.textContent = "Consultando…";
    try {
      const snap = await getDoc(doc(db, "consulta_publica", p));
      if (!snap.exists()) { naoEncontrado(); return; }
      falhasConsulta = 0;
      mostrarStatus(snap.data());
    } catch (err) {
      console.error("Falha na consulta:", err && (err.code || err.name));
      mostrar("Não foi possível consultar agora. Verifique sua conexão e tente novamente.");
    } finally {
      botao.disabled = false; botao.textContent = "Acessar";
    }
  });

  main.append(el("h1", {}, "Acompanhar relato"), form);
}

function mostrarStatus(dados) {
  main.replaceChildren();
  const sit = SITUACOES[dados.situacao] || "—";
  main.append(
    el("h1", {}, "Andamento do relato"),
    el("div", { class: "cartao" },
      el("p", {}, "Situação: ", el("span", { class: `selo selo-${dados.situacao}` }, sit)),
      el("p", {}, el("strong", {}, "Mensagem da equipe: "), String(dados.mensagem || "")),
      el("p", { class: "ajuda" }, `Última atualização: ${formatarData(dados.atualizadoEm)}`),
      el("p", { class: "ajuda" }, "Etapas: Recebido → Em análise → Concluído. “Concluído” indica que a análise foi encerrada; não indica veracidade nem resultado do caso."),
      el("p", { class: "ajuda" }, "O conteúdo do relato não é exibido nesta tela."),
    ),
    el("div", { class: "acoes" },
      el("button", { type: "button", class: "botao primario", onclick: () => rotear() }, "Nova consulta"),
      botaoLink("Voltar ao menu", "#menu", "secundario")),
  );
  foco();
}

// ---------------------------------------------------------------- administração (carregada sob demanda)
async function viewAdmin(vigente) {
  const modulo = await import("./admin.js");
  if (!vigente()) return;
  limparAdmin = modulo.montarAdmin(main);
}

// ---------------------------------------------------------------- roteador
const rotas = {
  inicio: { titulo: "Início", view: viewInicio },
  menu: { titulo: "Menu", view: viewMenu },
  relato: { titulo: "Realizar relato", view: viewRelato },
  acompanhar: { titulo: "Acompanhar relato", view: viewAcompanhar },
  apoio: { titulo: "Canais de apoio", view: viewApoio },
  admin: { titulo: "Área administrativa", view: viewAdmin },
};

function foco() {
  const h1 = main.querySelector("h1");
  if (h1) { h1.setAttribute("tabindex", "-1"); h1.focus({ preventScroll: true }); }
  window.scrollTo(0, 0);
}

async function rotear() {
  if (limparAdmin) { limparAdmin(); limparAdmin = null; } // sair da área administrativa encerra a sessão
  const id = ++idRota;
  const nome = location.hash.replace(/^#\/?/, "") || "inicio";
  const rota = rotas[nome] || rotas.inicio;
  main.replaceChildren();
  await rota.view(() => id === idRota);
  if (id !== idRota) return;
  document.title = `${rota.titulo} — Canal de Relatos (protótipo)`;
  foco();
}

window.addEventListener("hashchange", rotear);
rotear();
