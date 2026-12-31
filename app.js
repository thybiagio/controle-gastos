const telas = document.querySelectorAll('.tela');
const abas = document.querySelectorAll('.aba');
const barra = document.querySelector('.abas');

function abrirTela(nome) { 
    telas.forEach(tela => {
        tela.classList.toggle("ativa", tela.id === nome);
    });

    abas.forEach((aba, indice) => {
        const estaAtiva = aba.dataset.tela === nome;
        aba.classList.toggle("ativa", estaAtiva);
        aba.setAttribute("aria-current", estaAtiva ? "page" : "false");

        if (estaAtiva) {
            barra.style.setProperty('--posicao', indice);
        }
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

