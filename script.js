"use strict"; // Ativa o modo estrito do JS, que evita erros silenciosos e proíbe más práticas (como usar variáveis sem declarar)

/* ============================================================ */
/* 1. UTILIDADES GERAIS [utilidades]                             */
/* ============================================================ */

const $ = (seletor, raiz = document) => raiz.querySelector(seletor); // Atalho curto para pegar o PRIMEIRO elemento que bate com o seletor CSS
const $$ = (seletor, raiz = document) => Array.from(raiz.querySelectorAll(seletor)); // Atalho para pegar TODOS os elementos e já transformar em Array

const CHAVES = { // Nomes das "gavetas" usadas para salvar dados no localStorage do navegador
  favoritos: "ggprice_favoritos",
  historico: "ggprice_historico",
  alertas: "ggprice_alertas",
  usuarios: "ggprice_usuarios",
  sessao: "ggprice_sessao",
  config: "ggprice_config",
  mensagens: "ggprice_mensagens"
};

function lerArmazenamento(chave, valorPadrao) { // Lê um dado salvo no navegador e converte de texto JSON de volta para objeto/lista
  try {
    const texto = localStorage.getItem(chave); // Busca o texto salvo pela chave
    return texto === null ? valorPadrao : JSON.parse(texto); // Se não existir nada salvo ainda, devolve o valor padrão
  } catch (erro) {
    return valorPadrao; // Evita que o site quebre caso o navegador bloqueie o localStorage
  }
}

function salvarArmazenamento(chave, valor) { // Converte um objeto/lista em texto JSON e grava no navegador
  try {
    localStorage.setItem(chave, JSON.stringify(valor)); // Salva no localStorage
  } catch (erro) {
    mostrarAviso("Não foi possível salvar os dados neste navegador.", "erro"); // Avisa se o armazenamento estiver cheio ou bloqueado
  }
}

function formatarPreco(valor) { // Formata um número (ex: 1899) para o padrão de moeda brasileiro ("R$ 1.899,00")
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function escaparHtml(texto) { // Proteção contra XSS: neutraliza símbolos HTML (<, >, &, ", ') digitados pelo usuário
  return String(texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizarTexto(texto) { // Remove acentos e deixa tudo em minúsculo para facilitar buscas ("memória" == "memoria")
  return texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function buscarProdutoPorId(id) { return PRODUTOS.find((p) => p.id === id); } // Encontra um produto completo pelo seu ID
function buscarLoja(id) { return LOJAS.find((l) => l.id === id); } // Encontra o nome e URL de uma loja pelo ID
function buscarCategoria(id) { return CATEGORIAS.find((c) => c.id === id); } // Encontra nome e ícone de uma categoria pelo ID

function montarUrl(caminho, parametros = {}) { // Monta rotas com parâmetros na URL (ex: "/resultados?q=ssd&cat=ssds")
  const consulta = new URLSearchParams(); // Cria o construtor de parâmetros de URL
  Object.entries(parametros).forEach(([chave, valor]) => {
    if (valor) consulta.set(chave, valor); // Só adiciona o parâmetro se ele não estiver vazio
  });
  const texto = consulta.toString();
  return texto ? `${caminho}?${texto}` : caminho; // Junta o caminho com os parâmetros se existirem
}

function mostrarAviso(mensagem, tipo = "info") { // Cria e exibe uma notificação flutuante (toast) no canto da tela por 4,5 segundos
  const aviso = document.createElement("div"); // Cria a div da notificação
  aviso.className = `aviso aviso--${tipo}`; // Aplica a cor conforme o tipo ('info', 'sucesso' ou 'erro')
  aviso.textContent = mensagem; // Define o texto seguro
  $("#avisos").appendChild(aviso); // Insere na área de avisos do HTML
  setTimeout(() => aviso.remove(), 4500); // Remove automaticamente após 4,5 segundos
}

const CONFIG_PADRAO = { tema: "dark", fonte: 100, ordenacao: "menor-preco" }; // Configurações iniciais padrão do usuário
function lerConfig() { return { ...CONFIG_PADRAO, ...lerArmazenamento(CHAVES.config, {}) }; } // Junta o padrão com o que o usuário já salvou
function salvarConfig(parcial) { salvarArmazenamento(CHAVES.config, { ...lerConfig(), ...parcial }); } // Atualiza apenas a configuração alterada


/* ============================================================ */
/* 2. ROTEADOR (NAVEGAÇÃO ENTRE PÁGINAS) [roteador]              */
/* ============================================================ */
const PAGINAS = ["home", "resultados", "categorias", "produto", "ofertas", "favoritos", "alertas", "login", "perfil", "contato"]; // Lista de todas as telas válidas da SPA

const TITULOS = { // Títulos que aparecem na aba do navegador conforme a página aberta
  home: "Comparador de preços gamer", resultados: "Comparar preços", categorias: "Categorias",
  produto: "Produto", ofertas: "Ofertas", favoritos: "Favoritos", alertas: "Alertas de preço",
  login: "Entrar ou cadastrar", perfil: "Meu perfil", contato: "Contato"
};

function lerRota() { // Lê a hash da URL (ex: "#/produto/rtx-4060") e separa página, parâmetro e filtros
  const hash = location.hash.replace(/^#\/?/, ""); // Remove o "#/" do início
  const [caminho, textoConsulta = ""] = hash.split("?"); // Separa o caminho dos parâmetros após "?"
  const [pagina, ...resto] = caminho.split("/"); // Separa o nome da página do ID (ex: "produto" e "rtx-4060")
  return { pagina: pagina || "home", parametro: resto.join("/"), consulta: new URLSearchParams(textoConsulta) };
}

function navegar(destino) { // Muda a URL para navegar entre telas sem recarregar a página
  if (location.hash === "#" + destino) {
    renderizarRota(); // Se já estiver na mesma rota, apenas redesenha o conteúdo
  } else {
    location.hash = destino; // Altera o hash da URL, o que dispara o evento 'hashchange'
  }
}

function executarRenderizador(rota) { // Mapeia cada nome de página para a função que desenha seu conteúdo na tela
  const renderizadores = {
    home: renderizarHome, resultados: renderizarResultados, categorias: renderizarCategorias,
    produto: renderizarProduto, ofertas: renderizarOfertas, favoritos: renderizarFavoritos,
    alertas: renderizarAlertas, login: renderizarLogin, perfil: renderizarPerfil, contato: () => {}
  };
  const pagina = PAGINAS.includes(rota.pagina) ? rota.pagina : "home"; // Se a rota não existir, cai na 'home'
  renderizadores[pagina](rota); // Executa a função correspondente
}

function atualizarPaginaAtual() { // Redesenha a tela atual sem rolar para o topo (usado ao favoritar ou remover alerta)
  executarRenderizador(lerRota());
}

function renderizarRota() { // Controla a troca de telas: esconde as antigas, mostra a atual e atualiza o menu
  const rota = lerRota();
  const pagina = PAGINAS.includes(rota.pagina) ? rota.pagina : "home";

  $$(".pagina").forEach((secao) => { secao.hidden = secao.id !== "pagina-" + pagina; }); // Esconde todas as <section> exceto a da página ativa
  $$("[data-pagina]").forEach((link) => { // Destaca o link ativo no menu superior
    if (link.dataset.pagina === pagina || (pagina === "perfil" && link.dataset.pagina === "login")) {
      link.setAttribute("aria-current", "page"); // Atributo que o CSS usa para marcar a borda do item ativo
    } else {
      link.removeAttribute("aria-current");
    }
  });

  fecharMenuMobile(); // Fecha o menu hambúrguer caso estivesse aberto no celular
  executarRenderizador(rota); // Monta o conteúdo da nova página
  document.title = `${TITULOS[pagina]} — GGPRICE`; // Atualiza o título da aba do navegador
  window.scrollTo(0, 0); // Rola a página de volta para o topo
  $("#conteudo").focus({ preventScroll: true }); // Move o foco para o conteúdo principal (acessibilidade)
}

function alternarMenuMobile() { // Abre ou fecha o menu no celular ao clicar no botão ☰
  const botao = $("#botaoMenu");
  const aberto = $("#menuPrincipal").classList.toggle("menu--aberto");
  botao.setAttribute("aria-expanded", String(aberto));
}
function fecharMenuMobile() { // Garante que o menu mobile fique fechado
  $("#menuPrincipal").classList.remove("menu--aberto");
  $("#botaoMenu").setAttribute("aria-expanded", "false");
}


/* ============================================================ */
/* 3. PESQUISA DE PRODUTOS [busca]                               */
/* ============================================================ */

function buscarProdutos(termo, categoria = "") { // Filtra os produtos que contêm TODAS as palavras digitadas e batem com a categoria
  const palavras = normalizarTexto(termo).split(/\s+/).filter(Boolean); // Divide a busca por espaços (ex: ["rtx", "4060"])
  return PRODUTOS.filter((produto) => {
    const nomeCategoria = buscarCategoria(produto.categoria).nome;
    const texto = normalizarTexto(`${produto.nome} ${produto.marca} ${produto.modelo} ${nomeCategoria}`); // Junta tudo em um texto pesquisável
    const combinaTexto = palavras.every((palavra) => texto.includes(palavra)); // Exige que todas as palavras estejam presentes
    const combinaCategoria = !categoria || produto.categoria === categoria; // Verifica o filtro de categoria
    return combinaTexto && combinaCategoria;
  });
}

function tratarEnvioPesquisa(evento) { // Captura o envio dos formulários de busca, salva no histórico e abre a tela de resultados
  evento.preventDefault(); // Impede o navegador de recarregar a página ao enviar o <form>
  const campo = $("input[type='search']", evento.currentTarget); // Pega o input dentro do formulário enviado
  const termo = campo.value.trim(); // Remove espaços sobrando nas pontas

  if (!termo) { // Se o campo estiver vazio, avisa e foca nele
    mostrarAviso("Digite o nome de um produto para pesquisar.", "erro");
    campo.focus();
    return;
  }
  salvarPesquisaNoHistorico(termo); // Salva o termo nas pesquisas recentes
  navegar(montarUrl("/resultados", { q: termo })); // Redireciona para #/resultados?q=termo
}

function preencherSugestoes() { // Popula o <datalist> com os nomes de todos os produtos para autocompletar na digitação
  $("#sugestoesProdutos").innerHTML = PRODUTOS.map((p) => `<option value="${escaparHtml(p.nome)}"></option>`).join("");
}


/* ============================================================ */
/* 4. FILTROS E ORDENAÇÃO [filtros]                              */
/* ============================================================ */

function ordenarProdutos(lista, ordem) { // Retorna uma cópia ordenada da lista conforme o critério escolhido no <select>
  const criterios = {
    "menor-preco": (a, b) => a.menorPreco - b.menorPreco, // Ordem crescente de preço
    "maior-preco": (a, b) => b.menorPreco - a.menorPreco, // Ordem decrescente de preço
    "maior-desconto": (a, b) => b.descontoPercentual - a.descontoPercentual, // Maior % de desconto primeiro
    "maior-economia": (a, b) => b.economiaMaxima - a.economiaMaxima, // Maior diferença em R$ entre lojas primeiro
    "nome": (a, b) => a.nome.localeCompare(b.nome, "pt-BR") // Ordem alfabética A-Z considerando acentos
  };
  return [...lista].sort(criterios[ordem] || criterios["menor-preco"]); // '[...lista]' evita alterar a ordem da lista original
}

function preencherSelectCategorias(select, selecionada = "") { // Preenche os menus <select> com todas as categorias do site
  select.innerHTML =
    `<option value="">Todas as categorias</option>` +
    CATEGORIAS.map((c) => `<option value="${c.id}">${c.nome}</option>`).join("");
  select.value = selecionada; // Mantém selecionada a categoria que já estava filtrada
}

function aplicarFiltrosResultados() { // Atualiza a URL da página de resultados quando o usuário muda categoria ou ordenação
  const termo = lerRota().consulta.get("q") || "";
  navegar(montarUrl("/resultados", {
    q: termo,
    cat: $("#filtroCategoriaResultados").value,
    ordem: $("#ordemResultados").value
  }));
}

function aplicarFiltrosOfertas() { // Atualiza a URL da página de ofertas quando o usuário muda categoria ou ordenação
  navegar(montarUrl("/ofertas", {
    cat: $("#filtroCategoriaOfertas").value,
    ordem: $("#ordemOfertas").value
  }));
}


/* ============================================================ */
/* 5. CARDS DE PRODUTO [cards]                                   */
/* ============================================================ */
function criarCardProduto(produto) { // Monta o HTML padrão de um card de produto usado nas vitrines
  const loja = buscarLoja(produto.precos[0].lojaId); // Pega a loja mais barata (posição 0, pois já está ordenado)
  const categoria = buscarCategoria(produto.categoria);
  const nome = escaparHtml(produto.nome);

  return `
    <article class="card">
      <div class="card__imagem">
        <img src="${produto.imagem}" alt="${nome}" width="400" height="300" loading="lazy">
        <span class="selo selo--desconto">-${produto.descontoPercentual}%</span>
      </div>
      <div class="card__corpo">
        <p class="card__categoria">${categoria.nome}</p>
        <h3 class="card__titulo"><a href="#/produto/${produto.id}">${nome}</a></h3>
        <p class="card__marca">${produto.marca} · ${produto.modelo}</p>
        <p class="card__precos">
          <span class="preco-antigo"><span class="sr-only">Preço anterior: </span>${formatarPreco(produto.precoAnterior)}</span>
          <span class="preco-atual"><span class="sr-only">Menor preço: </span>${formatarPreco(produto.menorPreco)}</span>
        </p>
        <p class="card__loja">Menor preço em <strong>${loja.nome}</strong></p>
        <div class="card__acoes">
          <a class="botao botao--primario" href="#/produto/${produto.id}">Comparar preços</a>
          ${criarBotaoFavorito(produto, false)}
        </div>
      </div>
    </article>`;
}

function criarGradeProdutos(lista) { // Converte uma lista de produtos em vários cards HTML juntos
  return lista.map(criarCardProduto).join("");
}

function criarCardCategoria(categoria, atual = false) { // Monta o botão/card de uma categoria com ícone e contagem de produtos
  const quantidade = PRODUTOS.filter((p) => p.categoria === categoria.id).length; // Conta quantos itens existem nessa categoria
  return `
    <a class="card-categoria" href="#/categorias?cat=${categoria.id}" ${atual ? 'aria-current="true"' : ""}>
      <span class="card-categoria__icone" aria-hidden="true">${categoria.icone}</span>
      <span>${categoria.nome}</span>
      <span class="card-categoria__quantidade">${quantidade} produtos</span>
    </a>`;
}


/* ============================================================ */
/* 6. IDENTIFICAÇÃO DO MENOR PREÇO [menorpreco]                  */
/* ============================================================ */

function identificarMenorOferta(produto) { // Percorre as lojas do produto e devolve a oferta com o menor preço
  return produto.precos.reduce((menor, oferta) => (oferta.preco < menor.preco ? oferta : menor));
}

function calcularDiferenca(preco, menorPreco) { // Calcula quanto uma oferta custa a mais que a mais barata (em R$ e em %)
  const valor = preco - menorPreco;
  return { valor, percentual: menorPreco > 0 ? (valor / menorPreco) * 100 : 0 };
}


/* ============================================================ */
/* 7. COMPARAÇÃO DE PREÇOS [comparacao]                          */
/* ============================================================ */

function criarTabelaComparacao(produto) { // Gera a tabela HTML comparando todas as lojas do produto do menor ao maior preço
  const menor = identificarMenorOferta(produto);
  const ofertasOrdenadas = [...produto.precos].sort((a, b) => a.preco - b.preco);
  const nome = escaparHtml(produto.nome);

  const linhas = ofertasOrdenadas.map((oferta) => { // Cria uma linha <tr> para cada loja
    const loja = buscarLoja(oferta.lojaId);
    const ehMenor = oferta.lojaId === menor.lojaId; // Verifica se esta linha é a do menor preço
    const diferenca = calcularDiferenca(oferta.preco, menor.preco);
    const textoDiferenca = ehMenor
      ? "—" // A mais barata não tem diferença para ela mesma
      : `+ ${formatarPreco(diferenca.valor)} (+${diferenca.percentual.toFixed(1).replace(".", ",")}%)`;

    return `
      <tr class="${ehMenor ? "linha-menor" : ""}">
        <td class="loja">${loja.nome} ${ehMenor ? '<span class="selo selo--menor">MENOR PREÇO</span>' : ""}</td>
        <td class="num preco-tabela">${formatarPreco(oferta.preco)}</td>
        <td class="num diferenca">${textoDiferenca}</td>
        <td class="num">
          <a class="botao ${ehMenor ? "botao--primario" : ""}" href="${loja.url}" target="_blank" rel="noopener noreferrer">
            Ver oferta<span class="sr-only"> de ${nome} na ${loja.nome} (abre em nova aba)</span>
          </a>
        </td>
      </tr>`;
  }).join("");

  return `
    <div class="tabela-rolagem">
      <table class="tabela-precos">
        <caption class="sr-only">Preços de ${nome} em cada loja, do menor para o maior</caption>
        <thead>
          <tr>
            <th scope="col">Loja</th>
            <th scope="col" class="num">Preço</th>
            <th scope="col" class="num">Diferença</th>
            <th scope="col" class="num"><span class="sr-only">Link da oferta</span></th>
          </tr>
        </thead>
        <tbody>${linhas}</tbody>
      </table>
    </div>`;
}

function criarResultadoComparacao(produto) { // Monta o bloco completo de cada item na página de resultados (foto + specs + tabela)
  const nome = escaparHtml(produto.nome);
  const economia = produto.economiaMaxima;
  return `
    <article class="resultado">
      <div class="resultado__imagem">
        <img src="${produto.imagem}" alt="${nome}" width="400" height="300" loading="lazy">
      </div>
      <div class="resultado__conteudo">
        <h2 class="resultado__titulo"><a href="#/produto/${produto.id}">${nome}</a></h2>
        <p class="card__marca">${produto.marca} · Modelo ${produto.modelo} · ${buscarCategoria(produto.categoria).nome}</p>
        <ul class="lista-specs">${produto.specs.map((s) => `<li>${escaparHtml(s)}</li>`).join("")}</ul>
        ${criarTabelaComparacao(produto)}
        <p class="diferenca" style="margin-top:.75rem">
          Diferença entre a loja mais cara e a mais barata: <strong>${formatarPreco(economia)}</strong>.
        </p>
        <div class="card__acoes" style="max-width:380px">
          <a class="botao botao--primario" href="#/produto/${produto.id}">Ver página do produto</a>
          ${criarBotaoFavorito(produto, false)}
        </div>
      </div>
    </article>`;
}


/* ============================================================ */
/* 8. SISTEMA DE FAVORITOS [favoritos]                           */
/* ============================================================ */
function lerFavoritos() { return lerArmazenamento(CHAVES.favoritos, []); } // Retorna a lista de IDs favoritados no localStorage
function ehFavorito(id) { return lerFavoritos().includes(id); } // Verifica se um produto específico está favoritado

function criarBotaoFavorito(produto, comTexto) { // Cria o botão de coração (apenas ícone nos cards ou ícone + texto na página do produto)
  const ativo = ehFavorito(produto.id);
  return `
    <button type="button" class="botao ${comTexto ? "" : "botao--icone"} botao-favorito" data-favorito="${produto.id}"
            aria-pressed="${ativo}" aria-label="Favoritar ${escaparHtml(produto.nome)}">
      <span class="botao-favorito__icone" aria-hidden="true">${ativo ? "♥" : "♡"}</span>
      ${comTexto ? `<span class="botao-favorito__texto">${ativo ? "Favoritado" : "Favoritar"}</span>` : ""}
    </button>`;
}

function alternarFavorito(id) { // Adiciona ou remove o ID do produto nos favoritos e atualiza a tela
  const favoritos = lerFavoritos();
  const produto = buscarProdutoPorId(id);
  if (favoritos.includes(id)) {
    salvarArmazenamento(CHAVES.favoritos, favoritos.filter((f) => f !== id)); // Remove o ID da lista
    mostrarAviso(`Removido dos favoritos: ${produto.nome}`);
  } else {
    salvarArmazenamento(CHAVES.favoritos, [...favoritos, id]); // Adiciona o ID na lista
    mostrarAviso(`Adicionado aos favoritos: ${produto.nome}`, "sucesso");
  }
  atualizarBotoesFavorito(); // Atualiza todos os corações e o contador do menu
  const pagina = lerRota().pagina;
  if (pagina === "favoritos" || pagina === "perfil") atualizarPaginaAtual(); // Se estiver na aba favoritos/perfil, remove o card na hora
}

function atualizarBotoesFavorito() { // Sincroniza o estado visual de todos os botões de favorito e o número no cabeçalho
  $$("[data-favorito]").forEach((botao) => {
    const ativo = ehFavorito(botao.dataset.favorito);
    botao.setAttribute("aria-pressed", String(ativo));
    const icone = $(".botao-favorito__icone", botao);
    const texto = $(".botao-favorito__texto", botao);
    if (icone) icone.textContent = ativo ? "♥" : "♡"; // Coração cheio se ativo, vazio se não
    if (texto) texto.textContent = ativo ? "Favoritado" : "Favoritar";
  });
  const total = lerFavoritos().length;
  const contador = $("#contadorFavoritos");
  contador.textContent = total; // Atualiza o número no badge do menu superior
  contador.setAttribute("aria-label", `${total} ${total === 1 ? "favorito" : "favoritos"}`);
}

function renderizarFavoritos() { // Desenha a página #/favoritos com os produtos salvos
  const produtos = lerFavoritos().map(buscarProdutoPorId).filter(Boolean); // Converte os IDs salvos nos objetos completos dos produtos
  $("#gradeFavoritos").innerHTML = produtos.length
    ? criarGradeProdutos(produtos)
    : `<div class="vazio" style="grid-column:1/-1">
         <p>Você ainda não favoritou nenhum produto.</p>
         <a class="botao botao--primario" href="#/categorias">Explorar produtos</a>
       </div>`;
}


/* ============================================================ */
/* 9. HISTÓRICO DE PESQUISAS [historico]                         */
/* ============================================================ */
function lerHistorico() { return lerArmazenamento(CHAVES.historico, []); } // Lê os últimos termos pesquisados

function salvarPesquisaNoHistorico(termo) { // Salva o termo no topo da lista (máximo de 10 itens sem repetir)
  const historico = lerHistorico().filter((t) => normalizarTexto(t) !== normalizarTexto(termo)); // Remove duplicata se já existia
  historico.unshift(termo); // Coloca o termo mais recente na primeira posição
  salvarArmazenamento(CHAVES.historico, historico.slice(0, 10)); // Mantém apenas os 10 primeiros
}

function limparHistorico() { // Apaga todo o histórico de busca do navegador
  salvarArmazenamento(CHAVES.historico, []);
  mostrarAviso("Histórico de pesquisas apagado.");
  atualizarPaginaAtual();
}

function criarChipsHistorico() { // Transforma cada termo salvo em uma tag clicável (chip)
  return lerHistorico().map((termo) =>
    `<li><a class="chip" href="#/resultados?q=${encodeURIComponent(termo)}">${escaparHtml(termo)}</a></li>`
  ).join("");
}

function renderizarPesquisasRecentes() { // Mostra ou esconde a barra de pesquisas recentes abaixo da busca na home
  const historico = lerHistorico();
  $("#pesquisasRecentesHome").hidden = historico.length === 0;
  $("#listaPesquisasRecentes").innerHTML = criarChipsHistorico();
}


/* ============================================================ */
/* 10. ALERTAS DE PREÇO [alertas]                                */
/* ============================================================ */
function lerAlertas() { return lerArmazenamento(CHAVES.alertas, []); } // Lê os alertas de preço salvos no localStorage

function calcularStatusAlerta(alerta) { // Compara o preço desejado pelo usuário com o menor preço atual do produto
  const produto = buscarProdutoPorId(alerta.produtoId);
  const precoAtual = produto.menorPreco;
  return { produto, precoAtual, atingido: precoAtual <= alerta.precoDesejado }; // 'atingido' vira true se o preço baixou até o alvo
}

function criarListaAlertas(alertas, comAcoes) { // Gera os cards dos alertas cadastrados com selo de status e botão de remover
  if (!alertas.length) {
    return `<div class="vazio"><p>Nenhum alerta cadastrado.</p>${comAcoes ? "" : '<a class="botao" href="#/alertas">Criar alerta</a>'}</div>`;
  }
  return alertas.map((alerta) => {
    const status = calcularStatusAlerta(alerta);
    const nome = escaparHtml(status.produto.nome);
    return `
      <article class="alerta-item ${status.atingido ? "alerta-item--atingido" : ""}">
        <h3><a href="#/produto/${status.produto.id}">${nome}</a></h3>
        <div class="alerta-item__dados">
          <span>Preço atual: <strong>${formatarPreco(status.precoAtual)}</strong></span>
          <span>Preço desejado: <strong>${formatarPreco(alerta.precoDesejado)}</strong></span>
          <span>${status.atingido
            ? '<span class="selo selo--ok">PREÇO ATINGIDO</span>'
            : '<span class="selo selo--info">Monitorando</span>'}</span>
        </div>
        ${comAcoes ? `
          <div class="alerta-item__acoes">
            <button type="button" class="botao botao--perigo" data-remover-alerta="${alerta.id}">Remover alerta</button>
          </div>` : ""}
      </article>`;
  }).join("");
}

function atualizarPrecoAtualDoFormulario() { // Mostra o menor preço atual do produto selecionado no formulário de alerta
  const produto = buscarProdutoPorId($("#alertaProduto").value);
  $("#alertaPrecoAtual").textContent = produto ? formatarPreco(produto.menorPreco) : "—";
}

function criarAlerta(evento) { // Valida o formulário e salva um novo alerta de preço no localStorage
  evento.preventDefault();
  const formulario = evento.currentTarget;
  limparErros(formulario);

  const campoProduto = $("#alertaProduto");
  const campoPreco = $("#alertaPreco");
  const produto = buscarProdutoPorId(campoProduto.value);
  const preco = parseFloat(campoPreco.value);

  definirErro(campoProduto, produto ? "" : "Escolha um produto.");
  if (produto) {
    if (Number.isNaN(preco) || preco <= 0) {
      definirErro(campoPreco, "Informe um preço desejado maior que zero.");
    } else if (preco >= produto.menorPreco) { // Só faz sentido criar alerta para um valor MENOR que o preço atual
      definirErro(campoPreco, `O preço desejado deve ser menor que o preço atual (${formatarPreco(produto.menorPreco)}).`);
    }
  }
  if (formulario.querySelector('[aria-invalid="true"]')) { focarPrimeiroErro(formulario); return; }

  const alertas = lerAlertas();
  alertas.push({ id: "a" + Date.now(), produtoId: produto.id, precoDesejado: preco, criadoEm: new Date().toISOString() }); // Usa Date.now() para gerar ID único
  salvarArmazenamento(CHAVES.alertas, alertas);
  campoPreco.value = "";
  mostrarAviso(`Alerta criado para ${produto.nome}: ${formatarPreco(preco)}.`, "sucesso");
  renderizarAlertas(lerRota()); // Atualiza a lista na tela
}

function removerAlerta(idAlerta) { // Exclui um alerta pelo ID e atualiza a tela
  salvarArmazenamento(CHAVES.alertas, lerAlertas().filter((a) => a.id !== idAlerta));
  mostrarAviso("Alerta removido.");
  atualizarPaginaAtual();
}


/* ============================================================ */
/* 11. LOGIN E CADASTRO [login]                                  */
/* ============================================================ */
function lerUsuarios() { return lerArmazenamento(CHAVES.usuarios, []); } // Lê a lista de contas cadastradas no navegador
function lerSessao() { return lerArmazenamento(CHAVES.sessao, null); } // Lê qual usuário está logado no momento

function gerarHashSenha(texto) { // Embaralha a senha em um código hexadecimal (simulação educativa para não salvar texto puro)
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < texto.length; i++) {
    const c = texto.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}

function emailValido(email) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email); } // Verifica com Regex se o texto tem formato de e-mail

function cadastrarUsuario(evento) { // Valida os dados de cadastro, cria a conta e já faz login automático
  evento.preventDefault();
  const formulario = evento.currentTarget;
  limparErros(formulario);

  const campoNome = $("#cadNome"), campoEmail = $("#cadEmail"), campoSenha = $("#cadSenha"), campoConfirma = $("#cadConfirma");
  const nome = campoNome.value.trim();
  const email = campoEmail.value.trim().toLowerCase();

  definirErro(campoNome, nome.length >= 2 ? "" : "Informe seu nome (mínimo de 2 letras).");
  if (!emailValido(email)) definirErro(campoEmail, "Informe um e-mail válido, como nome@exemplo.com.");
  else if (lerUsuarios().some((u) => u.email === email)) definirErro(campoEmail, "Este e-mail já está cadastrado.");
  definirErro(campoSenha, campoSenha.value.length >= 8 ? "" : "A senha deve ter no mínimo 8 caracteres.");
  definirErro(campoConfirma, campoConfirma.value === campoSenha.value && campoConfirma.value ? "" : "As senhas não coincidem.");

  if (formulario.querySelector('[aria-invalid="true"]')) { focarPrimeiroErro(formulario); return; }

  const usuarios = lerUsuarios();
  usuarios.push({ nome, email, senhaHash: gerarHashSenha(campoSenha.value), criadoEm: new Date().toISOString() });
  salvarArmazenamento(CHAVES.usuarios, usuarios); // Grava o novo usuário
  salvarArmazenamento(CHAVES.sessao, { nome, email }); // Inicia a sessão logada
  formulario.reset();
  atualizarMenuConta(); // Troca "Entrar" por "Olá, Nome"
  mostrarAviso(`Conta criada! Bem-vindo(a), ${nome}.`, "sucesso");
  navegar("/perfil"); // Leva para a página de perfil
}

function entrarNaConta(evento) { // Verifica e-mail e senha salvos no localStorage e autentica o usuário
  evento.preventDefault();
  const formulario = evento.currentTarget;
  limparErros(formulario);

  const campoEmail = $("#entrarEmail"), campoSenha = $("#entrarSenha");
  const email = campoEmail.value.trim().toLowerCase();

  if (!emailValido(email)) definirErro(campoEmail, "Informe um e-mail válido.");
  definirErro(campoSenha, campoSenha.value ? "" : "Informe sua senha.");
  if (formulario.querySelector('[aria-invalid="true"]')) { focarPrimeiroErro(formulario); return; }

  const usuario = lerUsuarios().find((u) => u.email === email && u.senhaHash === gerarHashSenha(campoSenha.value));
  if (!usuario) {
    definirErro(campoSenha, "E-mail ou senha incorretos.");
    campoSenha.focus();
    return;
  }
  salvarArmazenamento(CHAVES.sessao, { nome: usuario.nome, email: usuario.email });
  formulario.reset();
  atualizarMenuConta();
  mostrarAviso(`Olá, ${usuario.nome}!`, "sucesso");
  navegar("/perfil");
}

function recuperarSenha(evento) { // Valida o e-mail no painel de recuperação e exibe aviso informativo
  evento.preventDefault();
  const formulario = evento.currentTarget;
  limparErros(formulario);
  const campo = $("#recEmail");
  if (!emailValido(campo.value.trim())) { definirErro(campo, "Informe um e-mail válido."); campo.focus(); return; }
  mostrarAviso("A recuperação de senha por e-mail ainda não está disponível.");
  formulario.reset();
}

function sairDaConta() { // Encerra a sessão removendo-a do localStorage e volta para a home
  localStorage.removeItem(CHAVES.sessao);
  atualizarMenuConta();
  mostrarAviso("Você saiu da conta.");
  navegar("/home");
}

function atualizarMenuConta() { // Atualiza o botão do menu superior entre "Entrar" e "Olá, PrimeiroNome"
  const sessao = lerSessao();
  const link = $("#linkConta");
  link.textContent = sessao ? `Olá, ${sessao.nome.split(" ")[0]}` : "Entrar";
  link.setAttribute("href", sessao ? "#/perfil" : "#/login");
}

function mostrarAba(nome) { // Alterna entre os painéis "entrar", "cadastrar" e "recuperar" dentro da tela de login
  ["entrar", "cadastrar", "recuperar"].forEach((aba) => { $(`#painel-${aba}`).hidden = aba !== nome; });
  ["entrar", "cadastrar"].forEach((aba) => {
    const botao = $(`#aba-${aba}`);
    botao.setAttribute("aria-selected", String(aba === nome));
    botao.tabIndex = aba === nome ? 0 : -1;
  });
}

function renderizarLogin(rota) { // Abre a aba correta ao entrar na tela de login
  mostrarAba(rota.consulta.get("aba") || "entrar");
}

function renderizarPerfil() { // Monta toda a página de perfil reunindo favoritos, alertas, histórico e preferências
  const sessao = lerSessao();
  const alvo = $("#conteudoPerfil");

  if (!sessao) { // Se não houver usuário logado, exibe aviso pedindo para entrar
    alvo.innerHTML = `
      <div class="vazio" style="margin-top:2rem">
        <h1 class="pagina__titulo" style="margin-top:0">Meu perfil</h1>
        <p>Entre na sua conta para ver seu perfil.</p>
        <a class="botao botao--primario" href="#/login">Entrar ou cadastrar</a>
      </div>`;
    return;
  }

  const usuario = lerUsuarios().find((u) => u.email === sessao.email);
  const desde = usuario ? new Date(usuario.criadoEm).toLocaleDateString("pt-BR") : "—";
  const config = lerConfig();
  const favoritos = lerFavoritos().map(buscarProdutoPorId).filter(Boolean);
  const historico = lerHistorico();

  alvo.innerHTML = `
    <div class="perfil__cabecalho">
      <div class="perfil__avatar" aria-hidden="true">${escaparHtml(sessao.nome.charAt(0).toUpperCase())}</div>
      <div>
        <h1 class="pagina__titulo" style="margin:0">${escaparHtml(sessao.nome)}</h1>
        <p class="secao__texto" style="margin:0">${escaparHtml(sessao.email)} · Membro desde ${desde}</p>
      </div>
      <button type="button" class="botao" data-sair style="margin-left:auto">Sair da conta</button>
    </div>

    <section class="bloco" aria-labelledby="tPerfFav">
      <h2 id="tPerfFav">Produtos favoritos</h2>
      ${favoritos.length ? `<div class="grade">${criarGradeProdutos(favoritos)}</div>` : '<div class="vazio"><p>Nenhum favorito ainda.</p></div>'}
    </section>

    <section class="bloco" aria-labelledby="tPerfAlertas">
      <h2 id="tPerfAlertas">Alertas de preço cadastrados</h2>
      ${criarListaAlertas(lerAlertas(), true)}
    </section>

    <section class="bloco" aria-labelledby="tPerfHist">
      <h2 id="tPerfHist">Histórico de pesquisas</h2>
      ${historico.length
        ? `<ul class="recentes__lista" style="justify-content:flex-start">${criarChipsHistorico()}</ul>
           <p><button type="button" class="botao-link" data-limpar-historico>Limpar histórico</button></p>`
        : '<div class="vazio"><p>Você ainda não pesquisou nada.</p></div>'}
    </section>

    <section class="bloco" aria-labelledby="tPerfPref">
      <h2 id="tPerfPref">Preferências</h2>
      <div class="preferencias cartao">
        <div class="campo">
          <label for="prefTema">Tema</label>
          <select id="prefTema" data-preferencia="tema">
            <option value="dark" ${config.tema === "dark" ? "selected" : ""}>Escuro</option>
            <option value="light" ${config.tema === "light" ? "selected" : ""}>Claro</option>
          </select>
        </div>
        <div class="campo">
          <label for="prefFonte">Tamanho da fonte</label>
          <select id="prefFonte" data-preferencia="fonte">
            ${TAMANHOS_FONTE.map((t) => `<option value="${t}" ${config.fonte === t ? "selected" : ""}>${t}%</option>`).join("")}
          </select>
        </div>
        <div class="campo">
          <label for="prefOrdenacao">Ordenação padrão dos resultados</label>
          <select id="prefOrdenacao" data-preferencia="ordenacao">
            <option value="menor-preco" ${config.ordenacao === "menor-preco" ? "selected" : ""}>Menor preço</option>
            <option value="maior-economia" ${config.ordenacao === "maior-economia" ? "selected" : ""}>Maior economia entre lojas</option>
            <option value="nome" ${config.ordenacao === "nome" ? "selected" : ""}>Nome (A–Z)</option>
          </select>
        </div>
      </div>
    </section>`;
}

function salvarPreferencia(campo) { // Salva tema, fonte ou ordenação alterados dentro da página de perfil
  const tipo = campo.dataset.preferencia;
  if (tipo === "tema") aplicarTema(campo.value);
  if (tipo === "fonte") aplicarTamanhoFonte(parseFloat(campo.value));
  if (tipo === "ordenacao") salvarConfig({ ordenacao: campo.value });
  mostrarAviso("Preferência salva.", "sucesso");
}


/* ============================================================ */
/* 12. ALTERNÂNCIA DE TEMAS (CLARO/ESCURO) [temas]               */
/* ============================================================ */
function aplicarTema(tema) { // Muda o atributo data-theme no <html> (que altera as variáveis de cor no CSS) e troca o ícone sol/lua
  document.documentElement.setAttribute("data-theme", tema);
  salvarConfig({ tema });
  const botao = $("#botaoTema");
  const claro = tema === "light";
  botao.setAttribute("aria-pressed", String(claro));
  botao.setAttribute("aria-label", claro ? "Ativar modo escuro" : "Ativar modo claro");
  $("#iconeTema").textContent = claro ? "☾" : "☀";
}

function alternarTema() { // Inverte entre modo escuro e modo claro ao clicar no botão do cabeçalho
  aplicarTema(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark");
}


/* ============================================================ */
/* 13. ACESSIBILIDADE (TAMANHO DA FONTE) [acessibilidade]       */
/* ============================================================ */
const TAMANHOS_FONTE = [87.5, 100, 112.5, 125, 150]; // Escalas permitidas de tamanho da fonte (%)

function aplicarTamanhoFonte(porcentagem) { // Altera o font-size raiz do <html>; como o CSS usa 'rem', tudo escala junto
  document.documentElement.style.fontSize = porcentagem + "%";
  salvarConfig({ fonte: porcentagem });
  const indice = TAMANHOS_FONTE.indexOf(porcentagem);
  $("#botaoFonteMenos").disabled = indice <= 0; // Desativa o botão A- se já estiver no mínimo
  $("#botaoFonteMais").disabled = indice >= TAMANHOS_FONTE.length - 1; // Desativa o botão A+ se já estiver no máximo
}

function mudarTamanhoFonte(passo) { // Avança (+1) ou recua (-1) um nível na lista TAMANHOS_FONTE
  const atual = TAMANHOS_FONTE.indexOf(lerConfig().fonte);
  const novoIndice = Math.min(Math.max((atual === -1 ? 1 : atual) + passo, 0), TAMANHOS_FONTE.length - 1);
  aplicarTamanhoFonte(TAMANHOS_FONTE[novoIndice]);
  mostrarAviso(`Tamanho da fonte: ${TAMANHOS_FONTE[novoIndice]}%`);
}


/* ============================================================ */
/* 14. CARROSSEL DE PRODUTOS [carrossel]                         */
/* ============================================================ */
const carrossel = { indice: 0, total: 0, temporizador: null, pausado: false }; // Estado atual do carrossel da home

function criarSlideCarrossel(produto, posicao, total) { // Monta o HTML de cada slide do banner de destaque
  const loja = buscarLoja(produto.precos[0].lojaId);
  const nome = escaparHtml(produto.nome);
  return `
    <article class="carrossel__slide" role="group" aria-roledescription="slide" aria-label="${posicao + 1} de ${total}">
      <div class="carrossel__imagem">
        <img src="${produto.imagem}" alt="${nome}" width="400" height="300">
      </div>
      <div>
        <span class="selo selo--destaque">DESTAQUE</span>
        <h3 class="carrossel__titulo">${nome}</h3>
        <p class="carrossel__preco">${formatarPreco(produto.menorPreco)}</p>
        <p class="carrossel__loja">Menor preço em ${loja.nome} · <span class="selo selo--desconto">-${produto.descontoPercentual}%</span></p>
        <div class="carrossel__acoes">
          <a class="botao botao--primario" href="#/produto/${produto.id}">Comparar preços</a>
          ${criarBotaoFavorito(produto, true)}
        </div>
      </div>
    </article>`;
}

function mostrarSlide(indice) { // Move a faixa de slides com CSS translateX e atualiza os pontos indicadores
  carrossel.indice = (indice + carrossel.total) % carrossel.total; // Faz dar a volta (do último para o primeiro e vice-versa)
  $("#carrosselTrilho").style.transform = `translateX(-${carrossel.indice * 100}%)`; // Desliza horizontalmente
  $$(".carrossel__slide").forEach((slide, i) => {
    const ativo = i === carrossel.indice;
    slide.setAttribute("aria-hidden", String(!ativo));
    slide.inert = !ativo; // Impede que o usuário navegue com TAB para dentro de slides invisíveis
  });
  $$(".carrossel__ponto").forEach((ponto, i) => {
    if (i === carrossel.indice) ponto.setAttribute("aria-current", "true");
    else ponto.removeAttribute("aria-current");
  });
}

function iniciarRotacaoAutomatica() { // Troca o slide automaticamente a cada 6 segundos se não estiver pausado
  pararRotacaoAutomatica();
  if (carrossel.pausado) return;
  carrossel.temporizador = setInterval(() => mostrarSlide(carrossel.indice + 1), 6000);
}
function pararRotacaoAutomatica() { // Cancela o temporizador de troca automática
  clearInterval(carrossel.temporizador);
  carrossel.temporizador = null;
}

function alternarPausaCarrossel() { // Pausa ou retoma o carrossel ao clicar no botão ❚❚ / ▶
  carrossel.pausado = !carrossel.pausado;
  const botao = $("#carrosselPausa");
  botao.textContent = carrossel.pausado ? "▶" : "❚❚";
  botao.setAttribute("aria-label", carrossel.pausado ? "Retomar rotação automática" : "Pausar rotação automática");
  carrossel.pausado ? pararRotacaoAutomatica() : iniciarRotacaoAutomatica();
}

function iniciarCarrossel() { // Preenche o carrossel com os produtos marcados com 'destaque: true' e liga seus controles
  const destaques = PRODUTOS.filter((p) => p.destaque);
  carrossel.total = destaques.length;
  $("#carrosselTrilho").innerHTML = destaques.map((p, i) => criarSlideCarrossel(p, i, destaques.length)).join("");
  $("#carrosselPontos").innerHTML = destaques
    .map((_, i) => `<button type="button" class="carrossel__ponto" data-slide="${i}" aria-label="Ir para o destaque ${i + 1}"></button>`)
    .join("");

  $("#carrosselAnterior").addEventListener("click", () => { mostrarSlide(carrossel.indice - 1); iniciarRotacaoAutomatica(); });
  $("#carrosselProximo").addEventListener("click", () => { mostrarSlide(carrossel.indice + 1); iniciarRotacaoAutomatica(); });
  $("#carrosselPausa").addEventListener("click", alternarPausaCarrossel);
  $("#carrosselPontos").addEventListener("click", (e) => {
    const ponto = e.target.closest("[data-slide]");
    if (ponto) { mostrarSlide(Number(ponto.dataset.slide)); iniciarRotacaoAutomatica(); }
  });

  const area = $("#carrossel");
  area.addEventListener("mouseenter", pararRotacaoAutomatica); // Pausa ao passar o mouse em cima
  area.addEventListener("mouseleave", iniciarRotacaoAutomatica); // Retoma ao tirar o mouse
  area.addEventListener("focusin", pararRotacaoAutomatica);
  area.addEventListener("focusout", iniciarRotacaoAutomatica);
  area.addEventListener("keydown", (e) => { // Permite trocar slides usando as setas do teclado
    if (e.key === "ArrowLeft") mostrarSlide(carrossel.indice - 1);
    if (e.key === "ArrowRight") mostrarSlide(carrossel.indice + 1);
  });

  carrossel.pausado = window.matchMedia("(prefers-reduced-motion: reduce)").matches; // Respeita preferência do sistema contra animações
  if (carrossel.pausado) {
    $("#carrosselPausa").textContent = "▶";
    $("#carrosselPausa").setAttribute("aria-label", "Retomar rotação automática");
  }
  mostrarSlide(0);
  iniciarRotacaoAutomatica();
}


/* ============================================================ */
/* 15. FORMULÁRIOS: VALIDAÇÃO E CONTATO [formularios]            */
/* ============================================================ */

function definirErro(campo, mensagem) { // Exibe mensagem de erro abaixo do campo e marca aria-invalid para o CSS pintar a borda
  const elementoErro = document.getElementById("erro-" + campo.id);
  campo.setAttribute("aria-invalid", mensagem ? "true" : "false");
  if (elementoErro) elementoErro.textContent = mensagem || "";
  return !mensagem;
}

function limparErros(formulario) { // Limpa todos os avisos de erro antes de validar novamente
  $$("input, select, textarea", formulario).forEach((campo) => definirErro(campo, ""));
}

function focarPrimeiroErro(formulario) { // Leva o cursor diretamente para o primeiro campo com erro
  const campo = $('[aria-invalid="true"]', formulario);
  if (campo) campo.focus();
}

function enviarContato(evento) { // Valida o formulário de contato e salva a mensagem no localStorage
  evento.preventDefault();
  const formulario = evento.currentTarget;
  limparErros(formulario);
  $("#contatoSucesso").hidden = true;

  const nome = $("#contatoNome"), email = $("#contatoEmail"), assunto = $("#contatoAssunto"), mensagem = $("#contatoMensagem");
  definirErro(nome, nome.value.trim().length >= 2 ? "" : "Informe seu nome.");
  definirErro(email, emailValido(email.value.trim()) ? "" : "Informe um e-mail válido.");
  definirErro(assunto, assunto.value ? "" : "Escolha um assunto.");
  definirErro(mensagem, mensagem.value.trim().length >= 10 ? "" : "A mensagem deve ter pelo menos 10 caracteres.");

  if (formulario.querySelector('[aria-invalid="true"]')) { focarPrimeiroErro(formulario); return; }

  const mensagens = lerArmazenamento(CHAVES.mensagens, []);
  mensagens.push({ nome: nome.value.trim(), email: email.value.trim(), assunto: assunto.value, mensagem: mensagem.value.trim(), data: new Date().toISOString() });
  salvarArmazenamento(CHAVES.mensagens, mensagens);

  formulario.reset();
  const sucesso = $("#contatoSucesso");
  sucesso.textContent = "Mensagem salva neste navegador.";
  sucesso.hidden = false;
}


/* ============================================================ */
/* 16. GRÁFICO DE HISTÓRICO DE PREÇOS [graficos]                 */
/* ============================================================ */
const PERIODOS_GRAFICO = [ // Botões de filtro de período exibidos acima do gráfico na página do produto
  { dias: 7, rotulo: "Últimos 7 dias" },
  { dias: 30, rotulo: "Últimos 30 dias" },
  { dias: 90, rotulo: "Últimos 3 meses" },
  { dias: 180, rotulo: "Últimos 6 meses" }
];
const cacheHistorico = {}; // Guarda os dados já calculados em memória para não recalcular ao trocar de período

function gerarHistoricoPreco(produto) { // Simula 180 dias de variação de preço usando semente fixa (sempre os mesmos valores)
  if (cacheHistorico[produto.id]) return cacheHistorico[produto.id]; // Retorna do cache se já foi gerado

  const aleatorio = criarGeradorAleatorio(textoParaNumero(produto.id)); // Usa o ID do produto como semente fixa
  const valores = [];
  let preco = produto.menorPreco;
  for (let dia = 0; dia < 180; dia++) {
    valores.push(Math.round(preco * 100) / 100);
    const variacao = (aleatorio() - 0.48) * 0.035; // Pequena variação diária simulada
    preco = Math.min(Math.max(preco * (1 + variacao), produto.menorPreco * 0.97), produto.precoAnterior * 1.05);
  }
  valores.reverse(); // Inverte para que o último dia seja hoje

  const hoje = new Date();
  cacheHistorico[produto.id] = valores.map((valor, i) => { // Associa cada preço a uma data real retroativa
    const data = new Date(hoje);
    data.setDate(hoje.getDate() - (179 - i));
    return { data, valor };
  });
  return cacheHistorico[produto.id];
}

function formatarDataCurta(data) { // Formata data para "DD/MM" no eixo do gráfico
  return data.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

function desenharGrafico(container, pontos) { // Desenha um gráfico de linha vetorial (SVG) puro e configura o tooltip ao passar o mouse
  const largura = 640, altura = 260;
  const margem = { esq: 82, dir: 16, topo: 16, base: 30 };
  const larguraUtil = largura - margem.esq - margem.dir;
  const alturaUtil = altura - margem.topo - margem.base;

  const valores = pontos.map((p) => p.valor);
  let minimo = Math.min(...valores), maximo = Math.max(...valores);
  if (maximo - minimo < 1) { minimo -= 1; maximo += 1; }
  const folga = (maximo - minimo) * 0.08;
  minimo -= folga; maximo += folga;

  const posX = (i) => margem.esq + (i * larguraUtil) / (pontos.length - 1); // Converte o dia em coordenada X
  const posY = (valor) => margem.topo + ((maximo - valor) / (maximo - minimo)) * alturaUtil; // Converte o preço em coordenada Y

  const caminho = pontos.map((p, i) => `${i ? "L" : "M"}${posX(i).toFixed(1)} ${posY(p.valor).toFixed(1)}`).join(" "); // Linha do gráfico SVG
  const fundoY = margem.topo + alturaUtil;
  const area = `${caminho} L${posX(pontos.length - 1).toFixed(1)} ${fundoY} L${posX(0).toFixed(1)} ${fundoY} Z`; // Área sombreada abaixo da linha

  let grade = ""; // Linhas horizontais de referência e valores no eixo Y
  for (let k = 0; k < 4; k++) {
    const valor = maximo - (k * (maximo - minimo)) / 3;
    const y = posY(valor).toFixed(1);
    grade += `<line class="grafico__grade" x1="${margem.esq}" x2="${largura - margem.dir}" y1="${y}" y2="${y}"/>` +
             `<text class="grafico__texto" x="${margem.esq - 8}" y="${Number(y) + 4}" text-anchor="end">${formatarPreco(valor)}</text>`;
  }

  const menor = Math.min(...valores), maior = Math.max(...valores);
  const media = valores.reduce((soma, v) => soma + v, 0) / valores.length;
  const variacao = ((valores[valores.length - 1] - valores[0]) / valores[0]) * 100;
  const descricao = `Gráfico de linha do histórico de preços. Menor valor ${formatarPreco(menor)}, maior valor ${formatarPreco(maior)}.`;

  container.innerHTML = `
    <svg class="grafico__svg" viewBox="0 0 ${largura} ${altura}" role="img" aria-label="${descricao}">
      <defs>
        <linearGradient id="gradienteGrafico" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="var(--roxo)" stop-opacity="0.35"/>
          <stop offset="1" stop-color="var(--roxo)" stop-opacity="0"/>
        </linearGradient>
      </defs>
      ${grade}
      <path class="grafico__area" d="${area}"/>
      <path class="grafico__linha" d="${caminho}"/>
      <text class="grafico__texto" x="${margem.esq}" y="${altura - 8}">${formatarDataCurta(pontos[0].data)}</text>
      <text class="grafico__texto" x="${largura - margem.dir}" y="${altura - 8}" text-anchor="end">${formatarDataCurta(pontos[pontos.length - 1].data)}</text>
      <g class="grafico__interativo" style="visibility:hidden">
        <line class="grafico__guia" id="graficoGuia" y1="${margem.topo}" y2="${fundoY}"/>
        <circle class="grafico__ponto" id="graficoPonto" r="5"/>
        <g id="graficoDica">
          <rect class="grafico__dica-fundo" id="graficoDicaFundo" height="24" rx="6"/>
          <text class="grafico__dica-texto" id="graficoDicaTexto" x="8" y="16"></text>
        </g>
      </g>
    </svg>
    <dl class="grafico__resumo">
      <div><dt>Menor preço no período</dt><dd>${formatarPreco(menor)}</dd></div>
      <div><dt>Maior preço no período</dt><dd>${formatarPreco(maior)}</dd></div>
      <div><dt>Preço médio</dt><dd>${formatarPreco(media)}</dd></div>
      <div><dt>Variação no período</dt><dd>${variacao >= 0 ? "+" : ""}${variacao.toFixed(1).replace(".", ",")}%</dd></div>
    </dl>
    <p class="grafico__nota">Passe o mouse (ou toque) no gráfico para ver os valores.</p>`;

  const svg = $(".grafico__svg", container);
  const camada = $(".grafico__interativo", svg);
  const mostrarPonto = (evento) => { // Calcula qual dia está mais próximo do cursor e move o ponto + balão de preço
    const caixa = svg.getBoundingClientRect();
    const x = ((evento.clientX - caixa.left) / caixa.width) * largura;
    let i = Math.round(((x - margem.esq) / larguraUtil) * (pontos.length - 1));
    i = Math.min(Math.max(i, 0), pontos.length - 1);

    const cx = posX(i), cy = posY(pontos[i].valor);
    $("#graficoGuia", svg).setAttribute("x1", cx);
    $("#graficoGuia", svg).setAttribute("x2", cx);
    $("#graficoPonto", svg).setAttribute("cx", cx);
    $("#graficoPonto", svg).setAttribute("cy", cy);

    const texto = $("#graficoDicaTexto", svg);
    texto.textContent = `${formatarDataCurta(pontos[i].data)} · ${formatarPreco(pontos[i].valor)}`;
    const larguraDica = texto.getComputedTextLength() + 16;
    $("#graficoDicaFundo", svg).setAttribute("width", larguraDica);
    const dicaX = Math.min(Math.max(cx - larguraDica / 2, margem.esq), largura - margem.dir - larguraDica);
    $("#graficoDica", svg).setAttribute("transform", `translate(${dicaX} 2)`);
    camada.style.visibility = "visible";
  };
  svg.addEventListener("pointermove", mostrarPonto);
  svg.addEventListener("pointerdown", mostrarPonto);
  svg.addEventListener("pointerleave", () => { camada.style.visibility = "hidden"; });
}

function mostrarGraficoDoProduto(produto, dias) { // Recorta os últimos N dias do histórico e atualiza o gráfico na tela
  const pontos = gerarHistoricoPreco(produto).slice(-dias);
  desenharGrafico($("#areaGrafico"), pontos);
  $$("[data-periodo]").forEach((botao) => {
    botao.setAttribute("aria-pressed", String(Number(botao.dataset.periodo) === dias)); // Destaca o botão do período ativo
  });
}


/* ============================================================ */
/* 17. RENDERIZAÇÃO DAS PÁGINAS [paginas]                        */
/* ============================================================ */

function renderizarHome() { // Atualiza apenas as partes dinâmicas da home (pesquisas recentes e corações)
  renderizarPesquisasRecentes();
  atualizarBotoesFavorito();
}

function montarVitrinesDaHome() { // Preenche uma única vez as grades estáticas da página inicial
  $("#gradeCategoriasHome").innerHTML = CATEGORIAS.map((c) => criarCardCategoria(c)).join("");
  $("#gradePopulares").innerHTML = criarGradeProdutos(PRODUTOS.filter((p) => p.popular).slice(0, 8));
  $("#gradeMelhoresOfertas").innerHTML = criarGradeProdutos(ordenarProdutos(PRODUTOS, "maior-economia").slice(0, 4));
  $("#gradeMaioresDescontos").innerHTML = criarGradeProdutos(ordenarProdutos(PRODUTOS, "maior-desconto").slice(0, 4));
  $("#gradeLancamentos").innerHTML = criarGradeProdutos(PRODUTOS.filter((p) => p.lancamento));
}

function renderizarResultados(rota) { // Filtra, ordena e desenha a lista de produtos encontrados na pesquisa
  const termo = (rota.consulta.get("q") || "").trim();
  const categoria = rota.consulta.get("cat") || "";
  const ordem = rota.consulta.get("ordem") || lerConfig().ordenacao;

  $("#campoPesquisaResultados").value = termo;
  preencherSelectCategorias($("#filtroCategoriaResultados"), categoria);
  $("#ordemResultados").value = ordem;

  const lista = ordenarProdutos(buscarProdutos(termo, categoria), ordem);
  $("#resumoResultados").textContent = termo
    ? `${lista.length} ${lista.length === 1 ? "produto encontrado" : "produtos encontrados"} para "${termo}".`
    : `${lista.length} produtos listados.`;

  if (lista.length) {
    $("#listaResultados").innerHTML = lista.map(criarResultadoComparacao).join("");
  } else {
    $("#listaResultados").innerHTML = `
      <div class="vazio">
        <p>Nenhum produto encontrado. Tente outro nome, marca ou modelo.</p>
      </div>
      <h2 class="secao__titulo">Produtos populares</h2>
      <div class="grade">${criarGradeProdutos(PRODUTOS.filter((p) => p.popular).slice(0, 4))}</div>`;
  }
}

function renderizarCategorias(rota) { // Desenha a página de categorias (mostra todas ou filtra só a selecionada)
  const escolhida = rota.consulta.get("cat") || "";
  $("#gradeCategorias").innerHTML = CATEGORIAS.map((c) => criarCardCategoria(c, c.id === escolhida)).join("");

  const categoriasExibidas = escolhida ? CATEGORIAS.filter((c) => c.id === escolhida) : CATEGORIAS;
  $("#conteudoCategorias").innerHTML =
    (escolhida ? `<p style="margin-top:1.5rem"><a href="#/categorias">← Ver todas as categorias</a></p>` : "") +
    categoriasExibidas.map((categoria) => `
      <section class="bloco-categoria" aria-labelledby="cat-${categoria.id}">
        <h2 class="secao__titulo" id="cat-${categoria.id}">${categoria.icone} ${categoria.nome}</h2>
        <div class="grade">${criarGradeProdutos(PRODUTOS.filter((p) => p.categoria === categoria.id))}</div>
      </section>`).join("");
}

function renderizarProduto(rota) { // Monta toda a página individual de um produto (specs, tabela de preços, gráfico e similares)
  const produto = buscarProdutoPorId(rota.parametro);
  const alvo = $("#conteudoProduto");

  if (!produto) { // Caso alguém digite um ID de produto que não existe na URL
    alvo.innerHTML = `
      <div class="vazio" style="margin-top:2rem">
        <h1>Produto não encontrado</h1>
        <p>O endereço pode estar incorreto.</p>
        <a class="botao botao--primario" href="#/home">Voltar ao início</a>
      </div>`;
    return;
  }

  const categoria = buscarCategoria(produto.categoria);
  const menor = identificarMenorOferta(produto);
  const lojaMenor = buscarLoja(menor.lojaId);
  const nome = escaparHtml(produto.nome);
  const similares = PRODUTOS.filter((p) => p.categoria === produto.categoria && p.id !== produto.id).slice(0, 4);

  alvo.innerHTML = `
    <nav class="migalhas" aria-label="Você está aqui">
      <a href="#/home">Início</a> / <a href="#/categorias?cat=${categoria.id}">${categoria.nome}</a> / <span aria-current="page">${nome}</span>
    </nav>

    <div class="produto__topo">
      <div class="produto__imagem">
        <img src="${produto.imagem}" alt="${nome}" width="400" height="300">
      </div>
      <div class="produto__info">
        <p class="card__categoria">${categoria.nome}</p>
        <h1>${nome}</h1>
        <p class="card__marca">${produto.marca} · Modelo ${produto.modelo}</p>
        <p>${nome} é um produto da marca ${produto.marca} (modelo ${produto.modelo}) na categoria ${categoria.nome}.
           Compare abaixo os preços em ${produto.precos.length} lojas e acompanhe o histórico de preços.</p>

        <div class="destaque-preco">
          <p class="destaque-preco__rotulo">Menor preço encontrado</p>
          <p class="destaque-preco__valor">${formatarPreco(menor.preco)}</p>
          <p style="margin:0">Na <strong>${lojaMenor.nome}</strong> ·
             <span class="selo selo--desconto">-${produto.descontoPercentual}%</span> sobre ${formatarPreco(produto.precoAnterior)}</p>
        </div>

        <div class="produto__botoes">
          ${criarBotaoFavorito(produto, true)}
          <a class="botao" href="#/alertas?produto=${produto.id}">🔔 Criar alerta de preço</a>
          <a class="botao botao--primario" href="${lojaMenor.url}" target="_blank" rel="noopener noreferrer">
            Ir para a ${lojaMenor.nome}<span class="sr-only"> (abre em nova aba)</span>
          </a>
        </div>
      </div>
    </div>

    <section class="bloco" aria-labelledby="tCarac">
      <h2 id="tCarac">Características técnicas</h2>
      <dl class="dados-produto">
        <div><dt>Marca</dt><dd>${produto.marca}</dd></div>
        <div><dt>Modelo</dt><dd>${produto.modelo}</dd></div>
        <div><dt>Categoria</dt><dd>${categoria.nome}</dd></div>
      </dl>
      <ul class="lista-caracteristicas">${produto.specs.map((s) => `<li>${escaparHtml(s)}</li>`).join("")}</ul>
    </section>

    <section class="bloco" aria-labelledby="tComparacao">
      <h2 id="tComparacao">Comparação de preços</h2>
      ${criarTabelaComparacao(produto)}
    </section>

    <section class="bloco" aria-labelledby="tHistorico">
      <h2 id="tHistorico">Histórico de preços</h2>
      <div class="grafico">
        <div class="periodos" role="group" aria-label="Período do gráfico">
          ${PERIODOS_GRAFICO.map((p) => `<button type="button" class="botao" data-periodo="${p.dias}" aria-pressed="false">${p.rotulo}</button>`).join("")}
        </div>
        <div id="areaGrafico"></div>
      </div>
    </section>

    <section class="bloco" aria-labelledby="tSimilares">
      <h2 id="tSimilares">Produtos semelhantes</h2>
      <div class="grade">${criarGradeProdutos(similares)}</div>
    </section>`;

  alvo.dataset.produto = produto.id; // Salva o ID do produto atual para os botões do gráfico saberem qual item atualizar
  mostrarGraficoDoProduto(produto, 30); // Inicia o gráfico mostrando os últimos 30 dias
}

function renderizarOfertas(rota) { // Filtra e ordena os produtos na página #/ofertas
  const categoria = rota.consulta.get("cat") || "";
  const ordem = rota.consulta.get("ordem") || "maior-desconto";

  preencherSelectCategorias($("#filtroCategoriaOfertas"), categoria);
  $("#ordemOfertas").value = ordem;

  const lista = ordenarProdutos(PRODUTOS.filter((p) => !categoria || p.categoria === categoria), ordem);
  $("#resumoOfertas").textContent = `${lista.length} ${lista.length === 1 ? "oferta" : "ofertas"}.`;
  $("#gradeOfertas").innerHTML = criarGradeProdutos(lista);
}

function renderizarAlertas(rota) { // Preenche o select de produtos e lista os alertas salvos na página #/alertas
  const seletor = $("#alertaProduto");
  const preSelecionado = rota.consulta.get("produto") || seletor.value;
  seletor.innerHTML =
    `<option value="">Selecione um produto...</option>` +
    PRODUTOS.map((p) => `<option value="${p.id}">${escaparHtml(p.nome)}</option>`).join("");
  if (preSelecionado && buscarProdutoPorId(preSelecionado)) seletor.value = preSelecionado;

  atualizarPrecoAtualDoFormulario();
  $("#listaAlertas").innerHTML = criarListaAlertas(lerAlertas(), true);
}

function renderizarRodape() { // Preenche automaticamente as colunas de categorias, lojas e o ano atual no rodapé
  $("#rodapeCategorias").innerHTML = CATEGORIAS.slice(0, 6)
    .map((c) => `<li><a href="#/categorias?cat=${c.id}">${c.nome}</a></li>`).join("");
  $("#rodapeLojas").innerHTML = LOJAS.map((l) => `<li>${l.nome}</li>`).join("");
  $("#anoAtual").textContent = new Date().getFullYear();
}


/* ============================================================ */
/* 18. EVENTOS GLOBAIS E INICIALIZAÇÃO [inicializacao]           */
/* ============================================================ */
function registrarEventos() { // Conecta todos os cliques, envios de formulário, teclas e mudanças de URL às suas funções
  $("#botaoMenu").addEventListener("click", alternarMenuMobile);
  $("#botaoTema").addEventListener("click", alternarTema);
  $("#botaoFonteMenos").addEventListener("click", () => mudarTamanhoFonte(-1));
  $("#botaoFonteMais").addEventListener("click", () => mudarTamanhoFonte(1));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") fecharMenuMobile(); }); // Fecha menu mobile ao apertar ESC

  $$("form[data-pesquisa]").forEach((f) => f.addEventListener("submit", tratarEnvioPesquisa)); // Liga todas as barras de busca

  $("#filtroCategoriaResultados").addEventListener("change", aplicarFiltrosResultados);
  $("#ordemResultados").addEventListener("change", aplicarFiltrosResultados);
  $("#filtroCategoriaOfertas").addEventListener("change", aplicarFiltrosOfertas);
  $("#ordemOfertas").addEventListener("change", aplicarFiltrosOfertas);

  $("#formAlerta").addEventListener("submit", criarAlerta);
  $("#alertaProduto").addEventListener("change", atualizarPrecoAtualDoFormulario);
  $("#formEntrar").addEventListener("submit", entrarNaConta);
  $("#formCadastro").addEventListener("submit", cadastrarUsuario);
  $("#formRecuperar").addEventListener("submit", recuperarSenha);
  $("#formContato").addEventListener("submit", enviarContato);

  document.addEventListener("click", (e) => { // Delegação de eventos: captura cliques em botões criados dinamicamente pelo JS
    const favorito = e.target.closest("[data-favorito]");
    if (favorito) return alternarFavorito(favorito.dataset.favorito);

    const periodo = e.target.closest("[data-periodo]");
    if (periodo) return mostrarGraficoDoProduto(buscarProdutoPorId($("#conteudoProduto").dataset.produto), Number(periodo.dataset.periodo));

    const remover = e.target.closest("[data-remover-alerta]");
    if (remover) return removerAlerta(remover.dataset.removerAlerta);

    if (e.target.closest("[data-limpar-historico]")) return limparHistorico();
    if (e.target.closest("[data-sair]")) return sairDaConta();

    const aba = e.target.closest("[data-aba]");
    if (aba) return mostrarAba(aba.dataset.aba);
  });

  $(".abas").addEventListener("keydown", (e) => { // Permite alternar abas do login usando setas esquerda/direita
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const destino = e.target.dataset.aba === "entrar" ? "cadastrar" : "entrar";
    mostrarAba(destino);
    $(`#aba-${destino}`).focus();
  });

  document.addEventListener("change", (e) => { // Salva alterações feitas nas preferências do perfil
    const preferencia = e.target.closest("[data-preferencia]");
    if (preferencia) salvarPreferencia(preferencia);
  });

  window.addEventListener("hashchange", renderizarRota); // Escuta toda mudança no endereço (#/...) para trocar de página
}

function inicializar() { // Ponto de partida do site: aplica preferências salvas, monta as vitrines e exibe a página inicial
  const config = lerConfig();
  aplicarTema(config.tema);
  aplicarTamanhoFonte(TAMANHOS_FONTE.includes(config.fonte) ? config.fonte : 100);

  preencherSugestoes();
  montarVitrinesDaHome();
  iniciarCarrossel();
  renderizarRodape();
  atualizarMenuConta();
  atualizarBotoesFavorito();
  registrarEventos();
  renderizarRota();
}

document.addEventListener("DOMContentLoaded", inicializar); // Aguarda o HTML terminar de carregar antes de rodar o JavaScript
