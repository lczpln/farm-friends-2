# Crops catalogue: everything we may add later

Status: research catalogue (2026-12-06), the pool to pick new crops from. The playable ladder and its balance
live in `crops-balance.md`; when a crop moves from here into the game, it gets a game time from its **real order**
(the ladder rule) and a check with `tools/crops/sim.py --check`.

108 crops in three groups: vegetables and herbs (36), field crops (30), fruit trees, vines and perennials (42).
Already in `crops-balance.md` and not repeated: rabanete, alface, feijão, couve, melancia, cenoura, amendoim,
girassol, milho, abóbora, batata, tomate, morango, batata-doce, mandioca, cana, café, manga, jabuticaba, laranja.

**How to read it**
- *Real cycle:* sowing or planting to first harvest. DAT = days after transplanting.
- *Season* in Minas: **águas** Oct–Mar (hot, wet), **seca** Apr–Sep (mild, dry), **safrinha** = sown Feb–Mar.
- *Food:* the soil gauge it drains most (folha = N, raiz = P, fruto = K; design 6b). "Fixes N" = gives folha back.
- *Biome:* rio (wet clay), mata (shade), serra (cool highland), campo (dry cerrado flat). A fit, never a lock.
- *Game role* (proposal): **rápida** (real < 60 d), **média** (60–110 d), **lenta** (110–200 d), **longa** (> 200 d,
  top of the ladder), **colhe várias vezes** (plant once, pick many times), **árvore** (tile entity, design 6c),
  **solo** (green manure: grows, is cut, feeds the soil), **ração** (animal feed, design 6h).
- *Src:* source in section 4. **Bold numbers are quoted from that source**; the rest are common agronomy values
  that were not checked in a source. "—" = no source read for that row.

## 1. Vegetables and herbs (hortaliças)

| Crop | Real cycle | Keeps producing | Season | Water | Sun | Food | Biome | Game role | Src |
|---|---|---|---|---|---|---|---|---|---|
| Rúcula | **40–60 d** | 2–3 regrowth cuts | **seca** | high | sun / half shade | folha | rio | rápida | H1 |
| Mostarda | **45–50 d** | leaves for ~1 month | **seca** | medium | sun | folha | any | rápida | H1 |
| Manjericão | **45 DAT** to first cut | **cuts every ~45 d** | águas | medium | sun | folha | any | rápida, colhe várias vezes | H2 |
| Abobrinha | **45–60 d** | picks for 1–2 months | **Aug–May** | medium | sun | fruto | campo | rápida, colhe várias vezes | H1 |
| Pepino | **45–60 d** | picks for 30–45 d | **águas** | high | sun | fruto | rio | rápida, colhe várias vezes | H1 |
| Nabo | **50–60 d** | — | **seca** | medium | sun | raiz | any | rápida | H1 |
| Coentro | **50–60 d** | no (bolts in heat) | **águas** | medium | sun | folha | any | rápida | H1 |
| Beterraba | **60–70 d** | — | **all year**, best seca | medium | sun | raiz | serra | média | H1 |
| Agrião | **60–70 d** | cuts for months | **seca** | **very wet soil** | half shade | folha | rio | média, colhe várias vezes | H1 |
| Salsa (cheiro-verde) | **60–70 d** | leaves for 3–6 months | **seca** | medium | sun / half shade | folha | any | média, colhe várias vezes | H1 |
| Almeirão | **60–70 d** | several cuts | **seca** | medium | sun | folha | any | média | H1 |
| Maxixe | **60–70 d** | picks for 1–2 months | **águas** | medium | sun | fruto | campo | média, colhe várias vezes | H1 |
| Vagem | **60–70 d** | picks for 3–5 weeks | **águas** | medium | sun | fruto; fixes N | any | média, colhe várias vezes | H1 |
| Ervilha (fresh) | **60–70** (no unit given) | picks for 3–4 weeks | **seca (Apr–May)** | medium | sun | fruto; fixes N | serra | média | H1 |
| Espinafre (NZ type) | **60–80 d** | picks for 2–3 months | **seca** | high | sun | folha | rio | média, colhe várias vezes | H1 |
| Hortelã | cut at flowering (~60–90 d) | **perennial, 2–3 cuts a year** | both | high | **half shade, humid** | folha | rio, mata | média, colhe várias vezes | H3 |
| Taioba | **70–100 d** (EPAMIG 60–75) | **perennial**, leaves picked again and again | **águas** | **high** | half shade | folha | mata | média, colhe várias vezes | H1, H9 |
| Quiabo | **70–80 d** | picks every 1–2 days for 2–3 months | **águas** | medium | sun | fruto | campo | média, colhe várias vezes | H1 |
| Cebolinha | **80–100 d** | cut every 30–40 d | **all year** | medium | sun / half shade | folha | any | média, colhe várias vezes | H1 |
| Brócolis | **80–110 d** | ramoso: side shoots 4–6 weeks | **both** (summer/winter cultivars) | medium | sun | folha | serra | média | H1 |
| Chuchu (vine) | **80–110 d** (catalogue 100–120) | **perennial vine, renewed every 3 years, up to 8** | **águas (plant Sep–Oct)** | high, no waterlogging | sun | fruto | rio, serra | média, colhe várias vezes (arbor) | H4 |
| Repolho | **90–110 d** | — | **both** | medium | sun | folha | serra | média | H1 |
| Couve-flor | **90–110 d** | — | **both** | medium | sun | folha | serra | média | H1 |
| Jiló | **90–100 d** | picks for 3–4 months | **águas** | medium | sun | fruto | campo | média, colhe várias vezes | H1 |
| Ora-pro-nóbis | **90–120 d** to first stem cut (EPAMIG 2–3 months) | **cut every 6–10 weeks for 10+ years** | **águas** | **low (survives long droughts)** | sun / half shade | folha | campo, mata | média, colhe várias vezes (hedge) | H6, H9 |
| Pimenta (biquinho, dedo-de-moça, malagueta) | **90–120 d**; cultivars **100–105 DAT** | **~6 months of picking** | **águas** | medium | sun | fruto | campo | média, colhe várias vezes | H1, H5 |
| Pimentão | **100–120 d** | picks for 3–5 months | **águas** | medium–high | sun | fruto | campo | média, colhe várias vezes | H1 |
| Berinjela | **100–120 d** | picks for 3–5 months | **águas** | medium | sun | fruto | campo | média, colhe várias vezes | H1 |
| Milho-pipoca | **120–160 d** | — | **águas (Sep–Nov)** | **550–650 mm a cycle** | sun | fruto | campo | lenta | H8 |
| Cebola | **120–180 d** | — | **seca (Feb–May)**; needs long days | medium | sun | raiz | serra | lenta | H1 |
| Alho | **150–180 d** | — | **seca (Mar–Apr)**; needs cold | medium | sun | raiz | serra | lenta | H1 |
| Inhame (Dioscorea, old "cará") | **150–180 d** (EPAMIG 6–7 months) | — | **plant Jun–Sep** | medium–high | sun | raiz | rio, mata | lenta | H1 |
| Taro (Colocasia, called "inhame" in Minas) | **150–180 d** | — | **águas** | high | sun / half shade | raiz | rio | lenta | H1 |
| Gengibre | **240–300 d** | — | **águas** | high | half shade | raiz | mata | longa | H1 |
| Açafrão-da-terra (cúrcuma) | **ripens from 7–8 months, ~240–300 d** | — | **águas** | **≥ 1,500 mm a year** | sun / half shade | raiz | mata, rio | longa | H7 |
| Mandioquinha (batata-baroa) | **300–360 d** | — | **seca (plant Apr–May)**, mild, high altitude | medium | sun | raiz | serra | longa | H1 |

## 2. Field crops: grains, pulses, roots, fibre, oil, feed and soil

| Crop | Real cycle | Season | Water | Food | Use | Biome | Game role | Src |
|---|---|---|---|---|---|---|---|---|
| Feijão-de-corda (caupi) | **60–80 d** (BRS Guariba **65–70**) | águas or safrinha | **low** | fruto; fixes N | grain | campo | média | G6 |
| Painço | 60–90 d | safrinha / águas | low | fruto | grain (birdseed) | campo | média | — |
| Crotalária juncea | **cut at 70–90 d** (flowering) | **start of the rains** | low | fixes N | green manure | any | solo | G18 |
| Gergelim | **90 d** (BRS Seda) | **águas / safrinha** | **low (300–850 mm)** | fruto | oil, grain | campo | média | G10 |
| Milheto | **flowers at 50–60 d**; grain ~90–100 d | **Oct–Feb** | **low** | folha | feed, straw cover, grain | campo | média, ração | G13 |
| Amaranto | 90–100 d | safrinha | low | fruto | grain | campo | média | — |
| Arroz de sequeiro | ~100–120 d (**early cultivar flowers at ~72 d**) | **águas (sown Oct–Jan)** | medium–high | fruto + N | grain | rio, campo | lenta | G1 |
| Sorgo | **flowers at 51–70 d**; harvest ~100–120 d | **safrinha (Jan 1–Mar 20)** | **low** | fruto | grain, feed | campo | lenta, ração | G3 |
| Soja | **100–150 d** | **águas (Oct 10–Dec 15)** | medium | fruto; fixes N | grain, oil | campo | lenta | G2 |
| Trigo tropical (irrigated) | **105 d** emergence to maturity | **seca (Apr 10–May 31, > 500 m)** | high | fruto | grain → farinha | campo, serra | lenta | G4 |
| Trigo de sequeiro | 110–120 d | safrinha | low–medium | fruto | grain | campo | lenta | — |
| Cevada (irrigated) | **heading at 67 d**; ~110–120 d | **seca (~May), > 500 m** | high | fruto | grain (malt) | serra | lenta | G5 |
| Ervilha seca | **110–120 d** | **seca (April)** | **300–500 mm** (irrigated) | fruto; fixes N | grain | serra | lenta | G9 |
| Grão-de-bico | ~100–120 d (**harvest 60–70 d after flowering**) | **seca** | medium, dislikes wet | fruto; fixes N | grain | campo | lenta | G8 |
| Lentilha | 100–120 d | seca (irrigated) | low–medium | fruto; fixes N | grain | serra | lenta | — |
| Aveia | 110–130 d (cut earlier for feed) | seca (Mar–May) | medium | folha | grain, feed, cover | serra | lenta, ração | — |
| Mamona | **120 d** (BRS Energia) | águas | **low (≥ 500 mm)** | fruto | oil (seed is toxic) | campo | lenta | G12 |
| Linhaça | 120–150 d | seca | low–medium | fruto | oil, fibre | serra | lenta | — |
| Fumo de corda | **first leaf harvest 45–50 DAT**; curing the rope **90–120 d** more | Oct transplant in Minas (not sourced) | medium | folha | leaf (fumo de rolo) | campo | lenta (see note) | G19 |
| Quinoa | **145 d** (BRS Piabiru); species **80–150 d** | safrinha / seca | **low** | fruto | grain | campo | lenta | G14 |
| Algodão | **150–160 d** (BRS 286; **first bolls 105–119 d**) | **águas (Nov–Dec)** | medium | fruto | fibre (cloth), oil | campo | lenta | G11 |
| Mucuna-preta | ~140–180 d | **start of the rains** | low | fixes N | green manure | any | solo | G18 |
| Feijão-de-porco | **180 d** (**flowers at 140 d**) | **start of the rains** | low | fixes N | green manure | any | solo | G18 |
| Cará-do-ar | **4–5 months** | **plant Sep–Nov** | medium | raiz | aerial tuber | mata | lenta | G16 |
| Araruta | **harvest from 6–7 months** | **águas** | **low–medium** | raiz | starch (polvilho) | campo, mata | longa | G16 |
| Taro (field) | ~7–9 months (**corms fill from 120 d**) | **plant mid-Aug–mid-Oct** | high | raiz | root | rio | longa | G15 |
| Cará / inhame (Dioscorea) | 8–10 months | plant Sep–Nov | medium | raiz | root | rio, mata | longa | — |
| Feijão-guandu | grain ~120–180 d; **stand lasts ~3 years, up to 4** | **águas** | **low (deep roots)** | fixes N | feed, green manure, grain | campo | colhe várias vezes, solo, ração | G7 |
| Capim-elefante (Capiaçu) | **first cut ~130 d, then every 60–120 d (90 d advised)** | **planted in águas** | medium–high | folha (**100 kg N/ha/yr**) | feed, silage | rio, campo | colhe várias vezes, ração | G17 |
| Alfafa | first cut 70–90 d, then every 28–35 d | all year if irrigated | high | fixes N | hay | serra | colhe várias vezes, ração | — |

## 3. Fruit trees, vines and perennials

All become **tile entities** (design 6c): plant a seedling, wait for the first fruit, then harvest each season.
"First fruit" is for grafted or cutting-grown plants unless noted; seed-grown plants take much longer.

| Species | First fruit | Season | Harvests / yr | Type | Water | Sun | Cold | Biome | Src |
|---|---|---|---|---|---|---|---|---|---|
| Acerola | **5–12 months** (cuttings) | **main Oct–Apr** | **3–4 (7 irrigated)** | shrub | **1,200–1,600 mm** | sun | **hardy near 0 °C** | campo | F5 |
| Mamão | **8–10 months**; orchard lives 2–3 yr | all year (slower in winter) | continuous | short-lived tree | **1,000–3,000 mm** | sun | **avoid < 15 °C**; frost burns | rio, campo | F1 |
| Maracujá | 6–9 months; **semi-perennial, > 2 yr** | **no flowers Jun–Sep**; picks ~Dec–Jul | one long season | vine | **> 2,500 mm** (irrigated) | sun | **no frost** | rio | F2 |
| Banana | 12–15 months to first bunch, then a bunch per shoot every 8–12 months | all year (peak Oct–Apr) | continuous | herbaceous perennial | high | sun | no frost | rio | — |
| Abacaxi | 14–18 months; ratoon ~12 months later | Nov–Feb (can be induced) | 1 per cycle | bromeliad | **60–150 mm/month** | sun | **light frost only** | campo | F3 |
| Figo | 1–2 yr (cuttings) | **late Nov–Feb (Lavras, MG)** | 1 | small deciduous tree | moderate | sun | **drops leaves in winter** | serra | F15 |
| Amora-preta | 1–2 yr | Nov–Jan | 1 | cane shrub | moderate | sun | **needs < 7 °C to fruit** | serra | F18 |
| Caju (anão precoce) | **1–2 yr** | Aug–Dec (dry season) | 1 | small tree | low | sun | frost-sensitive | campo | F6 |
| Carambola | 1.5–2 yr | Jan–Apr and Jun–Aug | 2–3 | small tree | moderate–high | sun | frost-sensitive | rio | — |
| Pitaya | **first flowers 1.5–2 yr** | **Nov/Dec–Mar/Apr** | **3–5 flushes** | climbing cactus | **drought tolerant** | **sun-scald; light shade** | frost-sensitive | campo | F19 |
| Uva (vine) | 1.5–2 yr | Dec–Feb; winter crop Jul–Aug with double pruning | 1–2 | deciduous vine | low–moderate | sun | winter rest | serra | — |
| Goiaba | **from year 2** | pruning sets it; natural Jan–Apr | 1–2 | small tree | **moderate** | sun | **up to 1,600 m; light frost** | campo, rio | F4 |
| Graviola | **flowers by year 2** grafted, **3** from seed | **Apr–Sep (peak Jun–Jul)** | 1 | small tree | **1,000–1,200 mm** | sun | **no drops below ~12 °C** | campo, rio | F13 |
| Limão (Tahiti) | 2–3 yr | all year, peak Jan–Apr | continuous | small tree | moderate | sun | light frost | campo | — |
| Mexerica / ponkan | 2–3 yr | ponkan Apr–Jul; mexerica May–Aug | 1 | small tree | moderate | sun | light frost | serra, campo | — |
| Pitanga | 2–3 yr | Sep–Nov (often again Feb–Mar) | 1–2 | shrub | moderate | sun / part shade | light frost | mata, campo | — |
| Araçá | 2–3 yr | **Oct–Dec** | 1 | shrub | low–moderate | sun | tolerant | campo | F6 |
| Araticum | **2–3 yr** | **Feb–Mar** | 1 | small tree | low | sun | tolerant | campo | F6 |
| Fruta-do-conde / pinha | 2–3 yr | Feb–Apr | 1–2 | small tree | low–moderate | sun | frost-sensitive | campo | — |
| Atemoia | 2–3 yr | Mar–Jun (**pruning schedules it**) | 1 | small tree | **irrigated** | sun | cooler than pinha | campo, serra | F14 |
| Cacau | 2–3 yr (seedling 3–5) | Oct–Mar + smaller May–Sep | 2 | understory tree | high | **shade** | frost-sensitive | mata | — |
| Pêssego | 2–3 yr | **Oct–Dec (Maria da Fé)** | 1 | deciduous tree | moderate | sun | **≥ 100 h ≤ 7.2 °C; > 900 m** | serra | F16 |
| Ameixa | 2–3 yr | Nov–Jan | 1 | deciduous tree | moderate | sun | needs chill | serra | — |
| Nêspera | 2–3 yr | Jun–Sep | 1 | small tree | moderate | sun | frost hurts flowers | serra | — |
| Mirtilo | 2–3 yr | Sep–Dec | 1 | shrub | moderate–high, acid soil | sun | **needs < 7 °C** | serra | F18 |
| Coco (anão) | **2–3 yr to production** | **all year, picked every 20–35 d** | **continuous** | palm | **~1,500 mm** (irrigated in the SE) | sun | **cold is the main limit** | rio | F8 |
| Cupuaçu | **3 yr** | Jan–Apr | 1 | understory tree | high | **shade when young** | frost-sensitive | mata | F11 |
| Açaí | **3.5 yr** (Pará) | **Jul–Dec (Pará)** | 1 + off-season | clumping palm | **very high** | sun | frost-sensitive | rio | F12 |
| Abacate | 3–4 yr (seedling 6–8) | Feb–Sep by variety | 1 | large tree | moderate, no waterlogging | sun | light frost | serra, campo | — |
| Caqui | 3–4 yr | **Mar–Jul, peak Apr–May (Sul de Minas)** | 1 | deciduous tree | moderate | sun | frost-tolerant | serra | F17 |
| Maçã | 3–4 yr | Jan–Apr | 1 | deciduous tree | moderate | sun | needs chill | serra | — |
| Pera | 3–4 yr | Dec–Feb | 1 | deciduous tree | moderate | sun | needs chill | serra | — |
| Lichia | **3–5 yr**; ~10 from seed | **Dec–Jan** | 1 | tree | moderate–high | sun | **needs a cool, dry winter** | serra, rio | F20 |
| Cagaita | **4–5 yr** | **Sep–Dec; ~15-day window** | 1 | tree | low | sun | tolerant | campo | F6, F7 |
| Baru | **4–5 yr** | **Sep–Oct** | 1 (alternate years) | large tree | low | sun | tolerant | campo | F6 |
| Mangaba | **4–5 yr** | Jul–Jan | 1 | small tree | low | sun | frost-sensitive | campo | F6 |
| Macadâmia | 4–5 yr | Feb–Jul | 1 | tree | moderate | sun | light frost | serra | — |
| Noz-pecã | **small crop in year 4–5**; 10–12 from seed | **Mar–Jun** | 1 | large deciduous tree | moderate–high | sun | needs chill | serra | F21 |
| Jaca | 4–6 yr (seed) | Dec–Apr | 1 | large tree | high | sun | frost-sensitive | mata, rio | — |
| Pequi | **5–8 yr** cultivated (**dwarf 18–24 months**; wild up to 28) | **Oct–Feb, peak Dec–Jan** | 1 | tree | **low, well-drained** | sun | tolerant | campo | F9 |
| Buriti | 7–8 yr | **Oct–Mar** | 1 | palm | **very high (veredas)** | sun | frost-sensitive | rio | F6 |
| Jatobá | 8–12 yr | **Sep–Nov** | 1 | large tree | low | sun | tolerant | campo, mata | F10 |

## 4. Curation: what fits the game first

**Next batch for the ladder (proposal, Minas flavour and new mechanics):**
- *Fast:* rúcula, coentro, abobrinha, beterraba (serra), cheiro-verde (salsa + cebolinha in one item).
- *Middle:* quiabo, jiló, maxixe, pimenta biquinho, vagem, ora-pro-nóbis (dry-proof, campo).
- *Slow / long:* milho-pipoca, arroz de sequeiro (rio), alho and cebola (serra, seca), taro "inhame", mandioquinha
  (serra, top of the ladder).
- *Multi-pick test case:* quiabo or chuchu, if Lucas picks regrowth (crops-balance open question 2).
- *Soil crops:* crotalária and feijão-guandu as the "rest the plot" choice (fixes N, design 6b), no sale value.
- *Feed for animals (design 6h):* capim-elefante, milheto, sorgo, aveia.
- *Processing inputs (design 6e):* trigo → farinha, arroz, algodão → cloth (paperdoll outfits), mamona/gergelim → oil,
  araruta → polvilho (pão de queijo!).

**Trees first:** banana, mamão, maracujá (vine), goiaba, limão, mexerica, abacate (cheap, fast, familiar), then pequi
and baru (campo identity), caqui, pêssego, figo and amora (serra identity), cacau and cupuaçu (mata shade), coco and
buriti (rio).

**Notes:** fumo de corda is real Minas tradition but tobacco in a family game is Lucas's call (could be decor or left
out). Cold-needing crops (pêssego, maçã, mirtilo, amora, alho) are a natural serra exclusive through the weather sim
(design 6a). Name "inhame": in Minas it means taro; use "inhame" for taro and "cará" for Dioscorea.

## 5. Sources

`…` = https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream.

Vegetables: H1 Embrapa, *Catálogo brasileiro de hortaliças*
(https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/887213/1/Catalogohortalicas.pdf); H2 Embrapa,
manjericão bulletin (…/doc/1112807/1/BoletimManjericao3523.pdf); H3 Embrapa, hortelã folder
(…/doc/809780/1/FOL90.pdf); H4 Emater-DF, *A cultura do chuchu*
(https://www.emater.df.gov.br/wp-content/uploads/2018/06/A-cultura-do-chuchu-versao-final.pdf); H5 Embrapa,
pepper cultivars CT-172 (…/doc/1129544/1/CT-172-25-jan-2021.pdf); H6 Embrapa, ora-pro-nóbis
(…/doc/1071168/1/forapronobis.pdf); H7 Embrapa, cúrcuma (…/doc/1118555/1/CLV19044.pdf); H8 Embrapa, milho-pipoca
(https://www.alice.cnptia.embrapa.br/alice/bitstream/doc/476568/1/Milhopipoca.pdf); H9 EPAMIG, *Banco de hortaliças
PANC* (https://www.livrariaepamig.com.br/wp-content/uploads/2023/07/Banco-de-Hortalicas-PANC-da-EPAMIG-1.pdf).

Field crops:
G1 arroz …/doc/994500/1/Ctec218.pdf; G2 soja MG …/doc/898048/1/FolhetoSoja201011MGfinalcapa.pdf; G3 sorgo safrinha
https://www.alice.cnptia.embrapa.br/alice/bitstream/doc/1015647/1/Sorgosafrinha.pdf; G4 trigo BRS 264
…/doc/1133610/1/Cultivar-trigo-BRS-264-Circular-tecnica-49.pdf; G5 cevada
https://www.revistacultivar.com.br/noticias/embrapa-lanca-cultivar-de-cevada-irrigada; G6 caupi
…/doc/1071691/1/SistemaProducaoCaupiCapituloCultivares.pdf; G7 guandu …/doc/1148447/1/GuanduBrsMandarim.pdf;
G8 grão-de-bico https://www.alice.cnptia.embrapa.br/alice/bitstream/doc/1165686/1/40.pdf; G9 ervilha
…/doc/759567/1/digitalizar0070.pdf; G10 gergelim …/doc/579013/1/FolderBRSSeda3edicao.pdf; G11 algodão
…/doc/958098/1/AlgodaoBRS286.pdf; G12 mamona …/doc/1066766/1/BRSEnergia.pdf; G13 milheto
…/doc/1141554/1/COT-94-Cultivares-de-milheto-para-uso-forrageiro-producao-graos-e-palha.pdf; G14 quinoa
https://www.repositorio.unb.br/bitstream/10482/6756/1/ARTIGO_QuinoaBRSPiabiru.pdf; G15 taro (UFV)
https://serieconhecimento.cead.ufv.br/wp-content/uploads/2021/08/taro-cead.pdf; G16 *Manual de produção de hortaliças
tradicionais* …/doc/983087/1/MANUAL-DE-PRODUCAO-DE-HORTALICAS-TRADICIONAIS.pdf; G17 capim BRS Capiaçu
…/doc/1134720/1/COT-263-2021.pdf; G18 adubos verdes …/doc/360273/1/CircularT19.pdf; G19 fumo
…/doc/903222/1/SIDDOCUMENTOS75SISTEMASDEPRODUCAOPARAACULTURADOFUMO.pdf.

Fruit: F1 mamão …/doc/642741/1/ocultivodomamaoNiltonSanchesCircularTecnica341999.pdf;
F2 maracujá …/doc/1061917/1/Maracuja500perguntas500respostasebookpdf.pdf; F3 abacaxi
…/doc/119234/1/AbacaxioprodutorperguntaaEmbraparesponde.pdf; F4 goiaba …/doc/1184566/1/ProducaGoiabaIrrigadaCartilha.pdf;
F5 acerola …/doc/152048/1/Colecao-plantar-acerola..pdf; F6 *Frutas nativas do cerrado*
…/doc/549892/1/frutas-nativas-do-cerrado.pdf; F7 EPAMIG cagaita
https://livrariaepamig.com.br/wp-content/uploads/2023/02/Cagaita.pdf; F8 coco anão
https://www.alice.cnptia.embrapa.br/alice/bitstream/doc/914552/1/Cocoanao.pdf; F9 pequi …/doc/890521/1/Pequi.pdf;
F10 https://www.alice.cnptia.embrapa.br/alice/bitstream/doc/545366/1/Fruteiras-nativas-do-cerrado.pdf; F11 cupuaçu
https://www.alice.cnptia.embrapa.br/alice/bitstream/doc/1176254/1/LV-CupuacueiroAmazonia-126-148.pdf; F12 açaí
https://www.alice.cnptia.embrapa.br/alice/bitstream/doc/1174949/1/CPAC-2025-Fruticultura-tropical-Acai.pdf;
F13 graviola …/doc/114141/1/Aculturadagraviola.pdf; F14 atemoia
https://www.alice.cnptia.embrapa.br/alice/bitstream/doc/1013509/1/ART14056.pdf; F15 EPAMIG figo
https://www.livrariaepamig.com.br/wp-content/uploads/2025/07/CT-428.pdf; F16 pêssego
https://agenciaminas.mg.gov.br/news/pdf/106800.pdf; F17 caqui
https://www.mg.gov.br/agricultura/noticias/pico-da-colheita-do-caqui-no-sul-de-minas; F18 frutas vermelhas
https://www.mg.gov.br/agricultura/noticias/pesquisas-com-frutas-vermelhas-impulsionam-potencial-do-sul-de-minas;
F19 pitaya …/doc/1140650/1/livropitaya-versaofinalweb.pdf; F20 lichia
https://revistacultivar.com.br/artigos/novas-culturas; F21 noz-pecã
https://www.alice.cnptia.embrapa.br/alice/bitstream/doc/1169648/1/Nogueira-peca-Cultivares-cap-11.pdf.

**Caveats:** cycles depend on cultivar, altitude and sowing date. Some regional data come from outside Minas (açaí and
cupuaçu from the Amazon, pitaya from Mato Grosso, fumo from an old non-MG Embrapa system). Several native-fruit ages
come from one Embrapa trial (F6); wild trees are much slower. Pruning sets the season of goiaba, atemoia, uva and
acerola. Where an older scanned PDF was garbled, those numbers were not used. Sources were read through a summarising
fetch tool on 2026-12-06, so spot-check a number before it becomes a hard rule.
