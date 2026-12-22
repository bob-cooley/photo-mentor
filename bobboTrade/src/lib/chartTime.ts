// Time labels for the price chart. Intraday bars arrive as Unix seconds,
// which the chart library would otherwise label in UTC (or, with time
// display off, as a bare day of the month). Market hours are shown in
// New York time.

const EASTERN_TIME = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  hour: "numeric",
  minute: "2-digit",
});

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "1:35 PM" */
export function formatEasternTime(unixSeconds: number): string {
  // Some browsers put a narrow no-break space before AM/PM.
  return EASTERN_TIME.format(new Date(unixSeconds * 1000)).replace(/\s/g, " ");
}

/**
 * "22 Dec '26", the library's own hover label. Needed because a custom
 * time formatter can't be removed once set, only replaced.
 */
export function formatChartDate(time: number | string | { year: number; month: number; day: number }): string {
  let year: number, month: number, day: number;
  if (typeof time === "object") {
    ({ year, month, day } = time);
  } else {
    const date = new Date(typeof time === "number" ? time * 1000 : `${time}T00:00:00Z`);
    year = date.getUTCFullYear();
    month = date.getUTCMonth() + 1;
    day = date.getUTCDate();
  }
  return `${String(day).padStart(2, "0")} ${MONTHS[month - 1]} '${String(year % 100).padStart(2, "0")}`;
}
