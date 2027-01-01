<p align="center">
  <img src="docs/capa.svg" alt="Una: o logo sobre uma linha contínua que cresce a cada mês" width="100%">
</p>

<h3 align="center">Una um mês ao outro.</h3>

<p align="center">
  Um app para criar o hábito de guardar dinheiro todo mês.<br>
  Funciona no celular, sem internet e sem cadastro.
</p>

<p align="center">
  <a href="https://thybiagio.github.io/controle-gastos/"><strong>Abrir o app</strong></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/HTML-3b0d1c" alt="HTML">
  <img src="https://img.shields.io/badge/CSS-3b0d1c" alt="CSS">
  <img src="https://img.shields.io/badge/JavaScript-3b0d1c" alt="JavaScript">
  <img src="https://img.shields.io/badge/PWA-ff7152" alt="PWA">
  <img src="https://img.shields.io/badge/licen%C3%A7a-Apache%202.0-bfd0ff" alt="Licença Apache 2.0">
</p>

## A ideia

Muitos apps de finanças pedem que você anote cada gasto do dia. A Una pede uma coisa só: uma vez por mês, diga para onde vai o salário. O que sobra vai para a poupança.

> **poupança = salário − contas fixas − fatura − mercado**

Cada mês guardado vira meia volta de uma linha. Meses seguidos formam um traço contínuo, e quanto mais você guarda, maior é a curva. Um mês sem guardar interrompe o traço, mas não apaga o que já foi feito.

## Telas

| Início | Atualizar | Próximo mês | Histórico |
| :---: | :---: | :---: | :---: |
| <img src="docs/telas/inicio.png" alt="Início: total guardado, curva dos meses, quanto ainda pode gastar e a meta" width="200"> | <img src="docs/telas/atualizar.png" alt="Atualizar: formulário do mês e o valor que vai para a poupança" width="200"> | <img src="docs/telas/proximo-mes.png" alt="Próximo mês: previsão, teto de gastos e contas" width="200"> | <img src="docs/telas/historico.png" alt="Histórico: média guardada e barras de cada mês" width="200"> |
| Como estou? | Para onde vai o salário? | Como fica o mês que vem? | Como foi até aqui? |

*Os valores das imagens são inventados.*

## O que ela faz

- **Une os meses:** calcula a poupança e desenha a sequência na curva.
- **Lê a fatura em PDF:** preenche o total, separa os gastos por categoria e sugere as parcelas que ainda faltam.
- **Define um teto de gastos:** você diz quanto quer guardar, e ela mostra quanto ainda pode gastar, somando contas, mercado e cartão.
- **Acompanha uma meta:** estima o mês de chegada pela média dos últimos seis meses.
- **Compara os meses:** mostra em que categoria o cartão subiu ou desceu.
- **Lembra você:** cria um aviso mensal no calendário do celular.
- **Faz backup:** salva e restaura tudo por um arquivo.

## Privacidade

- Os dados ficam **só no seu aparelho**. Não há conta, servidor nem rastreamento.
- A fatura é lida no próprio navegador. O PDF **não é enviado nem guardado**.
- Como nada sai do aparelho, o **backup é a única cópia**. Vale fazer um todo mês.

## Tecnologias

Sem framework, sem etapa de build e sem dependências para instalar: o que está no repositório é o que roda no navegador.

| Tecnologia | Para que serve na Una |
| --- | --- |
| **HTML, CSS e JavaScript** | Toda a interface e as contas |
| **localStorage** | Guardar os meses, as contas e a meta no aparelho |
| **Service Worker** | Abrir sem internet, com uma cópia completa de cada versão |
| **Web App Manifest** | Instalar na tela de início, como um app |
| **SVG** | Desenhar o logo, os ícones e a curva dos meses |
| **View Transitions e Web Animations** | Deslizar entre as telas e animar janelas |
| **[pdf.js](https://github.com/mozilla/pdf.js)**, da Mozilla | Ler o texto da fatura. Só é carregado quando um PDF é escolhido |
| **Web Share** | Salvar o backup pelo menu de compartilhar do celular |
| **iCalendar (`.ics`)** | Criar o lembrete mensal |
| **Google Fonts** | Baixar a letra Sora, que depois fica guardada no aparelho |
| **GitHub Pages** | Publicar o site |

## Detalhes que valem contar

**A leitura da fatura confere o próprio resultado.** Num PDF, o texto é só um conjunto de palavras com posições. A Una procura "Total" e pega o valor na mesma linha; depois compara com o valor do topo da página. Se forem diferentes, não preenche nada. As categorias só valem se a soma de todas as compras for igual ao total.

**As versões não se misturam.** O service worker guarda todos os arquivos do app de uma vez. Se um falhar, descarta a cópia nova e continua com a anterior.

**O movimento é opcional.** Quem ativa "Reduzir movimento" no aparelho usa o app sem animações.

## Rodar no computador

```bash
git clone https://github.com/thybiagio/controle-gastos.git
cd controle-gastos
python -m http.server 8000
```

Depois, abra `http://localhost:8000`. É preciso um servidor local porque a leitura do PDF e o modo sem internet não funcionam com o arquivo aberto direto do disco.

<details>
<summary><strong>Organização dos arquivos</strong></summary>

| Arquivo | Função |
| --- | --- |
| `index.html` | As quatro telas e as janelas |
| `style.css` | Cores, medidas e animações da marca |
| `app.js` | Meses, contas, histórico e backup |
| `planos.js` | Teto de gastos, meta e lembrete |
| `fatura.js` | Leitura da fatura em PDF |
| `movimento.js` | Transições, gestos e ícones que se expandem |
| `sw.js` | Funcionamento sem internet |
| `leitor/` | pdf.js |
| `lembretes/` | Um evento de calendário para cada dia, de 1 a 28 |
| `marca/` | Logo e ícones |

Ao publicar uma versão, o número `?v=` do `index.html` e a constante `VERSAO` do `sw.js` mudam juntos.

</details>

## Limites de hoje

- A leitura do PDF só entende faturas **Ourocard**, do Banco do Brasil, sem senha. Nos outros cartões, o total é digitado.
- Os dados não passam sozinhos de um aparelho para outro. Para isso, use o backup.

## Licença

Distribuído sob a licença [Apache 2.0](LICENSE). O pdf.js, na pasta `leitor/`, pertence à Mozilla Foundation e usa a [mesma licença](leitor/LICENSE).
