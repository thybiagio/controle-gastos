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
    salvarMes(mesEscolhido.value, lerFormulario());
    mostrarInicio();
    abrirTela('inicio');
});

const livrePrevia = document.querySelector('#livre-previa');
const emReais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

function lerValor(texto) {
    const limpo = texto.replace(/\.(?=\d{3})/g, '').replace(',', '.');
    return Number(limpo) || 0;
}

function lerFormulario() {
    const mes = {};

    for (const [nome, texto] of new FormData(formMes)) {
        mes[nome] = lerValor(texto);
    }

    return mes;
}

function calcularLivre(mes) {
    return mes.salario - mes.guardado - mes.fixos - mes.fatura - mes.mercado - mes.outros;
}

formMes.addEventListener('input', () => {
    const livre = calcularLivre(lerFormulario());
    livrePrevia.textContent = emReais.format(livre);
});

/* Meses salvos no aparelho */
const CHAVE = 'una-meses';
const mesEscolhido = document.querySelector('#mes-escolhido');
const totalGuardado = document.querySelector('#total-guardado');
const valorLivre = document.querySelector('#valor-livre');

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
    const nomes = Object.keys(meses).sort();
    let total = 0;

    for (const nome of nomes) {
        total += meses[nome].guardado;
    }

    const ultimo = meses[nomes[nomes.length - 1]];

    totalGuardado.textContent = emReais.format(total);
    valorLivre.textContent = emReais.format(ultimo ? calcularLivre(ultimo) : 0);
}

const hoje = new Date();
const numeroDoMes = String(hoje.getMonth() + 1).padStart(2, '0');
mesEscolhido.value = hoje.getFullYear() + '-' + numeroDoMes;

mostrarInicio();



/* Traz de volta um mês já salvo */
function escreverValor(numero) {
    if (!numero) {
        return '';
    }

    return numero.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function preencherFormulario() {
    const mes = lerMeses()[mesEscolhido.value] || {};

    for (const campo of formMes.querySelectorAll('input[name]')) {
        campo.value = escreverValor(mes[campo.name]);
    }

    formMes.dispatchEvent(new Event('input'));
}

mesEscolhido.addEventListener('change', preencherFormulario);

preencherFormulario();