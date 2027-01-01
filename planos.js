/* Planos: o teto da fatura, a meta e o lembrete mensal */

/* Teto da fatura: até onde o cartão pode ir para guardar o valor escolhido */
const CHAVE_ALVO = 'una-alvo';
const campoAlvo = document.querySelector('#campo-alvo');

function lerAlvo() {
    return JSON.parse(localStorage.getItem(CHAVE_ALVO)) || 0;
}

function salvarAlvo(valor) {
    localStorage.setItem(CHAVE_ALVO, JSON.stringify(valor));
}

/* Contas antigas não dizem se são do cartão. Nelas, parcela conta como cartão */
function vemNoCartao(conta) {
    return conta.cartao === undefined ? Boolean(conta.ultimo) : conta.cartao;
}

function somarContas(contas) {
    return contas.reduce((soma, conta) => soma + conta.valor, 0);
}

function mostrarTeto(salario, mercado, contas) {
    const alvo = lerAlvo();
    const jaNoCartao = somarContas(contas.filter(vemNoCartao));
    const foraDoCartao = somarContas(contas) - jaNoCartao;
    const maximo = Math.round((salario - mercado - foraDoCartao) * 100) / 100;
    const teto = maximo - alvo;
    const livre = Math.round((teto - jaNoCartao) * 100) / 100;
    const cabe = alvo > 0 && livre >= 0;
    let frase = 'Passando disso, você guarda menos.';

    if (alvo <= 0) {
        frase = 'Escreva um valor para ver até onde o cartão pode ir.';
    } else if (maximo <= jaNoCartao) {
        frase = 'As contas já ocupam todo o salário. Mês difícil? Una pouco.';
    } else if (livre < 0) {
        frase = 'Esse valor não cabe. O máximo é ' + emReais.format(maximo - jaNoCartao) + ', sem compras novas.';
    } else if (jaNoCartao > 0) {
        frase = emReais.format(jaNoCartao) + ' já estão certos no cartão. Sobram '
            + emReais.format(livre) + ' para compras novas.';
    }

    document.querySelector('#cartao-teto').hidden = salario <= 0;
    document.querySelector('#linha-teto').hidden = !cabe;
    document.querySelector('#nome-teto').textContent = 'A fatura de '
        + NOMES_DOS_MESES[(mesAtual() + 1) % 12] + ' pode chegar a';
    document.querySelector('#valor-teto').textContent = emReais.format(teto);
    document.querySelector('#frase-teto').textContent = frase;

    /* Não troca o texto enquanto a pessoa digita */
    if (document.activeElement !== campoAlvo) {
        campoAlvo.value = alvo > 0 ? escreverValor(alvo) : '';
    }
}

campoAlvo.addEventListener('input', () => {
    salvarAlvo(Math.max(0, lerValor(campoAlvo.value)));
    mostrarProximo();
});

campoAlvo.addEventListener('blur', () => mostrarProximo());

/* Meta: um objetivo por vez, medido pelo total guardado */
const CHAVE_META = 'una-meta';
const janelaMeta = document.querySelector('#janela-meta');
const formMeta = document.querySelector('#form-meta');
const avisoMeta = document.querySelector('#aviso-meta');

function lerMeta() {
    return JSON.parse(localStorage.getItem(CHAVE_META));
}

function salvarMeta(meta) {
    localStorage.setItem(CHAVE_META, JSON.stringify(meta));
}

/* Usa a média dos últimos seis meses, contando os que ficaram em zero */
function preverChegada(falta) {
    const meses = lerMeses();
    const recentes = listarPeriodo(meses).slice(-6);
    const soma = recentes.reduce((total, numero) => total + guardadoEm(meses, numero), 0);

    if (soma <= 0) {
        return 'Una um mês para ver quando você chega.';
    }

    const quantos = Math.ceil(falta / (soma / recentes.length));

    if (quantos > 120) {
        return 'No ritmo de hoje, leva mais de dez anos.';
    }

    const ultimo = Math.max(mesAtual() - 1, recentes[recentes.length - 1]);
    return 'No seu ritmo, chega em ' + nomeCompleto(ultimo + quantos) + '.';
}

function mostrarMeta() {
    const meta = lerMeta();

    document.querySelector('#cartao-meta').hidden = !meta;
    document.querySelector('#criar-meta').hidden = Boolean(meta);

    if (!meta) {
        return;
    }

    const total = Math.max(0, calcularTotal());
    const falta = Math.round((meta.valor - total) * 100) / 100;

    document.querySelector('#nome-meta').textContent = meta.nome;
    document.querySelector('#valor-meta').textContent = emReais.format(meta.valor);
    document.querySelector('#barra-meta').style.width = Math.min(100, 100 * total / meta.valor) + '%';
    document.querySelector('#frase-meta').textContent = falta > 0
        ? 'Faltam ' + emReais.format(falta) + '. ' + preverChegada(falta)
        : 'Você chegou! Toque para criar a próxima.';
}

function abrirMeta() {
    const meta = lerMeta();

    formMeta.reset();
    avisoMeta.textContent = '';
    document.querySelector('#apagar-meta').hidden = !meta;

    if (meta) {
        formMeta.elements.nome.value = meta.nome;
        formMeta.elements.valor.value = escreverValor(meta.valor);
    }

    janelaMeta.showModal();
}

document.querySelector('#criar-meta').addEventListener('click', abrirMeta);
document.querySelector('#cartao-meta').addEventListener('click', abrirMeta);
document.querySelector('#cancelar-meta').addEventListener('click', () => fecharJanela(janelaMeta));

document.querySelector('#apagar-meta').addEventListener('click', () => {
    if (confirm('Apagar a meta? O dinheiro guardado continua igual.')) {
        salvarMeta(null);
        fecharJanela(janelaMeta);
        mostrarMeta();
    }
});

formMeta.addEventListener('submit', evento => {
    evento.preventDefault();
    const nome = formMeta.elements.nome.value.trim();
    const valor = lerValor(formMeta.elements.valor.value);

    if (!nome || valor <= 0) {
        avisoMeta.textContent = 'Escreva o nome e um valor maior que zero.';
        return;
    }

    salvarMeta({ nome, valor });
    fecharJanela(janelaMeta);
    mostrarMeta();
});

/* Lembrete: a pasta "lembretes" tem um evento de calendário pronto para cada dia.
   Eles são iguais para todo mundo e não levam nenhum dado seu */
const CHAVE_LEMBRETE = 'una-lembrete';
const janelaLembrete = document.querySelector('#janela-lembrete');
const formLembrete = document.querySelector('#form-lembrete');
const avisoLembrete = document.querySelector('#aviso-lembrete');

function abrirLembrete() {
    formLembrete.elements.dia.value = localStorage.getItem(CHAVE_LEMBRETE) || '';
    avisoLembrete.textContent = '';
    janelaLembrete.showModal();
}

document.querySelector('#abrir-lembrete').addEventListener('click', abrirLembrete);
document.querySelector('#lembrete-unido').addEventListener('click', abrirLembrete);
document.querySelector('#cancelar-lembrete').addEventListener('click', () => fecharJanela(janelaLembrete));

formLembrete.addEventListener('submit', evento => {
    evento.preventDefault();

    if (!navigator.onLine) {
        avisoLembrete.textContent = 'Para criar o lembrete, conecte à internet.';
        return;
    }

    const dia = Number(formLembrete.elements.dia.value);
    const link = document.createElement('a');
    link.href = 'lembretes/dia-' + String(dia).padStart(2, '0') + '.ics';
    link.target = '_blank';
    link.click();

    localStorage.setItem(CHAVE_LEMBRETE, dia);
    document.querySelector('#lembrete-unido').hidden = true;
    avisoLembrete.textContent = 'Agora confirme no calendário. Para trocar o dia depois, apague o aviso antigo lá.';
});
