/** How long fetched data stays fresh, by kind (Issue 052). */
const MIN = 60_000
export const TTL = {
  /** Course scorecards rarely change; edits invalidate the query. */
  course: 24 * 60 * MIN,
  /** Session lists: the user may add one at any moment. */
  sessionList: 30_000,
  /** Shot detail: CV results arrive after the page loads, and the video panel polls for them. */
  shot: 5 * MIN,
  /** Trends and comparisons are expensive queries. */
  trends: 5 * MIN,
  /** The signed-in user's profile. */
  profile: 5 * MIN,
} as const
