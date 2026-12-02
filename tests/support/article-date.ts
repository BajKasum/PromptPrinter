// UTC+14 is the latest civil calendar date worldwide.
export function latestCalendarDate(now = new Date()): string {
  return new Date(now.getTime() + 14 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
}
