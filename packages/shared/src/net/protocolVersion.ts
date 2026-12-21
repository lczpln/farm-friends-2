/**
 * The version of what client and server say to each other (commands, room state, seat requests). Bump it with any
 * change an old page cannot follow: a phone that kept the old JS open across a deploy would run old rules.
 */
export const PROTOCOL_VERSION = 19

/** The seat requests carry the client's PROTOCOL_VERSION in this header. */
export const PROTOCOL_HEADER = 'x-ff2-protocol'
