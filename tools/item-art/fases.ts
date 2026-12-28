/**
 * Crop growth stages drawn by hand at density 2 (one canvas px = one art px), with the icon kit's light, so the
 * plants in the field match their inventory icons. Stage keys, labels and counts are the game's (one frame per stage).
 * Usage: pnpm exec tsx tools/item-art/build.ts fases
 */
import { FINE_LEAVES, FLAT_CROP, RIPE_COLOUR } from './crop-accept'
import type { CropPiece, DrawnPiece } from './crop-piece'
import { stage, treeSeedMound, treeSprout } from './fases-kit'
import { cafe, cana, girassol, mandioca, milho, milhoPipoca, tomate } from './fases-altas'
import { CROPS as HEADS } from './fases-cabecas'
import { CROPS as YAMS } from './fases-caras'
import { CROPS as HERBS } from './fases-ervas'
import { CROPS as EARS } from './fases-espigas'
import { CROPS as FRUIT } from './fases-frutos'
import { CROPS as GRAINS } from './fases-graos'
import { CROPS as ROOTS } from './fases-raizes'
import { abobora, batataDoce, melancia } from './fases-ramas'
import { CROPS as RHIZOMES } from './fases-rizomas'
import { CROPS as ROSETTES } from './fases-rosetas'
import { CROPS as SEEDS } from './fases-sementes'
import { CROPS as CLIMBERS } from './fases-trepadeiras'
import { CROPS as MILLETS } from './fases-milhetos'
import { CROPS as CUCUMBERS } from './fases-pepinos'
import { CROPS as SALADS } from './fases-saladas'
import { CROPS as ROUND_ROOTS } from './fases-redondas'
import { CROPS as STEMS } from './fases-hastes'
import { CROPS as UPRIGHT_FRUIT } from './fases-pimentas'
import { CROPS as PULSES } from './fases-vagens'
import { CROPS as GREENS } from './fases-verdes'
import { alface, algodao, amendoim, batata, cebola, cenoura, couve, feijao, morango, rabanete } from './fases-folhas'

export const CROPS: readonly CropPiece[] = [
  [
    'rabanete',
    'Rabanete',
    'Crop: radish by stage (seed mound, two seed leaves, rosette, rosette with the pink root out of the soil). One plant per plot tile.',
    rabanete(),
  ],
  [
    'alface',
    'Alface',
    'Crop: lettuce by stage (seed mound, three-leaf sprout, loose rosette, full ruffled head). One plant per plot tile.',
    alface(),
  ],
  [
    'feijao',
    'Feijão',
    'Crop: bean by stage (seed mound, two heart leaves, trifoliate bush, bush in lilac flower, drying bush with pods). One plant per plot tile.',
    feijao(),
  ],
  [
    'couve',
    'Couve',
    'Crop: kale by stage (seed mound, blue-green sprout, young fan, stem with a crown of big leaves to pick). One plant per plot tile; picked many times.',
    couve(),
  ],
  [
    'cenoura',
    'Cenoura',
    'Crop: carrot by stage (seed mound, two fronds, feathery tuft, full tuft with the orange shoulder out of the soil). One plant per plot tile.',
    cenoura(),
  ],
  [
    'amendoim',
    'Amendoim',
    'Crop: peanut by stage (seed mound, sprout, low clover bush, bush with small yellow flowers, yellowing bush over the raised, cracked soil that hides the pods). One plant per plot tile.',
    amendoim(),
  ],
  [
    'batata',
    'Batata',
    'Crop: potato by stage (seed mound, sprout, leafy bush, bush in white flower, yellow tops fallen over the raised, cracked soil that hides the potatoes). One plant per plot tile.',
    batata(),
  ],
  [
    'morango',
    'Morango',
    'Crop: strawberry by stage (seed mound, sprout, rosette of three-part leaves, rosette in white flower, red berries hanging over the edge). One plant per plot tile; picked many times.',
    morango(),
  ],
  [
    'melancia',
    'Melancia',
    'Crop: watermelon by stage (seed mound, sprout, runner vine with cut leaves, vine in yellow flower, striped melon on the soil). One plant per plot tile.',
    melancia(),
  ],
  [
    'abobora',
    'Abóbora',
    'Crop: pumpkin by stage (seed mound, sprout, runner vine with big leaves, vine with yellow flowers, ribbed orange pumpkin on the soil). One plant per plot tile.',
    abobora(),
  ],
  [
    'batata-doce',
    'Batata-doce',
    'Crop: sweet potato by stage (seed mound, sprout, young vine, sprawling vine with heart leaves on purple stems, yellowing vine over the raised, cracked soil that hides the roots). One plant per plot tile.',
    batataDoce(),
  ],
  [
    'girassol',
    'Girassol',
    'Crop: sunflower by stage (seed mound, sprout, leafy stalk, tall stalk with a closed bud, big open head nodding a little). One plant per plot tile.',
    girassol(),
  ],
  [
    'milho',
    'Milho',
    'Crop: corn by stage (seed mound, sprout, young blades, tall stalk with its tassel, ripe with yellow ears in opened husks). One plant per plot tile; the plot tile carries dry or wet.',
    milho(),
  ],
  [
    'tomate',
    'Tomate',
    'Crop: tomato by stage (seed mound, sprout, young bush, tied to a stake in yellow flower, green fruit, ripe red fruit). One plant per plot tile.',
    tomate(),
  ],
  [
    'mandioca',
    'Mandioca',
    'Crop: cassava by stage (stem cutting in its mound, sprout, young shrub, tall shrub with hand-shaped leaves on red stalks, ripe with its lower leaves dry over the soil its roots raise). One plant per plot tile.',
    mandioca(),
  ],
  [
    'cana',
    'Cana',
    'Crop: sugarcane by stage (cutting laid in its mound, two shoots, young clump, tall clump of jointed canes, ripe canes with purple bands). One plant per plot tile.',
    cana(),
  ],
  [
    'cafe',
    'Café',
    'Crop: coffee by stage (seed mound, seedling, young shrub, shrub in white flower, shrub with red cherries along the branches). One plant per plot tile.',
    cafe(),
  ],
  [
    'milho-pipoca',
    'Milho-pipoca',
    'Crop: popcorn corn by stage (seed mound, sprout, young blades, shorter stalk than milho with its tassel, the whole plant dried to straw with short deep orange-red ears in peeled husks). One plant per plot tile.',
    milhoPipoca(),
    [...FLAT_CROP, RIPE_COLOUR],
  ],
  [
    'cebola',
    'Cebola',
    'Crop: onion by stage (seed mound, thin blue-green tubes, a tuft of hollow leaves, the bulb shoulder at the soil, tops bent over and yellowing on a round copper bulb half out of the soil). One plant per plot tile.',
    cebola(),
    [...FLAT_CROP, FINE_LEAVES],
  ],
  [
    'algodao',
    'Algodão',
    'Crop: cotton by stage (seed mound, sprout, shrub of broad lobed leaves, shrub in cream and pink flowers, reddening shrub with open white bolls). One plant per plot tile.',
    algodao(),
    FLAT_CROP,
  ],
  ...GREENS,
  ...GRAINS,
  ...FRUIT,
  ...PULSES,
  ...ROOTS,
  ...EARS,
  ...SEEDS,
  ...RHIZOMES,
  ...YAMS,
  ...HERBS,
  ...ROSETTES,
  ...HEADS,
  ...CLIMBERS,
  ...ROUND_ROOTS,
  ...STEMS,
  ...UPRIGHT_FRUIT,
  ...SALADS,
  ...MILLETS,
  ...CUCUMBERS,
]

/**
 * The planted tree's first stages (#151): the hole (8 days left) and the sprout (5 days left). The sapling (2 days
 * left) and the grown tree are presets of the `arvore` piece; a stump coming back is `toco` preset Muda.
 */
export const DRAWN: readonly DrawnPiece[] = [
  [
    'arvore-cova',
    'Cova de árvore',
    'A tree seed just planted on grass: a mound of dug soil with the seed\'s round top showing. Then arvore-broto, arvore "Muda", the grown arvore.',
    stage('cova', 'Cova', treeSeedMound()),
  ],
  [
    'arvore-broto',
    'Broto de árvore',
    'A planted tree sprouting: the dug mound with two small seed leaves out of it, much smaller than the sapling (arvore "Muda") it becomes.',
    stage('broto', 'Broto', treeSprout()),
  ],
]
