/**
 * How many things may wait for the farmer, each under its number (Lucas 2026-12-25, "Fila de um toque"): the one he is
 * at work on wears none and does not count. Plots painted one after another count as one. The queue lives on the client
 * only: the server judges each blow and each plot by itself.
 */
export const MAX_WAITING_CHORES = 9
