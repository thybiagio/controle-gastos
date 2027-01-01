const telas = document.querySelectorAll('.tela');
const abas = document.querySelectorAll('.aba');

function abrirTela(nome) { 
    telas.forEach(tela => {
        tela.classList.toggle("ativa", tela.id === nome);
    });

    abas.forEach(aba => {
        const estaAtiva = aba.dataset.tela === nome;
        aba.classList.toggle("ativa", estaAtiva);
        aba.setAttribute("aria-current", estaAtiva ? "page" : "false");
    });

    window.scrollTo(0,0);
}

abas.forEach(aba => {
    aba.addEventListener('click', () => {
        abrirTela(aba.dataset.tela);
    });
});

abrirTela("inicio");

const formMes = document.querySelector('#form-mes');

formMes.addEventListener('submit', evento => {
    evento.preventDefault();
    const mes = lerFormulario();
    mes.guardado = calcularGuardado(mes);
    salvarMes(mesEscolhido.value, mes);
    voltarAoMesAtual();
    atualizarTelas();
    abrirTela('inicio');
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

    guardadoPrevia.textContent = emReais.format(calcularGuardado(mes));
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

function desenharCurva(meses, atual) {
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
    document.querySelector('#curva').innerHTML = caminho + outros;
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

    desenharCurva(meses, atual);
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
    const meses = lerMeses();
    let total = 0;

    for (const nome of Object.keys(meses)) {
        total += meses[nome].guardado;
    }

    totalGuardado.textContent = emReais.format(total);
    mostrarCurva(meses);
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

function preencherFormulario() {
    const salvo = lerMeses()[mesEscolhido.value];
    const mes = salvo || {};

    for (const campo of formMes.querySelectorAll('input[name]')) {
        campo.value = escreverValor(mes[campo.name]);
    }

    temRascunho = false;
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
});

/* Trocar para um mês ainda vazio mantém o que já foi digitado */
mesEscolhido.addEventListener('change', () => {
    const jaSalvo = lerMeses()[mesEscolhido.value];

    if (jaSalvo || !temRascunho) {
        preencherFormulario();
    }
});


/* Backup: um arquivo com todos os meses e contas */
const arquivoBackup = document.querySelector('#arquivo-backup');
const avisoBackup = document.querySelector('#aviso-backup');

async function fazerBackup() {
    const texto = JSON.stringify({ app: 'una', meses: lerMeses(), contas: lerContas() }, null, 2);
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

function backupValido(dados) {
    if (!dados || dados.app !== 'una' || !dados.meses) {
        return false;
    }

    /* Backups antigos não têm contas */
    if (dados.contas && !(Array.isArray(dados.contas) && dados.contas.every(contaValida))) {
        return false;
    }

    return Object.entries(dados.meses).every(([nome, mes]) => {
        const campos = ['guardado', 'salario', 'fixos', 'fatura', 'mercado'];
        return FORMATO_DO_MES.test(nome) && mes && campos.every(campo => Number.isFinite(mes[campo]));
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

function mostrarContas(contas) {
    const lista = document.querySelector('#lista-contas');
    lista.replaceChildren();

    contas.forEach((conta, posicao) => {
        const item = criar('li', 'linha', '');
        const nome = criar('span', 'conta-nome', conta.nome);
        const tirar = criar('button', 'tirar', '×');

        nome.append(criar('small', '', explicarPrazo(conta)));
        tirar.type = 'button';
        tirar.setAttribute('aria-label', 'Tirar ' + conta.nome);
        tirar.addEventListener('click', () => {
            if (confirm('Tirar ' + conta.nome + ' da lista?')) {
                salvarContas(contas.filter((_, i) => i !== posicao));
                mostrarProximo();
            }
        });

        item.append(nome, criar('strong', 'conta-valor', emReais.format(conta.valor)), tirar);
        lista.append(item);
    });
}

function mostrarProximo() {
    const meses = lerMeses();
    const contas = lerContas();
    const nomes = Object.keys(meses).sort();
    const ultimoMes = meses[nomes[nomes.length - 1]];
    const salario = ultimoMes ? ultimoMes.salario : 0;
    const mercado = ultimoMes ? ultimoMes.mercado : 0;
    const somaContas = contas.reduce((soma, conta) => soma + conta.valor, 0);
    const sobra = salario - mercado - somaContas;
    const proxima = contas.filter(conta => conta.ultimo).sort((a, b) => a.ultimo.localeCompare(b.ultimo))[0];
    let dica = '';

    if (!ultimoMes) {
        dica = 'Una o seu primeiro mês para ver a previsão.';
    } else if (sobra < 0) {
        dica = 'As contas passam do salário. Mês difícil? Una pouco.';
    } else if (contas.length === 0) {
        dica = 'Adicione as suas contas para a previsão ficar mais certa.';
    } else if (proxima) {
        dica = proxima.nome + ' termina em ' + nomeCompleto(paraNumero(proxima.ultimo)) + '. Depois, são mais '
            + emReais.format(proxima.valor) + ' por mês que você pode unir.';
    }

    document.querySelector('#titulo-proximo').textContent = 'Como fica ' + NOMES_DOS_MESES[(mesAtual() + 1) % 12] + '?';
    document.querySelector('#guardar-proximo').textContent = emReais.format(Math.max(0, sobra));
    document.querySelector('#origem-proximo').textContent = ultimoMes
        ? 'Ainda sem as outras compras do cartão.'
        : 'Vinte reais também unem.';
    document.querySelector('#salario-proximo').textContent = emReais.format(salario);
    document.querySelector('#mercado-proximo').textContent = emReais.format(mercado);
    document.querySelector('#dica-proximo').textContent = dica;
    mostrarContas(contas);
}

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
    formConta.reset();
    avisoConta.textContent = nome + ' entrou na lista.';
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
function criarLinhaDoMes(meses, numero, maior) {
    const valor = guardadoEm(meses, numero);
    const registrado = meses[paraNome(numero)];
    const texto = registrado ? emReais.format(valor) : 'sem registro';
    const linha = criar('button', 'mes-linha', '');
    const trilho = criar('span', 'trilho', '');
    const barra = criar('span', valor > 0 ? 'barra' : 'barra vazia', '');

    if (valor > 0) {
        barra.style.width = 100 * valor / maior + '%';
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
    let anoAnterior = null;
    lista.replaceChildren();

    for (const numero of [...periodo].reverse()) {
        const ano = Math.floor(numero / 12);

        if (ano !== anoAnterior) {
            lista.append(criar('h3', 'ano', ano));
            anoAnterior = ano;
        }

        lista.append(criarLinhaDoMes(meses, numero, maior));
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

    mostrarMeses(meses, periodo);
    mostrarMarcos(MARCOS_SEQUENCIA, sequencia,
        marco => marco === 1 ? 'Primeiro mês guardado' : marco + ' meses seguidos',
        falta => (falta === 1 ? 'Falta ' : 'Faltam ') + contarMeses(falta));
    mostrarMarcos(MARCOS_VALOR, total,
        marco => emReais.format(marco) + ' guardados',
        falta => 'Faltam ' + emReais.format(falta));
}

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
}

atualizarTelas();
