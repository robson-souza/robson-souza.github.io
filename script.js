"use strict";
const $ = id => document.getElementById(id);
const botaoTema = $("tema");
function temaAtual(tema, salvar = false) {
    document.documentElement.dataset.tema = tema;
    if (botaoTema) {
        botaoTema.textContent = tema === "escuro" ? "☀" : "☾";
        botaoTema.setAttribute("aria-label", tema === "escuro" ? "Ativar tema claro" : "Ativar tema escuro");
    }
    if (salvar) { try { localStorage.setItem("tema", tema); } catch {} }
}
const preferencia = window.matchMedia("(prefers-color-scheme: dark)");
temaAtual(document.documentElement.dataset.tema || (preferencia.matches ? "escuro" : "claro"));
botaoTema?.addEventListener("click", () => temaAtual(document.documentElement.dataset.tema === "escuro" ? "claro" : "escuro", true));
preferencia.addEventListener("change", e => {
    let salvo;
    try { salvo = localStorage.getItem("tema"); } catch {}
    if (salvo !== "claro" && salvo !== "escuro") temaAtual(e.matches ? "escuro" : "claro");
});
const menu = $("menu"), botaoMenu = $("menu-mobile");
botaoMenu?.addEventListener("click", () => {
    const aberto = menu.classList.toggle("aberto");
    botaoMenu.setAttribute("aria-expanded", String(aberto));
});
menu?.querySelectorAll("a").forEach(a => a.addEventListener("click", () => {
    menu.classList.remove("aberto");
    botaoMenu.setAttribute("aria-expanded", "false");
}));
if ($("ano-atual")) $("ano-atual").textContent = new Date().getFullYear();

async function carregar(nome) {
    const resposta = await fetch("dados/" + nome + ".json");
    if (!resposta.ok) throw new Error("Não foi possível carregar " + nome);
    return resposta.json();
}
const contar = lista => lista.reduce((n, item) => n + item.alunos.length, 0);
function total(chave, valor) {
    document.querySelectorAll('[data-total="' + chave + '"]').forEach(el => el.textContent = valor);
}
const normalizar = texto => String(texto).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function elemento(tipo, texto, classe) {
    const el = document.createElement(tipo);
    if (texto != null) el.textContent = texto;
    if (classe) el.className = classe;
    return el;
}
function celula(linha, rotulo, conteudo) {
    const td = elemento("td");
    td.dataset.label = rotulo;
    if (conteudo instanceof Node) td.append(conteudo); else td.textContent = conteudo;
    linha.append(td);
    return td;
}
function preencherSelect(id, valores) {
    const select = $(id);
    valores.forEach(v => {
        const opcao = elemento("option", v);
        opcao.value = v;
        select.append(opcao);
    });
}
async function montarCatalogo(tipo) {
    const dados = await carregar(tipo);
    $("total-trabalhos").textContent = dados.length;
    $("total-registros").textContent = contar(dados);
    if ($("total-links")) $("total-links").textContent = dados.filter(d => d.link).length;
    const anos = [...new Set(dados.map(d => d.ano))].sort((a,b) => b-a);
    preencherSelect("ano", anos);
    preencherSelect("curso", [...new Set(dados.flatMap(d => d.cursos))].sort((a,b)=>a.localeCompare(b,"pt-BR")));
    preencherSelect("tema-filtro", [...new Set(dados.flatMap(d => d.temas))].sort((a,b)=>a.localeCompare(b,"pt-BR")));
    for (const ano of anos) {
        const grupos = dados.filter(d => d.ano === ano);
        const tr = elemento("tr");
        [ano,grupos.length,contar(grupos)].forEach(v => tr.append(elemento("td",v)));
        $("resumo-anual").append(tr);
    }
    const totalTr = elemento("tr");
    ["Total",dados.length,contar(dados)].forEach(v => totalTr.append(elemento("td",v)));
    $("resumo-total").append(totalTr);
    function filtrar() {
        const q = normalizar($("busca").value.trim()), ano = $("ano").value, curso = $("curso").value, tema = $("tema-filtro").value;
        const selecionados = dados.map((d,i)=>({d,i})).filter(({d}) =>
            (!ano || String(d.ano) === ano) &&
            (!curso || d.cursos.includes(curso)) &&
            (!tema || d.temas.includes(tema)) &&
            (!q || normalizar([d.titulo,...d.alunos,...d.temas,...d.cursos].join(" ")).includes(q)));
        $("resultado").textContent = selecionados.length + " de " + dados.length + " trabalhos · " + contar(selecionados.map(x=>x.d)) + " registros individuais";
        const tbody = $("catalogo-linhas");
        tbody.replaceChildren();
        for (const {d,i} of selecionados) {
            const tr = elemento("tr");
            celula(tr,"Nº",i+1);
            celula(tr,"Ano",d.ano);
            celula(tr,"Curso",d.cursos.join(" / "));
            const nomes = elemento("div");
            d.alunos.forEach(nome=>nomes.append(elemento("span",nome,"nome-discente")));
            celula(tr,"Discentes",nomes);
            celula(tr,"Título",d.titulo);
            const etiquetas = elemento("div");
            d.temas.forEach(t=>{
                const tag = elemento("button",t,"tag");
                tag.type="button"; tag.title="Filtrar pelo tema "+t;
                tag.addEventListener("click",()=>{$("tema-filtro").value=t;filtrar();});
                etiquetas.append(tag);
            });
            celula(tr,"Temas",etiquetas);
            celula(tr,"Instituição",d.instituicao);
            if (tipo !== "bancas") {
                if(d.link && /^https:\/\//.test(d.link)) {
                    const a = elemento("a","Ver publicação ↗");
                    a.href=d.link;a.target="_blank";a.rel="noopener noreferrer";
                    celula(tr,"Publicação",a);
                } else celula(tr,"Publicação","—");
            }
            tbody.append(tr);
        }
        if (!selecionados.length) {
            const tr=elemento("tr"), td=elemento("td","Nenhum trabalho encontrado.");
            td.colSpan=tipo === "bancas" ? 7 : 8;tr.append(td);tbody.append(tr);
        }
    }
    ["busca","ano","curso","tema-filtro"].forEach(id=>$(id).addEventListener(id==="busca"?"input":"change",filtrar));
    $("limpar").addEventListener("click",()=>{["busca","ano","curso","tema-filtro"].forEach(id=>$(id).value="");filtrar();});
    filtrar();
    if(tipo==="orientacoes"){
        const ics=await carregar("ic");
        for(const ic of ics) {
            const card=elemento("article",null,"card");
            card.append(elemento("h3",ic.titulo),elemento("p","Início: "+ic.ano+" · Em andamento"));
            const tags=elemento("div",null,"etiquetas");ic.temas.forEach(t=>tags.append(elemento("span",t)));
            card.append(tags);$("ic-lista").append(card);
        }
    }
}
function cartaoPublicacao(pub) {
    const artigo = elemento("article", null, "publicacao");
    artigo.append(elemento("p", pub.ano + " · " + pub.tipo, "publicacao-meta"));
    const titulo = elemento("h3", pub.titulo);
    artigo.append(titulo, elemento("p", pub.autores, "publicacao-autores"), elemento("p", pub.veiculo, "publicacao-veiculo"));
    if (pub.premio) artigo.append(elemento("span", pub.premio, "premiacao"));
    if (pub.link && /^https:\/\//.test(pub.link)) {
        const link = elemento("a", pub.doi ? "DOI: " + pub.doi + " ↗" : "Ver publicação ↗", "link-destaque");
        link.href = pub.link; link.target = "_blank"; link.rel = "noopener noreferrer";
        artigo.append(link);
    } else artigo.append(elemento("p", "Link não localizado", "nota"));
    return artigo;
}
async function montarPublicacoes() {
    const dados = await carregar("publicacoes");
    $("pub-total").textContent = dados.length;
    $("pub-periodicos").textContent = dados.filter(d => d.tipo === "Periódico").length;
    $("pub-anais").textContent = dados.filter(d => d.tipo === "Anais de evento").length;
    preencherSelect("pub-ano", [...new Set(dados.map(d => d.ano))].sort((a,b)=>b-a));
    preencherSelect("pub-tipo", [...new Set(dados.map(d => d.tipo))]);
    function filtrar() {
        const q = normalizar($("pub-busca").value.trim()), ano = $("pub-ano").value, tipo = $("pub-tipo").value;
        const lista = dados.filter(p => (!ano || String(p.ano) === ano) && (!tipo || p.tipo === tipo) && (!q || normalizar([p.titulo,p.autores,p.veiculo].join(" ")).includes(q))).sort((a,b)=>b.ano-a.ano);
        $("pub-resultado").textContent = lista.length + " de " + dados.length + " publicações";
        $("pub-lista").replaceChildren(...lista.map(cartaoPublicacao));
        if (!lista.length) $("pub-lista").append(elemento("p","Nenhuma publicação encontrada."));
    }
    ["pub-busca","pub-ano","pub-tipo"].forEach(id => $(id).addEventListener(id==="pub-busca"?"input":"change",filtrar));
    $("pub-limpar").addEventListener("click",()=>{["pub-busca","pub-ano","pub-tipo"].forEach(id=>$(id).value="");filtrar();});
    filtrar();
}
async function iniciar() {
    const tipo = document.body.dataset.catalogo;
    if (document.body.dataset.pagina === "publicacoes") {
        try { await montarPublicacoes(); }
        catch(e) { $("pub-resultado").textContent = "Erro ao carregar dados. Abra o site com Live Server."; console.error(e); }
    } else if(tipo) {
        try { await montarCatalogo(tipo); }
        catch(e) {$("resultado").textContent="Erro ao carregar os dados. Abra o site com Live Server e confira a pasta dados."; console.error(e);}
    } else {
        try {
            const [o,b,ic,pub]=await Promise.all([carregar("orientacoes"),carregar("bancas"),carregar("ic"),carregar("publicacoes")]);
            total("tcc",o.length);total("alunos",contar(o));total("bancas",b.length);total("bancaRegistros",contar(b));total("ic",ic.length);
            const periodicos=pub.filter(d=>d.tipo==="Periódico");
            total("publicacoes",pub.length);total("periodicos",periodicos.length);total("anais",pub.length-periodicos.length);
            if ($("pub-destaques")) $("pub-destaques").replaceChildren(...periodicos.map(cartaoPublicacao));
        } catch(e) { console.error("Indicadores indisponíveis:",e); }
    }
}
iniciar();

// ========================================
// GOOGLE ANALYTICS 4 — DESENVOLVIMENTO
// ========================================

(function configurarAnalytics() {

    const GA_ID = "G-G7B9PFHEWM";

    const ambienteLocal = [
        "localhost",
        "127.0.0.1",
        "[::1]"
    ].includes(window.location.hostname);

    // Por enquanto, funciona apenas no ambiente local.
    if (!ambienteLocal) {
        return;
    }

    window.dataLayer = window.dataLayer || [];

    window.gtag = function () {
        window.dataLayer.push(arguments);
    };

    const script = document.createElement("script");

    script.async = true;

    script.src =
        "https://www.googletagmanager.com/gtag/js?id=" + GA_ID;

    document.head.appendChild(script);

    gtag("js", new Date());

    gtag("config", GA_ID, {
        debug_mode: true,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        page_location: window.location.origin +
                       window.location.pathname
    });

})();
