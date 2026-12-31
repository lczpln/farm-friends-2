import type Phaser from 'phaser'
import type { MapScene } from './MapScene'

/**
 * What a map hands to the pieces it is made of (`farm/sections`): the scene itself, seen only by what such a piece may
 * use. A piece with a state of its own is a class that takes this, never one more part of the scene's file.
 */
export interface MapParts
  extends
    Phaser.Scene,
    Pick<
      MapScene,
      | 'audio'
      | 'bag'
      | 'bubbles'
      | 'connection'
      | 'effects'
      | 'feel'
      | 'fishing'
      | 'freeBand'
      | 'gifts'
      | 'ground'
      | 'groundLayer'
      | 'hasArrived'
      | 'held'
      | 'horses'
      | 'hud'
      | 'interactions'
      | 'isConnectionDown'
      | 'lighting'
      | 'map'
      | 'meals'
      | 'npcNames'
      | 'occlusion'
      | 'overlay'
      | 'pan'
      | 'pieceImages'
      | 'player'
      | 'queue'
      | 'remote'
      | 'room'
      | 'shadows'
      | 'showBubbles'
      | 'sky'
      | 'speech'
      | 'startsOnUi'
      | 'store'
      | 'toast'
      | 'voice'
      | 'walker'
      | 'walkUp'
    > {}
