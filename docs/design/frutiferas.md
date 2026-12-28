# Frutíferas e viveiro

A área livre da fazenda determina quantas árvores cabem. O jogador pode comprar e preparar mudas da mesma
espécie quantas vezes quiser. Árvores, mudas na bolsa e no baú e o preparo em andamento não reservam vagas.
O jogo verifica o espaço ao plantar. Não há contador de árvores por espécie ou por fazenda.

## Como plantar e colher

A feira vende mudas das 5h às 19h de Brasília a partir do nível da espécie. O preço de tabela é o mesmo
em toda compra, sujeito ao desconto normal de reputação. No nível 33, o conserto do viveiro custa
**45.000 réis, 80 lenhas e 60 pedras**, com seis horas úteis de obra. Depois disso, **uma fruta vira uma
muda da mesma espécie em seis horas**. O preparo funciona com saldo zero, inclusive offline.
Cabe uma muda de cada vez. O dono escolhe a fruta e sua qualidade. A muda não herda estrelas.

| Espécie | Nível | Feira | Fruta comum | Frutos por lote | Primeira colheita | Safra | Intervalo na safra / fora |
|---|---:|---:|---:|---:|---:|---|---:|
| Parreira | 12 | 2.000 | 130 | 1 | 3 dias | dez–fev e jul–ago | 1 / 3 dias |
| Jabuticabeira | 18 | 5.000 | 375 | 2 | 5 dias | set–nov | 2 / 6 dias |
| Laranjeira | 22 | 12.500 | 520 | 2 | 6 dias | fev–jun e set–dez | 2 / 6 dias |
| Mangueira | 28 | 18.500 | 725 | 4 | 7 dias | out–jan | 2 / 6 dias |

- Entre duas frutíferas, mesmo de espécies diferentes, os centros precisam ficar a pelo menos **cinco casas
  em um dos eixos** do terreno. Quatro para cada lado ainda está perto demais. Cinco numa direção bastam
  para a distância. Entre um pé de fruta e uma árvore comum vale a regra da semente comum, dois passos
  na grade, com a diagonal permitida.
- O gramado deve estar livre, com espaço para toda a base adulta, sem fechar passagens. Uma parreira
  atravessa três casas, a mangueira madura toca duas. O jogo reserva a área desde a muda, inclusive nas
  marcações em fila. Recusar o local conserva a muda e a energia.
- O machado tira a frutífera e devolve a muda inteira (Lucas 2026-12-28), sem deixar toco. A que ainda não
  cresceu sai com um golpe e não dá lenha. A crescida cai como a aroeira (golpes, energia e lenha dela).
  Com fruta madura o jogo só oferece Catar, então nenhuma fruta se perde. O tempo crescido se perde: a
  muda replantada recomeça do zero, e por isso Cortar pede um segundo toque. Com a Bolsa cheia, nada é cortado.
  Visitante não corta.
- Plantar custa duas energias. A coleta é gratuita, sem rega e sem XP. A primeira colheita tem prazo
  garantido em qualquer mês. Nas seguintes, a data de **coleta** define o intervalo até o próximo lote.
  A árvore guarda um lote pronto. Perder dias não acumula lotes.
- O servidor sorteia uma qualidade por lote, com cuidado integral e a diferença entre o nível do jogador
  e o da espécie. A data de **maturação** define o teto de duas estrelas fora da safra. Cada unidade vale
  1 / 1,25 / 1,75 / 2,5 vezes o preço comum, arredondado para baixo. Só há sorteio se qualquer qualidade
  couber na bolsa. Uma retirada de muda sem espaço também conserva o preparo pronto.

## Quanto rende cada pé

Valores em réis no nível de desbloqueio, com coleta pontual e sem bônus. O retorno é o primeiro dia em que
as vendas esperadas acumuladas cobrem a compra na feira. A média considera 365 datas de plantio em 2027,
repetindo o calendário. O pagamento da caixa à meia-noite pode acrescentar até um dia. A renda por dia
considera um ano desde o primeiro lote pronto. Safra e entressafra expressam o ritmo por dia, diluindo
a colheita pelo intervalo. Uma colheita de dois em dois dias pode pagar o dobro desse ritmo no dia da coleta.

| Fruta | Média por dia | Safra | Entressafra | Retorno médio da feira | Melhor / pior data |
|---|---:|---:|---:|---:|---:|
| Uva | 86,29 | 142,91 | 46,98 | 31,00 dias | 16 / 45 dias |
| Jabuticaba | 204,20 | 412,38 | 135,59 | 34,36 dias | 17 / 41 dias |
| Laranja | 469,82 | 572,00 | 188,07 | 33,09 dias | 26 / 72 dias |
| Manga | 881,65 | 1.594,84 | 524,36 | 29,82 dias | 17 / 37 dias |

## Espaço e renda por bioma

`pnpm exec tsx tools/crops/fruit-sim.ts` abre os quatro mapas pelo carregador do servidor. Testa a fazenda
inicial e uma fazenda onde o jogador limpou todos os recursos removíveis. Preserva as construções,
o campo da horta, caminhos, água, entradas e cenário fixo. Repõe mudas e energia para isolar a área útil.
Cada plantio passa por `plantTree` e altera o mapa do teste antes do próximo. O estudo não desconta o tempo
e os recursos da limpeza, nem simula a volta de mato e pedras durante a implantação.

Cada coluna é uma fazenda independente. O misto alterna uva, jabuticaba, laranja e manga nessa ordem.
Testamos por linhas e nas 25 posições de uma grade de cinco casas, depois preenchemos as sobras por linhas.
A tabela dá o maior plantio **observado** entre os 26 arranjos. Novos desenhos da fazenda e outras ordens
podem produzir números diferentes. Na Serra inicial, por exemplo, deslocar a grade elevou o misto de 20 a 24
árvores. No Campo limpo a varredura por linhas já atingiu os maiores valores observados.

| Mapa | Só uva | Só jabuticaba | Só laranja | Só manga | Misto |
|---|---:|---:|---:|---:|---:|
| Rio inicial | 15 | 27 | 27 | 24 | 24 |
| Rio limpo | 19 | 30 | 30 | 28 | 28 |
| Mata inicial | 15 | 28 | 28 | 24 | 24 |
| Mata limpa | 19 | 31 | 31 | 28 | 28 |
| Serra inicial | 17 | 28 | 28 | 23 | 24 |
| Serra limpa | 19 | 30 | 30 | 27 | 27 |
| Campo inicial | 23 | 33 | 33 | 31 | 29 |
| Campo limpo | 28 | 36 | 36 | 34 | 35 |

A referência **DAY** é a renda diária de um jogador casual no nível indicado, lida de `dayIncomeAt`.
Cada par abaixo é **média anual / pico de ritmo**, em % do DAY. O pico do misto usa um único mês real
para todas as espécies. As monoculturas são avaliadas ao desbloquear cada espécie, quando só há compra
na feira. O misto é avaliado no nível do viveiro. Os percentuais medem renda adicional, sem somar a horta.

| Mapa | Uva N12 | Jabuticaba N18 | Laranja N22 | Manga N28 | Misto N33 |
|---|---:|---:|---:|---:|---:|
| Rio inicial | 14,55 / 24,10 | 18,40 / 37,17 | 20,57 / 25,05 | 18,89 / 34,18 | 6,16 / 9,85 |
| Rio limpo | 18,43 / 30,52 | 20,45 / 41,30 | 22,86 / 27,83 | 22,04 / 39,87 | 7,19 / 11,50 |
| Mata inicial | 14,55 / 24,10 | 19,09 / 38,54 | 21,33 / 25,97 | 18,89 / 34,18 | 6,16 / 9,85 |
| Mata limpa | 18,43 / 30,52 | 21,13 / 42,67 | 23,62 / 28,76 | 22,04 / 39,87 | 7,19 / 11,50 |
| Serra inicial | 16,49 / 27,31 | 19,09 / 38,54 | 21,33 / 25,97 | 18,11 / 32,75 | 6,16 / 9,85 |
| Serra limpa | 18,43 / 30,52 | 20,45 / 41,30 | 22,86 / 27,83 | 21,25 / 38,45 | 6,65 / 10,51 |
| Campo inicial | 22,31 / 36,95 | 22,49 / 45,43 | 25,14 / 30,61 | 24,40 / 44,14 | 7,25 / 11,52 |
| Campo limpo | 27,16 / 44,98 | 24,54 / 49,56 | 27,43 / 33,39 | 26,76 / 48,41 | 8,71 / 13,80 |

No nível 33, comparando os mesmos desenhos do Campo limpo, as médias mudam para 1,54% com uva,
4,69% com jabuticaba, 10,84% com laranja e 18,39% com manga. O pico das 34 mangueiras chega a 33,35%.
A possibilidade de fazer mudas baratas torna a manga a melhor escolha para maximizar os ganhos do pomar
nesse nível. A mistura de espécies distribui as colheitas ao longo do ano e reduz a dependência da safra.

Para escolher o espaçamento, repetimos o teste com `FRUIT_TREE_SPACING = 4` e os preços desta tabela.
No Campo inicial, couberam 31 parreiras ou 46 jabuticabeiras. No Campo limpo, a grade de quatro
casas comportou 38 parreiras, 52 jabuticabeiras, 52 laranjeiras ou 48 mangueiras. Essas monoculturas
renderam de 35,44% a 39,62% do DAY médio do nível de desbloqueio. A jabuticaba chegou a 71,58% em safra.
Na Mata inicial, passar de quatro para cinco casas reduziu o misto de 28 para 24 e as parreiras de 17
para 15. Manter a distância normal das árvores comuns permite começar um pomar mesmo na mata fechada.

Ajustamos em conjunto os preços dos frutos e das mudas para preservar a recuperação do investimento em
cerca de um mês. Com os preços anteriores, mesmo com o novo espaço, 28 parreiras a 200 por uva chegariam
a cerca de 42% do DAY médio no nível 12. Agora os casos mais densos do Campo limpo ficam perto de um
quarto do DAY e abaixo de metade em ritmo de safra. Esses números orientam a calibração. O jogo não
reduz o valor de uma fruta em função do tamanho do pomar.

## Comparação com a horta e a pesca

A horta usa a última semente liberada, fruto comum e venda líquida da semente. Uma rodada em um canteiro
já arado gasta duas energias de plantio e uma de rega. A água dura pelo menos 24 horas e pode servir a outras
rodadas. A pesca usa o melhor ponto e horário entre os pontos do catálogo base, inclusive em fazendas
de amigos, sem isca e fora da piracema. Cada lance custa duas energias. A média inclui falhas e estrelas do
[modelo da pesca](fishing-balance.md). No modelo, o rio do quintal obteve a maior média com as varas de cobre e de prata.

| Nível | DAY | Barra de energia | Horta por rodada | Horta por energia | Pesca por lance | Pesca por energia |
|---|---:|---:|---|---:|---:|---:|
| 12 | 8.897 | 110 | Girassol 220 | 73,33 | 38,95 | 19,48 |
| 18 | 29.957 | 115 | Batata 920 | 306,67 | 39,84 | 19,92 |
| 22 | 61.663 | 120 | Tomate 1.370 | 456,67 | 40,46 | 20,23 |
| 28 | 112.000 | 125 | Batata-doce 1.700 | 566,67 | 216,22 | 108,11 |
| 33 | 170.000 | 130 | Cebola 1.840 | 613,33 | 222,29 | 111,14 |

O custo do pomar em energia é inicial. Dividir renda recorrente por uma coleta gratuita daria um indicador
sem utilidade. No nível 33, 12 árvores, três de cada espécie, custam 24 energias de plantio e rendem
5.239 por dia, equivalentes a 2,85 canteiros de cebola por rodada ou 15 lances de pesca. Com cinco de cada,
o pomar rende 8.732 por dia (5,14% do DAY). O misto de 35 no Campo limpo custa 70 energias e rende
14.799 por dia. Isso equivale a 8,04 canteiros de cebola ou 42,4 lances. A horta continua sendo a principal
fonte de renda e progressão. O pomar favorece quem já ocupa as outras atividades e volta para colher.

## Quando consertar compensa

A obra equivale a 45.620 réis ao contar a venda de 80 lenhas a 4 e 60 pedras a 5. Cada preparo deixa de
vender uma fruta. Usando frutas comuns, o primeiro lote já cobre o valor da fruta investida. Somadas as
seis horas de preparo, isso leva 3,25 / 5,25 / 6,25 / 7,25 dias, respectivamente, com obra pronta.
A tabela compara o conserto com continuar comprando as próximas mudas na feira.

| Fruta | Economia por muda | Preparos que pagam a obra | Com desconto máximo de 10% na feira |
|---|---:|---:|---:|
| Uva | 1.870 | 25 | 28 |
| Jabuticaba | 4.625 | 10 | 12 |
| Laranja | 11.980 | 4 | 5 |
| Manga | 17.775 | 3 | 3 |

Uma de cada na feira custa 38.000. Para chegar a três de cada, comprar tudo sairia por 114.000.
Consertar e preparar as oito restantes custa 87.120 no total, incluindo as primeiras mudas, a obra,
materiais e o valor das oito frutas. Economia de 26.880. No misto de 35, a economia sobe para 226.605.
Os 31 preparos exigem pelo menos 7 dias e 18 horas de uso contínuo, além do tempo para obter os frutos.
Uma fazenda com poucas vagas livres pode nunca recuperar o conserto. Frutos com estrelas aumentam o
custo de oportunidade. `pnpm exec tsx tools/crops/nursery-sim.ts` compara todas as qualidades.
