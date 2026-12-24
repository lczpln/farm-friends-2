/** The four kinds of farm, read from the fishing, soil, material and climate tables. */
import {
  BIOMES,
  BIOME_CLIMATE,
  BIOME_PACE,
  BIOME_TEXT,
  FORAGE,
  HOME_SPOT_BY_BIOME,
  MATERIALS,
  SOIL_DRYING,
  spotOf,
  type Biome,
} from '@ff2/shared'

const byDrying = [...BIOMES].sort((a, b) => SOIL_DRYING[a] - SOIL_DRYING[b])

export const farmRows = () =>
  BIOMES.map((biome: Biome) => {
    const home = HOME_SPOT_BY_BIOME[biome]
    const { meanC } = BIOME_CLIMATE[biome]
    return {
      biome,
      name: BIOME_TEXT[biome].name,
      spot: home ? spotOf(home) : null,
      /** 0 keeps its water longest. */
      dryingRank: byDrying.indexOf(biome),
      forage: MATERIALS.find((material) => material.id === FORAGE[biome])!,
      coldest: Math.min(...meanC),
      hottest: Math.max(...meanC),
      pace: BIOME_PACE[biome],
    }
  })
