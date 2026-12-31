import type Phaser from 'phaser'
import type { SceneChoresParts } from '../../chores/SceneChores'
import type { PlaceStyle } from '../../constants/trail'
import type { MapSplash } from '../../ui/MapLoading'
import type { HudSky } from '../../ui/FarmHud'
import type { DrawnSky } from '../../world/SkyWatch'
import type { TravelSceneData } from '../../world/travel'

/** What lies under a finger, top first. */
export type Over = readonly Phaser.GameObjects.GameObject[]

/** Data a map's scene starts with. */
export type MapSceneData = Partial<Pick<TravelSceneData, 'byCart'>> & { arrived?: boolean; splash?: MapSplash }

/** What tells a map its sky, drawn over it and shown on the clock. */
export type MapSky = DrawnSky & HudSky

/**
 * Something of a map's own on the screen: a tap on it is not one on the ground. A sheet also closes on a tap beside it;
 * one with no `close` (somebody talking) takes every tap until it is done.
 */
export interface MapUi {
  owns(object: Phaser.GameObjects.GameObject): boolean
  readonly isOpen?: boolean
  close?(): void
}

/** What a map's own things add to its queue of chores. */
export type MapChores = Pick<SceneChoresParts, 'clearing' | 'ground' | 'flames' | 'overhead' | 'getUp'> & {
  things?: SceneChoresParts['things']
}

/** What the player did that calls off what was still on its way to show. */
export type Interruption = 'tap' | 'pan' | 'key' | 'walk'

/** The name on the wooden sign that drops as one arrives. */
export interface PlaceName {
  style: PlaceStyle
  name: string
}
