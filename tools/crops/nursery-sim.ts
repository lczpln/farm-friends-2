/** Cross-check the fair price against the opportunity cost of a single fruit at each quality. */
import assert from 'node:assert/strict'
import { ORCHARD } from '../../packages/shared/src/items/treeSapling'
import { isSellableItem, itemInfo } from '../../packages/shared/src/items/catalogue'
import { priceAtQuality, QUALITY_NAMES } from '../../packages/shared/src/quality/quality'

console.table(
  ORCHARD.flatMap((t) =>
    QUALITY_NAMES.map((quality, i) => {
      const sale = priceAtQuality(itemInfo(t.fruit)!.sellPrice, i)
      assert(sale < t.fair && isSellableItem(t.fruit) && !isSellableItem(t.sapling))
      return { tree: t.tree, quality, sale, fair: t.fair, saving: t.fair - sale }
    }),
  ),
)
