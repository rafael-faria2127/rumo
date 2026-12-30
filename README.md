# Rumo

App de metas de vida (PWA). Os dados ficam no aparelho, protegidos por senha, e sincronizam com a conta Google.

## Mediana e moda por idade

O GitHub Actions (`.github/workflows/idade.yml`) confere todo dia se o IBGE publicou um trimestre novo da PNAD Contínua e, se sim, roda `scripts/pnad.py` e grava `dados-idade.json`. Para parar, desative o fluxo na aba Actions.

## Saldo do app financeiro

A meta de patrimônio usa o saldo do dia do app Saldo, lido sempre que o Rumo é aberto (o patrimônio líquido; veículos entram só no patrimônio total). Os dados são lidos cifrados, só no aparelho, e nada é alterado no Saldo.

## Dados que se atualizam sozinhos

- IBGE e Banco Central: conferidos uma vez por dia ao abrir o app.
- Tabela FIPE: valor dos veículos adicionados na meta de patrimônio.
- `fontes.html` mostra quais fontes respondem no seu aparelho.
