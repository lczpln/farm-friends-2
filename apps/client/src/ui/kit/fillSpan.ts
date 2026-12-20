/** Both end caps together occupy one fill height. Never squeeze or overlap their pixel outlines. */
export function fillSpan(width: number, height: number, share: number): number {
  return share > 0 ? Math.min(width, Math.max(height, Math.round(width * share))) : 0
}
