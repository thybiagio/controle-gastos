const telas = document.querySelectorAll('.tela');
const abas = document.querySelectorAll('.aba');

const barraDeAbas = document.querySelector('.abas');
const ordemDasTelas = [...abas].map(aba => aba.dataset.tela);
let telaAtual = 'inicio';

/* Mostra uma tela na hora, sem animação */
function mostrarTela(nome) {
    telaAtual = nome;
    barraDeAbas.style.setProperty('--aba', ordemDasTelas.indexOf(nome));

    telas.forEach(tela => {
        tela.classList.toggle("ativa", tela.id === nome);
    });

    abas.forEach(aba => {
        const estaAtiva = aba.dataset.tela === nome;
        aba.classList.toggle("ativa", estaAtiva);
        aba.setAttribute("aria-current", estaAtiva ? "page" : "false");
    });

    window.scrollTo(0, 0);
}

/* Desliza para o lado em que a aba está. Tocar na aba já aberta volta ao topo */
function abrirTela(nome) {
    if (nome === telaAtual) {
        window.scrollTo({ top: 0, behavior: menosMovimento.matches ? 'auto' : 'smooth' });
        return;
    }

    const lado = ordemDasTelas.indexOf(nome) > ordemDasTelas.indexOf(telaAtual) ? 1 : -1;
    telaAtual = nome;
    deslizar(lado, () => mostrarTela(nome));
}

function abrirVizinha(lado) {
    const nome = ordemDasTelas[ordemDasTelas.indexOf(telaAtual) + lado];

    if (nome) {
        abrirTela(nome);
    }
}

abas.forEach(aba => {
    aba.addEventListener('click', () => {
        abrirTela(aba.dataset.tela);
    });
});

mostrarTela('inicio');

const formMes = document.querySelector('#form-mes');

formMes.addEventListener('submit', evento => {
    evento.preventDefault();
    const numero = paraNumero(mesEscolhido.value);
    const jaGuardava = guardadoEm(lerMeses(), numero) > 0;
    const totalAntes = calcularTotal();
    const mes = lerFormulario();

    mes.guardado = calcularGuardado(mes);

    if (categoriasDoMes) {
        mes.categorias = categoriasDoMes;
    }

    salvarMes(mesEscolhido.value, mes);
    mesCategorias.value = ''; /* o gráfico volta para o mês mais novo */
    voltarAoMesAtual();
    atualizarTelas();

    /* A comemoração é só para um mês novo na linha, não para correções */
    if (mes.guardado > 0 && !jaGuardava) {
        comemorar(numero, totalAntes);
    } else {
        abrirTela('inicio');
    }
});

const guardadoPrevia = document.querySelector('#guardado-previa');
const avisoGuardado = document.querySelector('#aviso-guardado');
const emReais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

function lerValor(texto) {
    /* Tira "R$", espaços e letras antes de ler o número */
    const limpo = texto.replace(/[^\d.,-]/g, '').replace(/\.(?=\d{3})/g, '').replace(',', '.');
    return Number(limpo) || 0;
}

function lerFormulario() {
    const mes = {};

    for (const [nome, texto] of new FormData(formMes)) {
        mes[nome] = lerValor(texto);
    }

    return mes;
}

/* O que sobra do salário, arredondado nos centavos */
function calcularSobra(mes) {
    const sobra = mes.salario - mes.fixos - mes.fatura - mes.mercado;
    return Math.round(sobra * 100) / 100;
}

/* A sobra inteira vai para a poupança. Se faltou dinheiro, o guardado é zero */
function calcularGuardado(mes) {
    return Math.max(0, calcularSobra(mes));
}

formMes.addEventListener('input', () => {
    const mes = lerFormulario();
    const sobra = calcularSobra(mes);

    animar(guardadoPrevia, calcularGuardado(mes), valor => {
        guardadoPrevia.textContent = emReais.format(valor);
        mostrarPrevia(valor);
    }, 400);

    avisoGuardado.textContent = sobra < 0 ? 'Passou ' + emReais.format(-sobra) + ' do salário.' : '';
});

/* Curva da Una: cada mês guardado é meia volta */
const NOMES_DOS_MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
    'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/* Troca "2026-10" por um número, para ficar fácil andar de mês em mês */
function paraNumero(nome) {
    const [ano, mes] = nome.split('-').map(Number);
    return ano * 12 + mes - 1;
}

function paraNome(numero) {
    const ano = Math.floor(numero / 12);
    const mes = String(numero % 12 + 1).padStart(2, '0');
    return ano + '-' + mes;
}

/* O mês de hoje, como número */
function mesAtual() {
    const hoje = new Date();
    return hoje.getFullYear() * 12 + hoje.getMonth();
}

function guardadoEm(meses, numero) {
    const mes = meses[paraNome(numero)];
    return mes ? mes.guardado : 0;
}

/* Conta para trás até achar um mês sem guardar. O mês atual ainda em aberto não corta */
function contarSequencia(meses, atual) {
    let numero = meses[paraNome(atual)] ? atual : atual - 1;
    let quantos = 0;

    while (guardadoEm(meses, numero) > 0) {
        quantos++;
        numero--;
    }

    return quantos;
}

function desenharCurva(svg, meses, atual) {
    const primeiro = Math.min(atual, ...Object.keys(meses).map(paraNumero));
    const inicio = Math.max(primeiro, atual - 10);
    const doze = Array.from({ length: 12 }, (_, i) => inicio + i);
    const maior = Math.max(...doze.map(numero => guardadoEm(meses, numero)));
    let tracos = '';
    let outros = '';
    let voltas = 0;

    doze.forEach((numero, i) => {
        const x = 4 + i * 25;
        const meio = x + 12.5;
        const valor = guardadoEm(meses, numero);

        if (valor > 0) {
            const altura = 8 + 22 * valor / maior;

            if (voltas === 0) {
                tracos += ' M' + x + ' 36';
            }

            tracos += ' A12.5 ' + altura + ' 0 0 ' + (voltas % 2) + ' ' + (x + 25) + ' 36';
            voltas++;
        } else {
            const passou = numero < atual || meses[paraNome(numero)];
            voltas = 0;
            outros += passou
                ? '<circle cx="' + meio + '" cy="36" r="4"/>'
                : '<line class="futuro" x1="' + (meio - 6) + '" y1="36" x2="' + (meio + 6) + '" y2="36"/>';
        }

        const classe = numero === atual ? ' class="atual"' : '';
        outros += '<text' + classe + ' x="' + meio + '" y="90">' + NOMES_DOS_MESES[numero % 12][0] + '</text>';
    });

    const caminho = tracos ? '<path pathLength="1" d="' + tracos + '"/>' : '';
    svg.innerHTML = caminho + outros;
}

/* Em Atualizar, o mês escolhido cresce na curva enquanto a pessoa digita */
function mostrarPrevia(guardado) {
    const nome = mesEscolhido.value;

    if (nome) {
        const meses = { ...lerMeses(), [nome]: { guardado } };
        desenharCurva(document.querySelector('#curva-previa'), meses, paraNumero(nome));
    }
}

function mostrarCurva(meses) {
    const atual = mesAtual();
    const sequencia = contarSequencia(meses, atual);
    let proximo = atual;

    while (meses[paraNome(proximo)]) {
        proximo++;
    }

    const convite = 'Una mais um em ' + NOMES_DOS_MESES[proximo % 12] + '.';
    let frase = sequencia + ' meses unidos. ' + convite;

    if (Object.keys(meses).length === 0) {
        frase = 'Una o seu primeiro mês.';
    } else if (sequencia === 0) {
        frase = 'Recomeçar também conta. ' + convite;
    } else if (sequencia === 1) {
        frase = '1 mês guardado. ' + convite;
    }

    desenharCurva(document.querySelector('#curva'), meses, atual);
    document.querySelector('#frase').textContent = frase;
}

/* Meses salvos no aparelho */
const CHAVE = 'una-meses';
const mesEscolhido = document.querySelector('#mes-escolhido');
const totalGuardado = document.querySelector('#total-guardado');

function lerMeses() {
    return JSON.parse(localStorage.getItem(CHAVE)) || {};
}

function salvarMes(nome, mes) {
    const meses = lerMeses();
    meses[nome] = mes;
    localStorage.setItem(CHAVE, JSON.stringify(meses));
}

function mostrarInicio() {
    const total = calcularTotal();

    animar(totalGuardado, total, valor => {
        totalGuardado.textContent = emReais.format(valor);
    }, 900);
    botaoRetirada.hidden = total <= 0;
    mostrarCurva(lerMeses());
    mostrarMeta();
}

function voltarAoMesAtual() {
    mesEscolhido.value = paraNome(mesAtual());
}

voltarAoMesAtual();


/* Traz de volta um mês já salvo */
const botaoApagar = document.querySelector('#apagar-mes');

function escreverValor(numero) {
    if (numero === undefined) {
        return '';
    }

    return numero.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/* Rascunho: valores digitados num mês que ainda não foi salvo */
let temRascunho = false;

/* Categorias lidas do PDF da fatura que está no formulário */
let categoriasDoMes = null;

function preencherFormulario() {
    const salvo = lerMeses()[mesEscolhido.value];
    const mes = salvo || {};

    for (const campo of formMes.querySelectorAll('input[name]')) {
        campo.value = escreverValor(mes[campo.name]);
    }

    temRascunho = false;
    categoriasDoMes = mes.categorias || null;
    avisoFatura.textContent = '';
    botaoApagar.hidden = !salvo;
    formMes.dispatchEvent(new Event('input'));

    /* Meses salvos antes desta conta podem ter outro valor guardado */
    if (salvo && salvo.guardado !== calcularGuardado(lerFormulario())) {
        avisoGuardado.textContent = 'Está salvo com ' + emReais.format(salvo.guardado) + '. Unir de novo troca por este valor.';
    }
}

formMes.addEventListener('input', evento => {
    const digitouValor = evento.target.matches('input[name]');

    if (digitouValor && botaoApagar.hidden) {
        temRascunho = true;
    }

    /* Com outro total, as categorias do PDF não valem mais */
    if (evento.target === campoFatura) {
        categoriasDoMes = null;
    }
});

/* Trocar para um mês ainda vazio mantém o que já foi digitado */
mesEscolhido.addEventListener('change', () => {
    const jaSalvo = lerMeses()[mesEscolhido.value];
    avisoFatura.textContent = '';

    if (jaSalvo || !temRascunho) {
        preencherFormulario();
    }
});


/* Backup: um arquivo com todos os dados do app */
const arquivoBackup = document.querySelector('#arquivo-backup');
const avisoBackup = document.querySelector('#aviso-backup');

async function fazerBackup() {
    const texto = JSON.stringify({
        app: 'una', meses: lerMeses(), contas: lerContas(), retiradas: lerRetiradas(), meta: lerMeta(), alvo: lerAlvo()
    }, null, 2);
    const dia = new Date().toLocaleDateString('pt-BR').replaceAll('/', '-');
    const arquivo = new File([texto], 'backup-una-' + dia + '.json', { type: 'application/json' });
    const noCelular = window.matchMedia('(pointer: coarse)').matches;

    if (noCelular && navigator.canShare && navigator.canShare({ files: [arquivo] })) {
        try {
            await navigator.share({ files: [arquivo] });
            avisoBackup.textContent = 'Backup pronto. Confira se o arquivo foi salvo.';
        } catch (erro) {
            avisoBackup.textContent = 'O backup não foi salvo.';
        }
        return;
    }

    const link = document.createElement('a');
    link.href = URL.createObjectURL(arquivo);
    link.download = arquivo.name;
    link.click();
    avisoBackup.textContent = 'Backup pronto. Confira nos seus downloads.';
}

const FORMATO_DO_MES = /^20\d{2}-(0[1-9]|1[0-2])$/;

function contaValida(conta) {
    return conta && typeof conta.nome === 'string' && Number.isFinite(conta.valor)
        && (conta.ultimo === null || FORMATO_DO_MES.test(conta.ultimo));
}

function retiradaValida(retirada) {
    return retirada && retirada.valor > 0 && Number.isFinite(retirada.valor)
        && /^20\d{2}-(0[1-9]|1[0-2])-\d{2}$/.test(retirada.data);
}

function metaValida(meta) {
    return !meta || (typeof meta.nome === 'string' && Number.isFinite(meta.valor) && meta.valor > 0);
}

function categoriasValidas(categorias) {
    return !categorias || Object.values(categorias).every(Number.isFinite);
}

/* Backups antigos não têm contas, retiradas, meta nem alvo */
function listaValida(lista, itemValido) {
    return !lista || (Array.isArray(lista) && lista.every(itemValido));
}

function backupValido(dados) {
    if (!dados || dados.app !== 'una' || !dados.meses) {
        return false;
    }

    if (!listaValida(dados.contas, contaValida) || !listaValida(dados.retiradas, retiradaValida)) {
        return false;
    }

    if (!metaValida(dados.meta) || (dados.alvo !== undefined && !(dados.alvo >= 0))) {
        return false;
    }

    return Object.entries(dados.meses).every(([nome, mes]) => {
        const campos = ['guardado', 'salario', 'fixos', 'fatura', 'mercado'];
        return FORMATO_DO_MES.test(nome) && mes && campos.every(campo => Number.isFinite(mes[campo]))
            && categoriasValidas(mes.categorias);
    });
}

async function restaurarBackup() {
    const arquivo = arquivoBackup.files[0];

    if (!arquivo) {
        return;
    }

    let dados = null;

    try {
        dados = JSON.parse(await arquivo.text());
    } catch (erro) {
        dados = null;
    }

    arquivoBackup.value = '';

    if (!backupValido(dados)) {
        avisoBackup.textContent = 'Este arquivo não é um backup da Una. Nada foi mudado.';
        return;
    }

    const quantos = Object.keys(dados.meses).length;

    if (!confirm('Trocar os dados deste aparelho pelos do backup? Meses no arquivo: ' + quantos)) {
        avisoBackup.textContent = 'Nada foi mudado.';
        return;
    }

    localStorage.setItem(CHAVE, JSON.stringify(dados.meses));

    if (dados.contas) {
        salvarContas(dados.contas);
    }

    if (dados.retiradas) {
        salvarRetiradas(dados.retiradas);
    }

    if (dados.meta !== undefined) {
        salvarMeta(dados.meta);
    }

    if (dados.alvo !== undefined) {
        salvarAlvo(dados.alvo);
    }

    voltarAoMesAtual();
    atualizarTelas();
    avisoBackup.textContent = 'Backup restaurado.';
}

document.querySelector('#fazer-backup').addEventListener('click', fazerBackup);
document.querySelector('#restaurar-backup').addEventListener('click', () => arquivoBackup.click());
arquivoBackup.addEventListener('change', restaurarBackup);

/* Próximo mês: contas que já estão certas */
const CHAVE_CONTAS = 'una-contas';
const formConta = document.querySelector('#form-conta');
const avisoConta = document.querySelector('#aviso-conta');

/* Parcela que já terminou sai da lista. Conta sem "ultimo" é de todo mês */
function lerContas() {
    const contas = JSON.parse(localStorage.getItem(CHAVE_CONTAS)) || [];
    return contas.filter(conta => !conta.ultimo || paraNumero(conta.ultimo) > mesAtual());
}

function salvarContas(contas) {
    localStorage.setItem(CHAVE_CONTAS, JSON.stringify(contas));
}

/* Cria um elemento já com classe e texto */
function criar(tag, classe, texto) {
    const elemento = document.createElement(tag);
    elemento.className = classe;
    elemento.textContent = texto;
    return elemento;
}

function nomeCompleto(numero) {
    return NOMES_DOS_MESES[numero % 12] + ' de ' + Math.floor(numero / 12);
}

function nomeCurto(numero) {
    return NOMES_DOS_MESES[numero % 12].slice(0, 3) + '/' + Math.floor(numero / 12);
}

function explicarPrazo(conta) {
    if (!conta.ultimo) {
        return 'todo mês';
    }

    const ultimo = paraNumero(conta.ultimo);
    const faltam = ultimo - mesAtual();
    return faltam === 1 ? 'última parcela' : 'faltam ' + faltam + ', até ' + nomeCurto(ultimo);
}

/* Linha com nome, detalhe, valor e um × para apagar */
function criarItem(nome, detalhe, valor, pergunta, apagar) {
    const item = criar('li', 'linha', '');
    const texto = criar('span', 'conta-nome', nome);
    const botao = criar('button', 'tirar', '×');

    if (detalhe) {
        texto.append(criar('small', '', detalhe));
    }

    botao.type = 'button';
    botao.setAttribute('aria-label', 'Apagar ' + nome);
    botao.addEventListener('click', () => {
        if (confirm(pergunta)) {
            apagar();
        }
    });

    item.append(texto, criar('strong', 'conta-valor', emReais.format(valor)), botao);
    return item;
}

function mostrarContas(contas) {
    const itens = contas.map(conta => criarItem(
        conta.nome, explicarPrazo(conta), conta.valor, 'Apagar ' + conta.nome + ' da lista?',
        () => {
            salvarContas(contas.filter(outra => outra !== conta));
            mostrarProximo();
        }
    ));

    document.querySelector('#lista-contas').replaceChildren(...itens);
}

/* Junta o que já dá para saber do próximo mês, a partir do último mês unido */
function preverProximo() {
    const meses = lerMeses();
    const ultimo = Object.keys(meses).sort().pop();
    const contas = lerContas();
    const salario = ultimo ? meses[ultimo].salario : 0;
    const mercado = ultimo ? meses[ultimo].mercado : 0;

    return { ultimo, contas, salario, mercado, certo: mercado + somarContas(contas) };
}

function mostrarProximo() {
    const previsao = preverProximo();
    const { ultimo, contas, salario, mercado, certo } = previsao;
    const sobra = salario - certo;
    const proxima = contas.filter(conta => conta.ultimo).sort((a, b) => a.ultimo.localeCompare(b.ultimo))[0];
    let dica = '';

    if (!ultimo) {
        dica = 'Una o seu primeiro mês para ver a previsão.';
    } else if (sobra < 0) {
        dica = 'As contas passam do salário. Mês difícil? Una pouco.';
    } else if (contas.length === 0) {
        dica = 'Toque no + e adicione as suas contas.';
    }

    document.querySelector('#titulo-proximo').textContent = 'Como fica ' + NOMES_DOS_MESES[(mesAtual() + 1) % 12] + '?';
    document.querySelector('#guardar-proximo').textContent = emReais.format(Math.max(0, sobra));
    document.querySelector('#origem-proximo').textContent = ultimo
        ? 'Do salário de ' + emReais.format(salario) + ', antes das novas compras no cartão.'
        : 'Vinte reais também unem.';
    document.querySelector('#mercado-proximo').textContent = emReais.format(mercado);
    document.querySelector('#resumo-contas').textContent = emReais.format(certo);
    document.querySelector('#dica-proximo').textContent = dica;
    document.querySelector('#fim-da-parcela').textContent = proxima
        ? proxima.nome + ' termina em ' + nomeCompleto(paraNumero(proxima.ultimo)) + '. Depois, são mais '
            + emReais.format(proxima.valor) + ' por mês que você pode unir.'
        : '';
    mostrarContas(contas);
    mostrarTeto(previsao);
    mostrarSugestoes();
    mostrarQuadros(previsao);
}

/* Início: dois quadros, um leva ao Próximo mês e o outro ao Histórico */
function mostrarQuadros(previsao) {
    const { ultimo } = previsao;
    const meses = lerMeses();
    const proximo = NOMES_DOS_MESES[(mesAtual() + 1) % 12];
    const livre = calcularLivre(previsao);
    let teto = ['Ainda pode gastar', emReais.format(livre), 'no teto de ' + proximo];

    document.querySelector('#quadros-inicio').hidden = !ultimo;
    document.querySelector('#comecar').hidden = Boolean(ultimo);

    if (!ultimo) {
        return;
    }

    if (lerAlvo() <= 0) {
        teto = ['Teto de gastos', 'Definir', 'para ' + proximo];
    } else if (livre < 0) {
        teto = ['Teto de gastos', 'Não cabe', 'ajuste ' + proximo];
    }

    const numero = paraNumero(ultimo);
    const antes = meses[paraNome(numero - 1)];
    const nota = antes
        ? compararValor(meses[ultimo].guardado, antes.guardado, NOMES_DOS_MESES[(numero + 11) % 12])
        : 'o primeiro da linha';

    escreverQuadro('teto', teto);
    escreverQuadro('mes', ['Guardado em ' + NOMES_DOS_MESES[numero % 12].slice(0, 3), emReais.format(meses[ultimo].guardado), nota]);
}

function escreverQuadro(qual, [nome, valor, nota]) {
    document.querySelector('#nome-quadro-' + qual).textContent = nome;
    document.querySelector('#valor-quadro-' + qual).textContent = valor;
    document.querySelector('#nota-quadro-' + qual).textContent = nota;
}

document.querySelector('#comecar').addEventListener('click', () => abrirTela('atualizar'));
document.querySelector('#quadro-mes').addEventListener('click', () => abrirTela('historico'));
document.querySelector('#quadro-teto').addEventListener('click', () => {
    document.querySelector('#cartao-teto').open = true;
    abrirTela('proximo');
});

/* Botão +: abre a janela de nova conta */
const janelaConta = document.querySelector('#janela-conta');

document.querySelector('#abrir-conta').addEventListener('click', () => {
    formConta.reset();
    avisoConta.textContent = '';
    janelaConta.showModal();
});

document.querySelector('#cancelar-conta').addEventListener('click', () => fecharJanela(janelaConta));

formConta.addEventListener('submit', evento => {
    evento.preventDefault();
    const dados = new FormData(formConta);
    const nome = dados.get('nome').trim();
    const valor = lerValor(dados.get('valor'));
    const parcelas = Number(dados.get('parcelas'));

    if (!nome || valor <= 0) {
        avisoConta.textContent = 'Escreva o nome e um valor maior que zero.';
        return;
    }

    const ultimo = parcelas > 0 ? paraNome(mesAtual() + parcelas) : null;
    salvarContas([...lerContas(), { nome, valor, ultimo }]);
    fecharJanela(janelaConta);
    document.querySelector('#cartao-contas').open = true;
    mostrarProximo();
});


/* Histórico: todos os meses, a maior sequência e as conquistas */
const MARCOS_SEQUENCIA = [1, 3, 6, 9, 12, 18, 24, 36, 48, 60];
const MARCOS_VALOR = [100, 500, 1000, 2500, 5000, 10000, 20000, 50000, 100000];

/* Do primeiro mês registrado até hoje, incluindo os que ficaram sem registro */
function listarPeriodo(meses) {
    const numeros = Object.keys(meses).map(paraNumero);
    const periodo = [];

    if (numeros.length === 0) {
        return periodo;
    }

    const fim = Math.max(mesAtual(), ...numeros);

    for (let numero = Math.min(...numeros); numero <= fim; numero++) {
        if (numero < mesAtual() || meses[paraNome(numero)]) {
            periodo.push(numero);
        }
    }

    return periodo;
}

function maiorSequencia(meses, periodo) {
    let maior = 0;
    let quantos = 0;

    for (const numero of periodo) {
        quantos = guardadoEm(meses, numero) > 0 ? quantos + 1 : 0;
        maior = Math.max(maior, quantos);
    }

    return maior;
}

function contarMeses(quantos) {
    return quantos + (quantos === 1 ? ' mês' : ' meses');
}

/* Uma linha por mês: nome, barra e valor. Tocar abre o mês para corrigir */
function criarLinhaDoMes(meses, numero, maior, ordem) {
    const valor = guardadoEm(meses, numero);
    const registrado = meses[paraNome(numero)];
    const texto = registrado ? emReais.format(valor) : 'sem registro';
    const linha = criar('button', 'mes-linha', '');
    const trilho = criar('span', 'trilho', '');
    const barra = criar('span', valor > 0 ? 'barra' : 'barra vazia', '');

    if (valor > 0) {
        barra.style.width = 100 * valor / maior + '%';
        barra.style.animationDelay = Math.min(ordem, 11) * 40 + 'ms';
    }

    linha.type = 'button';
    linha.setAttribute('aria-label', nomeCompleto(numero) + ': ' + texto + '. Abrir');
    trilho.append(barra);
    linha.append(criar('span', '', NOMES_DOS_MESES[numero % 12].slice(0, 3)), trilho, criar('span', 'mes-valor', texto));
    linha.addEventListener('click', () => abrirMes(paraNome(numero)));
    return linha;
}

function mostrarMeses(meses, periodo) {
    const lista = document.querySelector('#lista-meses');
    const maior = Math.max(...periodo.map(numero => guardadoEm(meses, numero)));
    const antigos = criar('details', 'mais-meses', '');
    let anoAnterior = null;
    lista.replaceChildren();
    antigos.append(criar('summary', '', 'Ver meses anteriores'));

    [...periodo].reverse().forEach((numero, ordem) => {
        const ano = Math.floor(numero / 12);
        const destino = ordem < 6 ? lista : antigos; /* seis à vista, o resto recolhido */

        if (ano !== anoAnterior) {
            destino.append(criar('h3', 'ano', ano));
            anoAnterior = ano;
        }

        destino.append(criarLinhaDoMes(meses, numero, maior, ordem));
    });

    if (periodo.length > 6) {
        lista.append(antigos);
    }

    if (periodo.length === 0) {
        lista.append(criar('p', '', 'Os meses que você unir aparecem aqui.'));
    }
}

/* Mostra o último marco alcançado e o próximo */
function mostrarMarcos(marcos, atual, escrever, escreverFalta) {
    const lista = document.querySelector('#lista-conquistas');
    const feito = marcos.filter(marco => marco <= atual).pop();
    const proximo = marcos.find(marco => marco > atual);

    if (feito) {
        const item = criar('li', 'marco feito', escrever(feito));
        item.append(criar('small', '', 'Conquistado'));
        lista.append(item);
    }

    if (proximo) {
        const item = criar('li', 'marco', escrever(proximo));
        item.append(criar('small', '', escreverFalta(proximo - atual)));
        lista.append(item);
    }
}

function mostrarHistorico() {
    const meses = lerMeses();
    const periodo = listarPeriodo(meses);
    const guardando = periodo.filter(numero => guardadoEm(meses, numero) > 0).length;
    const total = periodo.reduce((soma, numero) => soma + guardadoEm(meses, numero), 0);
    const sequencia = maiorSequencia(meses, periodo);

    document.querySelector('#media-guardada').textContent = emReais.format(periodo.length ? total / periodo.length : 0);
    document.querySelector('#maior-sequencia').textContent = contarMeses(sequencia);
    document.querySelector('#meses-guardando').textContent = guardando + ' de ' + periodo.length;
    document.querySelector('#lista-conquistas').replaceChildren();
    document.querySelector('#resumo-conquistas').textContent = MARCOS_SEQUENCIA.filter(marco => marco <= sequencia).length
        + MARCOS_VALOR.filter(marco => marco <= total).length + ' de ' + (MARCOS_SEQUENCIA.length + MARCOS_VALOR.length);

    mostrarMeses(meses, periodo);
    mostrarCategorias();
    mostrarMarcos(MARCOS_SEQUENCIA, sequencia,
        marco => marco === 1 ? 'Primeiro mês guardado' : marco + ' meses seguidos',
        falta => (falta === 1 ? 'Falta ' : 'Faltam ') + contarMeses(falta));
    mostrarMarcos(MARCOS_VALOR, total,
        marco => emReais.format(marco) + ' ao todo',
        falta => 'Faltam ' + emReais.format(falta));
}

/* Categorias da fatura, comparadas com o mês anterior */
const mesCategorias = document.querySelector('#mes-categorias');

function compararValor(valor, antes, mesAnterior) {
    const diferenca = Math.round((valor - antes) * 100) / 100;

    if (diferenca === 0) {
        return 'igual a ' + mesAnterior;
    }

    return emReais.format(Math.abs(diferenca)) + (diferenca > 0 ? ' a mais' : ' a menos') + ' que em ' + mesAnterior;
}

function criarCategoria(nome, valor, maior, comparacao) {
    const item = criar('li', 'categoria', '');
    const linha = criar('div', 'linha', '');
    const trilho = criar('div', 'trilho', '');
    const barra = criar('span', 'barra', '');

    barra.style.width = 100 * valor / maior + '%';
    trilho.append(barra);
    linha.append(criar('span', 'conta-nome', nome), criar('strong', 'conta-valor', emReais.format(valor)));
    item.append(linha, trilho);

    if (comparacao) {
        item.append(criar('small', '', comparacao));
    }

    return item;
}

function mostrarCategorias() {
    const meses = lerMeses();
    const nomes = Object.keys(meses).filter(nome => meses[nome].categorias).sort().reverse();
    const escolhido = nomes.includes(mesCategorias.value) ? mesCategorias.value : nomes[0];

    document.querySelector('#cartao-categorias').hidden = nomes.length === 0;
    mesCategorias.replaceChildren(...nomes.map(nome => new Option(nomeCompleto(paraNumero(nome)), nome)));

    if (!escolhido) {
        return;
    }

    mesCategorias.value = escolhido;
    const numero = paraNumero(escolhido);
    const anterior = meses[paraNome(numero - 1)];
    const antes = anterior && anterior.categorias;
    const lista = Object.entries(meses[escolhido].categorias)
        .filter(([, valor]) => valor > 0)
        .sort((a, b) => b[1] - a[1]);

    document.querySelector('#resumo-categorias').textContent = emReais.format(meses[escolhido].fatura);
    document.querySelector('#lista-categorias').replaceChildren(...lista.map(([nome, valor]) => criarCategoria(
        nome, valor, lista[0][1],
        antes ? compararValor(valor, antes[nome] || 0, NOMES_DOS_MESES[(numero + 11) % 12]) : ''
    )));
}

mesCategorias.addEventListener('change', mostrarCategorias);

/* Retiradas: diminuem o total, mas não mexem nos meses nem na curva */
const CHAVE_RETIRADAS = 'una-retiradas';
const botaoRetirada = document.querySelector('#abrir-retirada');
const janelaRetirada = document.querySelector('#janela-retirada');
const formRetirada = document.querySelector('#form-retirada');
const avisoRetirada = document.querySelector('#aviso-retirada');

function lerRetiradas() {
    return JSON.parse(localStorage.getItem(CHAVE_RETIRADAS)) || [];
}

function salvarRetiradas(retiradas) {
    localStorage.setItem(CHAVE_RETIRADAS, JSON.stringify(retiradas));
}

/* Tudo que entrou menos tudo que saiu */
function calcularTotal() {
    const entrou = Object.values(lerMeses()).reduce((soma, mes) => soma + mes.guardado, 0);
    const saiu = lerRetiradas().reduce((soma, retirada) => soma + retirada.valor, 0);
    return Math.round((entrou - saiu) * 100) / 100;
}

/* Diz quanto vai sobrar enquanto a pessoa digita */
function explicarRetirada() {
    const resta = calcularTotal() - lerValor(formRetirada.elements.valor.value);

    avisoRetirada.textContent = resta < 0
        ? 'Você tem ' + emReais.format(calcularTotal()) + ' guardado.'
        : 'Ficam ' + emReais.format(resta) + ' na poupança.';
}

function mostrarRetiradas() {
    const retiradas = lerRetiradas();
    const itens = retiradas.map(retirada => {
        const dia = Number(retirada.data.slice(8));
        const data = dia + '/' + nomeCurto(paraNumero(retirada.data.slice(0, 7)));

        return criarItem(data, '', retirada.valor, 'Apagar esta retirada? O valor volta para o total.', () => {
            salvarRetiradas(retiradas.filter(outra => outra !== retirada));
            atualizarTelas();
        });
    });

    document.querySelector('#cartao-retiradas').hidden = itens.length === 0;
    document.querySelector('#resumo-retiradas').textContent = emReais.format(somarContas(retiradas));
    document.querySelector('#lista-retiradas').replaceChildren(...itens.reverse());
}

botaoRetirada.addEventListener('click', () => {
    formRetirada.reset();
    explicarRetirada();
    janelaRetirada.showModal();
});

formRetirada.addEventListener('input', explicarRetirada);
document.querySelector('#cancelar-retirada').addEventListener('click', () => fecharJanela(janelaRetirada));

formRetirada.addEventListener('submit', evento => {
    evento.preventDefault();
    const valor = lerValor(formRetirada.elements.valor.value);

    if (valor <= 0) {
        avisoRetirada.textContent = 'Escreva um valor maior que zero.';
        return;
    }

    if (valor > calcularTotal()) {
        explicarRetirada();
        return;
    }

    const dia = String(new Date().getDate()).padStart(2, '0');
    salvarRetiradas([...lerRetiradas(), { valor, data: paraNome(mesAtual()) + '-' + dia }]);
    fecharJanela(janelaRetirada);
    atualizarTelas();
});

/* Mês unido: a curva se escreve até o mês novo, em tela cheia */
const janelaUnido = document.querySelector('#janela-unido');
const valorUnido = document.querySelector('#valor-unido');
let totalAntesDeUnir = 0;

/* Desenha as últimas voltas da sequência, no máximo cinco */
function desenharCurvaGrande(meses, numero, sequencia) {
    const quantas = Math.min(5, sequencia);
    const valores = Array.from({ length: quantas }, (_, i) => guardadoEm(meses, numero - quantas + 1 + i));
    const maior = Math.max(...valores);
    const largura = quantas * 78;
    /* Centraliza, mas sempre deixa a ponta do mês novo à vista */
    const comeco = Math.min((390 - largura) / 2, 366 - largura);
    let caminho = 'M' + comeco + ' 130';

    valores.forEach((valor, i) => {
        caminho += ' a39 ' + (35 + 80 * valor / maior) + ' 0 0 ' + (i % 2) + ' 78 0';
    });

    document.querySelector('#curva-unido').innerHTML = '<path pathLength="1" d="' + caminho + '"/>';
}

function comemorar(numero, totalAntes) {
    const meses = lerMeses();
    const sequencia = contarSequencia(meses, numero);
    const nome = NOMES_DOS_MESES[numero % 12];
    let frase = sequencia + ' meses, um traço só.';

    if (Object.keys(meses).length === 1) {
        frase = 'O primeiro traço da sua linha.';
    } else if (sequencia === 1) {
        frase = 'Recomeçar também conta.';
    }

    totalAntesDeUnir = totalAntes;
    document.querySelector('#lembrete-unido').hidden = Boolean(localStorage.getItem(CHAVE_LEMBRETE));
    document.querySelector('#titulo-unido').textContent = nome[0].toUpperCase() + nome.slice(1) + ' unido';
    document.querySelector('#frase-unido').textContent = frase;
    document.querySelector('#total-unido').textContent = 'Você tem ' + emReais.format(calcularTotal()) + ' guardado.';
    desenharCurvaGrande(meses, numero, sequencia);

    valoresNaTela.delete(valorUnido);
    animar(valorUnido, guardadoEm(meses, numero), valor => {
        valorUnido.textContent = '+' + emReais.format(valor);
    }, 1400);

    janelaUnido.showModal();
    mostrarTela('inicio');
}

document.querySelector('#fechar-unido').addEventListener('click', () => fecharJanela(janelaUnido));

/* De volta ao Início, o total sobe a partir do que era antes */
janelaUnido.addEventListener('close', () => {
    valoresNaTela.set(totalGuardado, { valor: totalAntesDeUnir });
    mostrarInicio();
});

/* Abre um mês do histórico na tela Atualizar */
function abrirMes(nome) {
    mesEscolhido.value = nome;
    preencherFormulario();
    abrirTela('atualizar');
}

botaoApagar.addEventListener('click', () => {
    const nome = mesEscolhido.value;

    if (!confirm('Apagar ' + nomeCompleto(paraNumero(nome)) + '? Não dá para desfazer.')) {
        return;
    }

    const meses = lerMeses();
    delete meses[nome];
    localStorage.setItem(CHAVE, JSON.stringify(meses));
    voltarAoMesAtual();
    atualizarTelas();
    abrirTela('historico');
});

/* Redesenha tudo sempre que os dados mudam */
function atualizarTelas() {
    mostrarInicio();
    preencherFormulario();
    mostrarProximo();
    mostrarHistorico();
    mostrarRetiradas();
}

atualizarTelas();


/* Abrir sem internet: o sw.js guarda a cópia do app neste aparelho */
async function prepararSemInternet() {
    try {
        const registro = await navigator.serviceWorker.register('sw.js');

        /* Ao voltar para o app, procura uma versão nova */
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
                registro.update().catch(() => {});
            }
        });
    } catch (erro) {
        console.warn('O app não vai abrir sem internet.', erro);
    }

    /* Pede ao aparelho para não apagar os dados quando faltar espaço */
    if (navigator.storage && navigator.storage.persist) {
        navigator.storage.persist();
    }
}

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', prepararSemInternet);
}
