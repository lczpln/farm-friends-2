/**
 * One second of digital silence, served like the rest of the sounds. It sits outside `assets/audio/`, which
 * `pnpm audio:export` deletes and writes again.
 */
export const SILENT_CLIP_URL = 'assets/silencio.m4a'
/** iPhone, iPad and iPod user agents. */
export const IOS_USER_AGENT = /iP(hone|ad|od)/
/** iPadOS says it is a Mac in its user agent; only its touch screen tells it apart. */
export const DESKTOP_IPAD_USER_AGENT = /Macintosh/
/**
 * `navigator.audioSession.type` while the game's sound is on, the browser's own choice while it is off, and the one for
 * the microphone (voice chat, #661), as `playback` does not let it record.
 */
export const AUDIO_SESSION_TYPE = { on: 'playback', off: 'auto', capturing: 'play-and-record' } as const
