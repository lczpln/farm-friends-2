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
| Parreira | 12 | 1.000 | 65 | 1 | 3 dias | dez–fev e jul–ago | 1 / 3 dias |
| Jabuticabeira | 18 | 2.150 | 160 | 2 | 5 dias | set–nov | 2 / 6 dias |
| Laranjeira | 22 | 5.500 | 230 | 2 | 6 dias | fev–jun e set–dez | 2 / 6 dias |
| Mangueira | 28 | 8.300 | 325 | 4 | 7 dias | out–jan | 2 / 6 dias |

- Entre duas frutíferas, mesmo de espécies diferentes, os centros precisam ficar a pelo menos **três casas
  em um dos eixos** do terreno (Lucas, 2026-12-28; antes eram cinco). Duas para cada lado ainda está perto
  demais. Três numa direção bastam para a distância. Entre um pé de fruta e uma árvore comum vale a regra da
  semente comum, dois passos na grade, com a diagonal permitida.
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
| Uva | 43,12 | 71,42 | 23,48 | 31,35 dias | 17 / 45 dias |
| Jabuticaba | 87,15 | 176,00 | 57,87 | 34,36 dias | 17 / 41 dias |
| Laranja | 207,73 | 252,91 | 83,15 | 32,78 dias | 26 / 72 dias |
| Manga | 395,17 | 714,84 | 235,03 | 29,82 dias | 17 / 37 dias |

## Espaço e renda por bioma

`pnpm exec tsx tools/crops/fruit-sim.ts` abre os quatro mapas pelo carregador do servidor. Testa a fazenda
inicial e uma fazenda onde o jogador limpou todos os recursos removíveis. Preserva as construções,
o campo da horta, caminhos, água, entradas e cenário fixo. Repõe mudas e energia para isolar a área útil.
Cada plantio passa por `plantTree` e altera o mapa do teste antes do próximo. O estudo não desconta o tempo
e os recursos da limpeza, nem simula a volta de mato e pedras durante a implantação.

Cada coluna é uma fazenda independente. O misto alterna uva, jabuticaba, laranja e manga nessa ordem.
Testamos por linhas e nas 9 posições de uma grade de três casas, depois preenchemos as sobras por linhas.
A tabela dá o maior plantio **observado** entre os 10 arranjos. Novos desenhos da fazenda e outras ordens
podem produzir números diferentes. Na Serra limpa, por exemplo, deslocar a grade elevou o misto de 52 a 54
árvores. No Campo limpo a varredura por linhas já atingiu os maiores valores observados.

| Mapa | Só uva | Só jabuticaba | Só laranja | Só manga | Misto |
|---|---:|---:|---:|---:|---:|
| Rio inicial | 27 | 51 | 51 | 43 | 40 |
| Rio limpo | 41 | 64 | 64 | 57 | 57 |
| Mata inicial | 22 | 55 | 55 | 43 | 40 |
| Mata limpa | 36 | 65 | 65 | 56 | 56 |
| Serra inicial | 24 | 54 | 54 | 43 | 40 |
| Serra limpa | 36 | 65 | 65 | 56 | 54 |
| Campo inicial | 44 | 70 | 70 | 61 | 62 |
| Campo limpo | 58 | 83 | 83 | 75 | 73 |

A referência **DAY** é a renda diária de um jogador casual no nível indicado, lida de `dayIncomeAt`.
Cada par abaixo é **média anual / pico de ritmo**, em % do DAY. O pico do misto usa um único mês real
para todas as espécies. As monoculturas são avaliadas ao desbloquear cada espécie, quando só há compra
na feira. O misto é avaliado no nível do viveiro. Os percentuais medem renda adicional, sem somar a horta.

| Mapa | Uva N12 | Jabuticaba N18 | Laranja N22 | Manga N28 | Misto N33 |
|---|---:|---:|---:|---:|---:|
| Rio inicial | 13,09 / 21,67 | 14,84 / 29,96 | 17,18 / 20,92 | 15,17 / 27,44 | 4,59 / 7,30 |
| Rio limpo | 19,87 / 32,91 | 18,62 / 37,60 | 21,56 / 26,25 | 20,11 / 36,38 | 6,45 / 10,23 |
| Mata inicial | 10,66 / 17,66 | 16,00 / 32,31 | 18,53 / 22,56 | 15,17 / 27,44 | 4,59 / 7,30 |
| Mata limpa | 17,45 / 28,90 | 18,91 / 38,19 | 21,90 / 26,66 | 19,76 / 35,74 | 6,42 / 10,21 |
| Serra inicial | 11,63 / 19,27 | 15,71 / 31,73 | 18,19 / 22,15 | 15,17 / 27,44 | 4,59 / 7,30 |
| Serra limpa | 17,45 / 28,90 | 18,91 / 38,19 | 21,90 / 26,66 | 19,76 / 35,74 | 6,05 / 9,61 |
| Campo inicial | 21,33 / 35,32 | 20,36 / 41,13 | 23,58 / 28,71 | 21,52 / 38,93 | 6,96 / 11,07 |
| Campo limpo | 28,11 / 46,56 | 24,15 / 48,76 | 27,96 / 34,04 | 26,46 / 47,87 | 8,28 / 13,15 |

No nível 33, comparando os mesmos desenhos do Campo limpo, as médias mudam para 1,60% com uva,
4,61% com jabuticaba, 11,05% com laranja e 18,18% com manga. O pico das 75 mangueiras chega a 32,97%.
A possibilidade de fazer mudas baratas torna a manga a melhor escolha para maximizar os ganhos do pomar
nesse nível. A mistura de espécies distribui as colheitas ao longo do ano e reduz a dependência da safra.

### Por que três casas e estes preços

Lucas pediu as frutíferas mais próximas e escolheu três casas em 2026-12-28. Num cercado de 7x7 cabem 8 árvores
misturadas (eram 4 com cinco casas), 6 parreiras (eram 2) ou 6 mangueiras (eram 4). Com três casas dá para ver, tocar
e alcançar cada pé. Com duas, as copas escondem as árvores de trás.

O Campo limpo passou a comportar 58 parreiras, 83 jabuticabeiras, 83 laranjeiras ou 75 mangueiras, mais que o
dobro. Com os preços anteriores (130, 375, 520 e 725 por fruta), essas monoculturas renderiam de 56% a 63% do DAY, e
a jabuticaba chegaria a 114% na safra. Fruta e muda baixaram juntas para o pomar inteiro render o mesmo de antes:
uva a 50% do preço anterior, jabuticaba a 43%, laranja a 44% e manga a 45%. Assim a muda continua se pagando em
cerca de um mês, os casos mais densos ficam perto de um quarto do DAY e abaixo de metade em ritmo de safra. O jogo
não reduz o valor de uma fruta em função do tamanho do pomar.

A simulação de visitas dá o mesmo resultado para quem entra quatro vezes por dia e para quem joga o dia todo. Quem
entra uma vez por dia, com até duas horas de variação no horário, colhe menos: a muda se paga em 34 a 40 dias e o
pomar cheio rende de 20% a 22% do DAY.

Quem comprou mudas pelo preço anterior não recebe a diferença de volta (Lucas, 2026-12-28).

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
2.339 por dia, equivalentes a 1,27 canteiro de cebola por rodada ou 10,5 lances de pesca. Com cinco de cada,
o pomar rende 3.898 por dia (2,29% do DAY). O misto de 73 no Campo limpo custa 146 energias e rende
14.081 por dia. Isso equivale a 7,65 canteiros de cebola ou 63,3 lances. A horta continua sendo a principal
fonte de renda e progressão. O pomar favorece quem já ocupa as outras atividades e volta para colher.

## Quando consertar compensa

A obra equivale a 45.620 réis ao contar a venda de 80 lenhas a 4 e 60 pedras a 5. Cada preparo deixa de
vender uma fruta. Usando frutas comuns, o primeiro lote já cobre o valor da fruta investida. Somadas as
seis horas de preparo, isso leva 3,25 / 5,25 / 6,25 / 7,25 dias, respectivamente, com obra pronta.
A tabela compara o conserto com continuar comprando as próximas mudas na feira.

| Fruta | Economia por muda | Preparos que pagam a obra | Com desconto máximo de 10% na feira |
|---|---:|---:|---:|
| Uva | 935 | 49 | 55 |
| Jabuticaba | 1.990 | 23 | 26 |
| Laranja | 5.270 | 9 | 10 |
| Manga | 7.975 | 6 | 7 |

Uma de cada na feira custa 16.950. Para chegar a cinco de cada, comprar tudo sairia por 84.750.
Consertar e preparar as 16 restantes custa 65.690 no total, incluindo as primeiras mudas, a obra,
materiais e o valor das 16 frutas. Economia de 19.060. Com três de cada, comprar na feira ainda sai mais barato.
No misto de 73, a economia sobe para 230.205.
Os 69 preparos exigem pelo menos 17 dias e 6 horas de uso contínuo, além do tempo para obter os frutos.
Uma fazenda com poucas vagas livres pode nunca recuperar o conserto. Frutos com estrelas aumentam o
custo de oportunidade. `pnpm exec tsx tools/crops/nursery-sim.ts` compara todas as qualidades.
