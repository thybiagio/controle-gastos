/* Contas: as fixas são pagas com o salário. As parcelas do cartão já vêm
   dentro da fatura, por isso nunca entram na soma das contas fixas */
const CHAVE_CONTAS = 'una-contas';
const janelaConta = document.querySelector('#janela-conta');
const formConta = document.querySelector('#form-conta');
const avisoConta = document.querySelector('#aviso-conta');

/* A conta que já terminou fica mais um mês, para quem une o mês passado com atraso */
function lerContas() {
    const contas = JSON.parse(localStorage.getItem(CHAVE_CONTAS)) || [];
    return contas.filter(conta => valeEm(conta, mesAtual() - 1));
}

function salvarContas(contas) {
    localStorage.setItem(CHAVE_CONTAS, JSON.stringify(contas));
}

/* Conta sem "ultimo" é de todo mês */
function valeEm(conta, numero) {
    return !conta.ultimo || paraNumero(conta.ultimo) >= numero;
}

/* Contas antigas não dizem se são do cartão. Nelas, parcela conta como cartão */
function ehDoCartao(conta) {
    return conta.cartao === undefined ? Boolean(conta.ultimo) : conta.cartao;
}

function somarContas(contas) {
    return Math.round(contas.reduce((soma, conta) => soma + conta.valor, 0) * 100) / 100;
}

function explicarPrazo(conta) {
    if (!conta.ultimo) {
        return 'todo mês';
    }

    const ultimo = paraNumero(conta.ultimo);
    const faltam = ultimo - mesAtual();

    if (faltam < 1) {
        return 'até ' + nomeCurto(ultimo);
    }

    return faltam === 1 ? 'última parcela' : 'faltam ' + faltam + ', até ' + nomeCurto(ultimo);
}

/* Salva a lista e redesenha o que depende dela */
function mudarContas(contas) {
    salvarContas(contas);
    mostrarProximo();
}

/* Mostra numa lista só as contas escolhidas. Tocar no nome abre para corrigir */
function listarContas(seletor, escolher) {
    const todas = lerContas();
    const escolhidas = todas.filter(escolher);

    document.querySelector(seletor).replaceChildren(...escolhidas.map(conta => criarItem(
        conta.nome, explicarPrazo(conta), conta.valor, 'Apagar ' + conta.nome + ' da lista?',
        () => mudarContas(todas.filter(outra => outra !== conta)),
        () => abrirConta(ehDoCartao(conta), conta, todas)
    )));

    return escolhidas;
}

/* Contas fixas em Atualizar: a soma da lista preenche o campo */
const campoFixos = document.querySelector('#campo-fixos');
const botaoSoma = document.querySelector('#usar-soma');
let fixosDigitado = false;
let somaFixas = 0;

function mostrarFixas() {
    const numero = mesEscolhido.value ? paraNumero(mesEscolhido.value) : mesAtual();
    const fixas = listarContas('#lista-fixas', conta => valeEm(conta, numero) && !ehDoCartao(conta));
    const mesNovo = botaoApagar.hidden;

    somaFixas = somarContas(fixas);
    const texto = fixas.length ? escreverValor(somaFixas) : '';

    /* Não mexe em mês já unido nem em valor digitado: nesses, só oferece a soma */
    if (mesNovo && !fixosDigitado && campoFixos.value !== texto) {
        campoFixos.value = texto;
        formMes.dispatchEvent(new Event('input'));
    }

    mostrarResumoFixas();
}

function mostrarResumoFixas() {
    const valor = lerValor(campoFixos.value);

    document.querySelector('#resumo-fixas').textContent = escreverValor(valor);
    botaoSoma.textContent = 'Usar a soma: ' + emReais.format(somaFixas);
    botaoSoma.hidden = somaFixas === 0 || somaFixas === valor;
}

botaoSoma.addEventListener('click', () => {
    campoFixos.value = escreverValor(somaFixas);
    campoFixos.dispatchEvent(new Event('input', { bubbles: true }));
    fixosDigitado = false;
});

/* Janela de conta: a mesma para criar e para corrigir */
let contaAberta = null;

function abrirConta(cartao, conta, todas) {
    const faltam = conta && conta.ultimo ? paraNumero(conta.ultimo) - mesAtual() : 0;

    contaAberta = conta ? { conta, todas, parcelas: faltam > 0 ? String(faltam) : '' } : null;
    formConta.reset();
    formConta.elements.tipo.value = cartao ? 'cartao' : 'fixa';

    if (conta) {
        formConta.elements.nome.value = conta.nome;
        formConta.elements.valor.value = escreverValor(conta.valor);
        formConta.elements.parcelas.value = contaAberta.parcelas;
    }

    document.querySelector('#titulo-conta').textContent = conta ? 'Corrigir conta' : 'Nova conta';
    document.querySelector('#salvar-conta').textContent = conta ? 'Salvar' : 'Adicionar';
    avisoConta.textContent = '';
    explicarTipo();
    janelaConta.showModal();
}

/* Parcela do cartão precisa dizer quantas faltam. Conta fixa pode ser de todo mês */
function explicarTipo() {
    const cartao = formConta.elements.tipo.value === 'cartao';

    document.querySelector('#nota-tipo').textContent = cartao
        ? 'Já vem dentro da fatura.'
        : 'Paga com o salário, fora do cartão.';
    formConta.elements.parcelas.required = cartao;
    formConta.elements.parcelas.placeholder = cartao ? '3' : 'todo mês';
}

formConta.addEventListener('change', explicarTipo);
document.querySelector('#abrir-conta').addEventListener('click', () => abrirConta(false));
document.querySelector('#nova-fixa').addEventListener('click', () => abrirConta(false));
document.querySelector('#cancelar-conta').addEventListener('click', () => fecharJanela(janelaConta));

formConta.addEventListener('submit', evento => {
    evento.preventDefault();
    const dados = new FormData(formConta);
    const nome = dados.get('nome').trim();
    const valor = lerValor(dados.get('valor'));
    const parcelas = dados.get('parcelas');
    const cartao = dados.get('tipo') === 'cartao';

    if (!nome || valor <= 0) {
        avisoConta.textContent = 'Escreva o nome e um valor maior que zero.';
        return;
    }

    /* Sem mexer nas parcelas, o fim da conta continua o mesmo */
    const mesmoFim = contaAberta && contaAberta.parcelas === parcelas;
    const novoFim = parcelas ? paraNome(mesAtual() + Number(parcelas)) : null;
    const nova = { nome, valor, ultimo: mesmoFim ? contaAberta.conta.ultimo : novoFim, cartao };

    fecharJanela(janelaConta);
    document.querySelector(cartao ? '#cartao-parcelas' : '#cartao-contas').open = true;
    mudarContas(contaAberta
        ? contaAberta.todas.map(conta => conta === contaAberta.conta ? nova : conta)
        : [...lerContas(), nova]);
});
