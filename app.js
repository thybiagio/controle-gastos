const telas = document.querySelectorAll('.tela');
const abas = document.querySelectorAll('.aba');

/* Traço das abas: altura 0 é uma reta, ALTURA_CURVA é a curva da Una */
const ALTURA_CURVA = 12;
const DURACAO = 450;
const menosMovimento = window.matchMedia('(prefers-reduced-motion: reduce)');
const tracos = new Map();

abas.forEach(aba => {
    tracos.set(aba, { linha: aba.querySelector('.traco path'), altura: 0, quadro: 0 });
});

function desenharTraco(traco, altura) {
    const desce = 13 + altura;
    const sobe = 13 - altura;

    traco.altura = altura;
    traco.linha.setAttribute('d', `M3 13C3 ${desce} 18 ${desce} 18 13C18 ${sobe} 33 ${sobe} 33 13`);
}

function animarTraco(traco, destino) {
    cancelAnimationFrame(traco.quadro);

    if (menosMovimento.matches) {
        desenharTraco(traco, destino);
        return;
    }

    const origem = traco.altura;
    let inicio;

    function passo(agora) {
        inicio = inicio ?? agora;

        const tempo = Math.min((agora - inicio) / DURACAO, 1);
        const suave = (1 - Math.cos(Math.PI * tempo)) / 2;

        desenharTraco(traco, origem + (destino - origem) * suave);

        if (tempo < 1) {
            traco.quadro = requestAnimationFrame(passo);
        }
    }

    traco.quadro = requestAnimationFrame(passo);
}

function abrirTela(nome) { 
    telas.forEach(tela => {
        tela.classList.toggle("ativa", tela.id === nome);
    });

    abas.forEach(aba => {
        const estaAtiva = aba.dataset.tela === nome;
        aba.classList.toggle("ativa", estaAtiva);
        aba.setAttribute("aria-current", estaAtiva ? "page" : "false");
        animarTraco(tracos.get(aba), estaAtiva ? ALTURA_CURVA : 0);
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

