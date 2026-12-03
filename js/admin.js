// Área administrativa — acesso restrito (Firebase Authentication + papel de administradora)
import {
  auth, db, collection, doc, getDoc, getDocs, writeBatch, query, orderBy, limit, serverTimestamp,
  setPersistence, browserSessionPersistence, signInWithEmailAndPassword, signOut, onAuthStateChanged,
} from "./firebase.js";
import { configurado } from "./firebase-config.js";
import {
  el, formatarProtocolo, formatarData, selectDe,
  CATEGORIAS, TIPOS, SITUACOES, CLASSIFICACOES, MENSAGENS_PADRAO,
} from "./util.js";

const INATIVIDADE_MS = 15 * 60 * 1000; // encerra a sessão após 15 min sem uso (RF07)
const LIMITE_LISTA = 100;

/** Monta a área administrativa dentro de `main`. Devolve a função de limpeza (encerra a sessão). */
export function montarAdmin(main) {
  let ativo = true;
  let cancelarEscuta = null;
  let timerInatividade = null;
  let mensagemPendente = "";
  let relatos = [];
  let selecionado = null;

  const raiz = el("div");
  main.append(raiz);

  // ------------------------------------------------------------ inatividade
  const reiniciarTimer = () => {
    clearTimeout(timerInatividade);
    timerInatividade = setTimeout(async () => {
      mensagemPendente = "Sessão encerrada por inatividade. Entre novamente.";
      try { await signOut(auth); } catch { /* ignora */ }
    }, INATIVIDADE_MS);
  };
  const EVENTOS = ["click", "keydown", "touchstart"];
  const comecarTimer = () => { EVENTOS.forEach((e) => window.addEventListener(e, reiniciarTimer)); reiniciarTimer(); };
  const pararTimer = () => { EVENTOS.forEach((e) => window.removeEventListener(e, reiniciarTimer)); clearTimeout(timerInatividade); };

  // ------------------------------------------------------------ login
  function mostrarLogin() {
    pararTimer();
    selecionado = null;
    const msg = el("p", { class: "msg erro", role: "alert", hidden: !mensagemPendente }, mensagemPendente);
    mensagemPendente = "";
    const email = el("input", { type: "email", id: "adm-email", name: "email", required: true, autocomplete: "username" });
    const senha = el("input", { type: "password", id: "adm-senha", name: "senha", required: true, autocomplete: "current-password" });
    const botao = el("button", { type: "submit", class: "botao primario" }, "Entrar");
    const form = el("form", { novalidate: true },
      !configurado && el("div", { class: "msg erro", role: "alert" }, "O Firebase ainda não foi configurado (js/firebase-config.js)."),
      el("div", { class: "campo" }, el("label", { for: "adm-email" }, "E-mail"), email),
      el("div", { class: "campo" }, el("label", { for: "adm-senha" }, "Senha"), senha),
      msg,
      el("div", { class: "acoes" }, botao, el("a", { class: "botao secundario", href: "#inicio" }, "Voltar ao início")),
    );
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      msg.hidden = true;
      if (!configurado) return;
      if (!email.value.trim() || !senha.value) { msg.textContent = "Informe e-mail e senha."; msg.hidden = false; return; }
      botao.disabled = true; botao.textContent = "Entrando…";
      try {
        await setPersistence(auth, browserSessionPersistence); // a sessão acaba ao fechar a aba
        await signInWithEmailAndPassword(auth, email.value.trim(), senha.value);
        // o restante acontece em onAuthStateChanged
      } catch (err) {
        console.error("Falha no login:", err && err.code);
        const limite = err && err.code === "auth/too-many-requests";
        msg.textContent = limite
          ? "Muitas tentativas. Aguarde alguns minutos e tente novamente."
          : "E-mail ou senha incorretos.";
        msg.hidden = false;
        botao.disabled = false; botao.textContent = "Entrar";
      }
    });
    raiz.replaceChildren(el("h1", {}, "Área administrativa"),
      el("p", { class: "lead" }, "Acesso restrito a pessoas autorizadas."), form);
  }

  // ------------------------------------------------------------ painel
  async function ehAdmin(user) {
    try {
      const snap = await getDoc(doc(db, "admins", user.uid));
      return snap.exists();
    } catch { return false; }
  }

  async function carregarLista() {
    const q = query(collection(db, "relatos"), orderBy("criadoEm", "desc"), limit(LIMITE_LISTA));
    const snap = await getDocs(q);
    relatos = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  function mostrarPainel(user) {
    comecarTimer();
    const aviso = el("p", { class: "msg", role: "status", hidden: true });
    const avisar = (t, tipo = "ok") => { aviso.textContent = t; aviso.className = `msg ${tipo}`; aviso.hidden = !t; };

    const fSituacao = selectDe(SITUACOES, { id: "f-sit", vazio: "Todas" });
    const fCategoria = selectDe(CATEGORIAS, { id: "f-cat", vazio: "Todas" });
    const tabelaBox = el("div", { class: "tabela-wrap" });
    const detalheBox = el("section", { class: "cartao", "aria-live": "polite", "aria-labelledby": "t-detalhe" },
      el("h2", { id: "t-detalhe" }, "Detalhe do relato"),
      el("p", { class: "ajuda" }, "Selecione um relato na lista para ver os detalhes e atualizar a situação."));

    const sair = el("button", { type: "button", class: "botao secundario", onclick: () => signOut(auth) }, "Sair");
    const atualizar = el("button", { type: "button", class: "botao secundario" }, "Atualizar lista");

    function desenharTabela() {
      const filtrados = relatos.filter((r) =>
        (!fSituacao.value || r.situacao === fSituacao.value) && (!fCategoria.value || r.categoria === fCategoria.value));
      if (!filtrados.length) {
        tabelaBox.replaceChildren(el("p", { class: "ajuda" }, "Nenhum relato encontrado com estes filtros."));
        return;
      }
      const linhas = filtrados.map((r) => el("tr", {},
        el("td", { class: "mono" }, formatarProtocolo(r.id)),
        el("td", {}, formatarData(r.criadoEm)),
        el("td", {}, CATEGORIAS[r.categoria] || "—"),
        el("td", {}, TIPOS[r.tipoEnvio] || "—"),
        el("td", {}, el("span", { class: `selo selo-${r.situacao}` }, SITUACOES[r.situacao] || "—")),
        el("td", {}, CLASSIFICACOES[r.classificacao] || "—"),
        el("td", {}, el("button", {
          type: "button", class: "botao secundario pequeno",
          "aria-label": `Abrir relato ${formatarProtocolo(r.id)}`, onclick: () => abrirRelato(r.id),
        }, "Abrir")),
      ));
      tabelaBox.replaceChildren(el("table", {},
        el("caption", {}, `${filtrados.length} relato(s) — mais recentes primeiro (máx. ${LIMITE_LISTA})`),
        el("thead", {}, el("tr", {}, ...["Protocolo", "Enviado em", "Categoria", "Envio", "Situação", "Classificação", ""].map((t) => el("th", { scope: "col" }, t)))),
        el("tbody", {}, ...linhas)));
    }

    async function recarregar() {
      avisar("");
      atualizar.disabled = true;
      try { await carregarLista(); desenharTabela(); }
      catch (err) { console.error("Falha ao listar:", err && err.code); avisar("Não foi possível carregar os relatos.", "erro"); }
      finally { atualizar.disabled = false; }
    }

    async function abrirRelato(id) {
      selecionado = id;
      const r = relatos.find((x) => x.id === id);
      if (!r) return;
      let historico = [];
      try {
        const snap = await getDocs(query(collection(db, "relatos", id, "atualizacoes"), orderBy("criadoEm", "desc")));
        historico = snap.docs.map((d) => d.data());
      } catch (err) { console.error("Falha no histórico:", err && err.code); }

      const selSit = selectDe(SITUACOES, { id: "n-sit", valorAtual: r.situacao });
      const selCla = selectDe(CLASSIFICACOES, { id: "n-cla", valorAtual: r.classificacao });
      const texto = el("textarea", { id: "n-msg", rows: 3, maxlength: 500, "aria-describedby": "aj-msg" });
      const msgForm = el("p", { class: "msg", role: "status", hidden: true });
      const salvar = el("button", { type: "submit", class: "botao primario" }, "Salvar atualização");
      const excluir = el("button", { type: "button", class: "botao perigo" }, "Excluir relato de teste");

      const dl = el("dl", { class: "detalhes" },
        el("dt", {}, "Protocolo"), el("dd", { class: "mono" }, formatarProtocolo(r.id)),
        el("dt", {}, "Enviado em"), el("dd", {}, formatarData(r.criadoEm)),
        el("dt", {}, "Categoria"), el("dd", {}, CATEGORIAS[r.categoria] || "—"),
        el("dt", {}, "Tipo de envio"), el("dd", {}, TIPOS[r.tipoEnvio] || "—"),
        el("dt", {}, "Data aproximada"), el("dd", {}, r.dataAproximada || "—"),
        el("dt", {}, "Local"), el("dd", {}, r.local || "—"),
        el("dt", {}, "Contato"), el("dd", {}, r.contato
          ? [r.contato.nome, r.contato.telefone, r.contato.email].filter(Boolean).join(" · ") || "—"
          : "Não informado"),
        el("dt", {}, "Descrição"), el("dd", { class: "texto-relato" }, r.descricao || ""),
      );

      const form = el("form", { novalidate: true },
        el("h3", {}, "Atualizar"),
        el("div", { class: "campo" }, el("label", { for: "n-sit" }, "Situação"), selSit),
        el("div", { class: "campo" }, el("label", { for: "n-cla" }, "Classificação interna"), selCla),
        el("div", { class: "campo" },
          el("label", { for: "n-msg" }, "Mensagem visível à relatora"),
          el("p", { id: "aj-msg", class: "ajuda" }, "Se deixar em branco, será usada a mensagem padrão da situação. Não inclua dados pessoais."),
          texto),
        msgForm,
        el("div", { class: "acoes" }, salvar, excluir),
      );

      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        msgForm.hidden = true;
        salvar.disabled = true; salvar.textContent = "Salvando…";
        try {
          const situacao = selSit.value;
          const classificacao = selCla.value;
          const mensagem = texto.value.trim() || MENSAGENS_PADRAO[situacao];
          const agora = serverTimestamp();
          const lote = writeBatch(db);
          lote.update(doc(db, "relatos", id), { situacao, classificacao, atualizadoEm: agora });
          lote.update(doc(db, "consulta_publica", id), { situacao, mensagem, atualizadoEm: agora });
          lote.set(doc(collection(db, "relatos", id, "atualizacoes")), {
            situacao, classificacao, mensagem,
            adminUid: user.uid, adminEmail: user.email, criadoEm: agora,
          });
          await lote.commit();
          await carregarLista(); desenharTabela();
          await abrirRelato(id);
          avisar("Atualização salva. A relatora já pode ver a nova situação na consulta.");
        } catch (err) {
          console.error("Falha ao salvar:", err && err.code);
          msgForm.textContent = "Não foi possível salvar a atualização."; msgForm.className = "msg erro"; msgForm.hidden = false;
          salvar.disabled = false; salvar.textContent = "Salvar atualização";
        }
      });

      excluir.addEventListener("click", async () => {
        if (!confirm("Excluir definitivamente este relato de teste e todo o seu histórico? Esta ação não pode ser desfeita.")) return;
        excluir.disabled = true;
        try {
          const hist = await getDocs(collection(db, "relatos", id, "atualizacoes"));
          const lote = writeBatch(db);
          hist.forEach((d) => lote.delete(d.ref));
          lote.delete(doc(db, "relatos", id));
          lote.delete(doc(db, "consulta_publica", id));
          await lote.commit();
          selecionado = null;
          detalheBox.replaceChildren(el("h2", { id: "t-detalhe" }, "Detalhe do relato"),
            el("p", { class: "ajuda" }, "Selecione um relato na lista para ver os detalhes e atualizar a situação."));
          await carregarLista(); desenharTabela();
          avisar("Relato excluído.");
        } catch (err) {
          console.error("Falha ao excluir:", err && err.code);
          msgForm.textContent = "Não foi possível excluir o relato."; msgForm.className = "msg erro"; msgForm.hidden = false;
          excluir.disabled = false;
        }
      });

      const lista = historico.length
        ? el("ol", { class: "historico" }, ...historico.map((h) => el("li", {},
            el("strong", {}, `${formatarData(h.criadoEm)} — ${SITUACOES[h.situacao] || "—"}`),
            ` (${CLASSIFICACOES[h.classificacao] || "—"}) por ${h.adminEmail || "—"}: `,
            String(h.mensagem || ""))))
        : el("p", { class: "ajuda" }, "Ainda não há atualizações registradas.");

      detalheBox.replaceChildren(
        el("h2", { id: "t-detalhe" }, "Detalhe do relato"),
        dl, form,
        el("h3", {}, "Histórico de atualizações"), lista);
      detalheBox.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    fSituacao.addEventListener("change", desenharTabela);
    fCategoria.addEventListener("change", desenharTabela);
    atualizar.addEventListener("click", recarregar);

    raiz.replaceChildren(
      el("h1", {}, "Área administrativa"),
      el("p", {}, `Conectada como ${user.email}. A sessão é encerrada após 15 minutos sem uso.`),
      el("div", { class: "acoes" }, sair),
      el("div", { class: "aviso", role: "note" },
        el("strong", {}, "Protótipo: "), "esta área deve conter apenas relatos de teste (dados fictícios). Use “Excluir” para limpar os testes ao final da demonstração."),
      aviso,
      el("div", { class: "filtros" },
        el("div", { class: "campo" }, el("label", { for: "f-sit" }, "Situação"), fSituacao),
        el("div", { class: "campo" }, el("label", { for: "f-cat" }, "Categoria"), fCategoria),
        atualizar),
      tabelaBox, detalheBox);
    recarregar();
  }

  // ------------------------------------------------------------ início
  if (!configurado) {
    mostrarLogin();
  } else {
    cancelarEscuta = onAuthStateChanged(auth, async (user) => {
      if (!ativo) return;
      if (!user) { mostrarLogin(); return; }
      if (!(await ehAdmin(user))) {
        mensagemPendente = "Esta conta não tem permissão de administradora.";
        try { await signOut(auth); } catch { /* ignora */ }
        return; // o onAuthStateChanged seguinte (user = null) mostra o login com a mensagem
      }
      if (ativo) mostrarPainel(user);
    });
  }

  // ------------------------------------------------------------ limpeza ao sair da rota
  return () => {
    ativo = false;
    if (cancelarEscuta) cancelarEscuta();
    pararTimer();
    if (configurado) signOut(auth).catch(() => {});
  };
}
