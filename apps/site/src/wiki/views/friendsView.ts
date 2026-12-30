/** "Amigos": requests, visits, good luck powder, voice and the reputation bar. */
import { JOB_HELP_MINUTES, LUCK, PLAYER_GROUP_MAX, REACTIONS, VOICE_DISTANCE } from '@ff2/shared'
import { SECTION } from '../constants'
import { percent } from '../format'
import { FRIENDS, GUIDE_SECTION, START } from '../guideTexts'
import { ANCHOR, itemId } from '../itemLinks'
import { theftFacts } from '../model/theft'
import { villageFacts } from '../model/village'
import { SECTION_TEXT } from '../texts'
import { bullets, heading3, paper, seeAlso, wikiSection } from './section'

export function friendsSection(): HTMLElement {
  const text = GUIDE_SECTION.amigos
  const { giftsPerDay, reputation } = villageFacts
  const { points } = reputation
  return wikiSection(
    SECTION.friends,
    text.title,
    text.icon,
    paper(
      heading3(FRIENDS.addTitle, 'coracao'),
      bullets([
        FRIENDS.add,
        FRIENDS.most(PLAYER_GROUP_MAX),
        FRIENDS.neighbour,
        FRIENDS.names,
        FRIENDS.gifts(giftsPerDay),
      ]),
      heading3(FRIENDS.visitTitle, 'porta'),
      bullets([
        FRIENDS.visit,
        seeAlso(FRIENDS.knock, itemId(ANCHOR.notifications), START.alertsTitle),
        FRIENDS.fish,
        FRIENDS.help(JOB_HELP_MINUTES),
        seeAlso(FRIENDS.theftLead, SECTION.theft, SECTION_TEXT.roubo.title),
      ]),
      heading3(FRIENDS.luckTitle, 'trevo-sorte', ANCHOR.luck),
      bullets(
        [
          FRIENDS.luck.how,
          FRIENDS.luck.gives(LUCK.minStars),
          FRIENDS.luck.limits(LUCK.perFriendFarmDay, LUCK.perFarmDay),
          FRIENDS.luck.once,
          FRIENDS.luck.name(points.luck),
          seeAlso(FRIENDS.luck.note, itemId(ANCHOR.notifications), START.alertsTitle),
        ],
        'ajudar ajuda sorte trevo pó planta amigo horta estrela',
      ),
      heading3(FRIENDS.voiceTitle, 'conversar'),
      bullets(
        [
          FRIENDS.voice.on,
          FRIENDS.voice.distance(VOICE_DISTANCE.fullTiles, VOICE_DISTANCE.silentTiles),
          FRIENDS.voice.mute,
          FRIENDS.voice.off,
        ],
        'chat falar silenciar',
      ),
      heading3(FRIENDS.reactionsTitle, 'reagir'),
      bullets(
        [
          FRIENDS.reactions.how,
          FRIENDS.reactions.which(REACTIONS.map(({ name }) => name)),
          FRIENDS.reactions.free,
          FRIENDS.reactions.bubble,
        ],
        'reagir reacao sticker figurinha emoji emote',
      ),
    ),
    paper(
      heading3(FRIENDS.reputationTitle, 'estrela', ANCHOR.reputation),
      bullets([
        FRIENDS.reputation(reputation.max),
        FRIENDS.titles(reputation.title.side, reputation.title.top),
        FRIENDS.good(points.gift, points.luck, points.forestPlanted, points.buildHelp, points.villageOrder),
        FRIENDS.bad(-points.theft, -points.forestFelled, -points.forestStumpPulled),
        FRIENDS.goodPerks(percent(reputation.shopDiscount), percent(reputation.orderBonus)),
        FRIENDS.badPerks(theftFacts.takeSeconds, reputation.theftSeconds, percent(reputation.stallRatio)),
        FRIENDS.drift(reputation.drift.slowest, reputation.drift.fastest),
      ]),
    ),
  )
}
