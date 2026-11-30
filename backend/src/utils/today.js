const DEFAULT_TIME_ZONE = 'Europe/Stockholm';

function pad(value) {
  return String(value).padStart(2, '0');
}

/**
 * Return the calendar date key (YYYY-MM-DD) for an instant in a timezone.
 */
function formatDateKey(date, timeZone = DEFAULT_TIME_ZONE) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const values = {};
  for (const part of parts) {
    if (part.type !== 'literal') values[part.type] = part.value;
  }

  return `${values.year}-${values.month}-${values.day}`;
}

/**
 * Offset (in ms) between the wall-clock time in `timeZone` and UTC at `date`.
 */
function tzOffsetMs(date, timeZone = DEFAULT_TIME_ZONE) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(date);

  const values = {};
  for (const part of parts) {
    if (part.type !== 'literal') values[part.type] = part.value;
  }

  const asUtc = Date.UTC(
    Number(values.year),
    Number(values.month) - 1,
    Number(values.day),
    Number(values.hour),
    Number(values.minute),
    Number(values.second),
  );

  return asUtc - date.getTime();
}

function addDaysToKey(dateKey, days) {
  const [year, month, day] = dateKey.split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + days));

  return `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}`;
}

/**
 * Convert a local midnight (YYYY-MM-DD in `timeZone`) to a UTC Date.
 * Two passes settle the offset around DST transitions.
 */
function zonedMidnight(dateKey, timeZone = DEFAULT_TIME_ZONE) {
  const [year, month, day] = dateKey.split('-').map(Number);
  const utcGuess = Date.UTC(year, month - 1, day, 0, 0, 0);

  let timestamp = utcGuess - tzOffsetMs(new Date(utcGuess), timeZone);
  timestamp = utcGuess - tzOffsetMs(new Date(timestamp), timeZone);

  return new Date(timestamp);
}

/**
 * The [start, end) window for "today" in the configured timezone.
 *
 * `end` is the midnight of the next calendar day, so 23- and 25-hour DST
 * days are handled correctly.
 */
function getDayRange(now = new Date(), timeZone = process.env.NEWS_TIMEZONE || DEFAULT_TIME_ZONE) {
  const dateKey = formatDateKey(now, timeZone);
  const start = zonedMidnight(dateKey, timeZone);
  const end = zonedMidnight(addDaysToKey(dateKey, 1), timeZone);

  return { start, end, dateKey, timeZone };
}

module.exports = {
  DEFAULT_TIME_ZONE,
  formatDateKey,
  tzOffsetMs,
  zonedMidnight,
  getDayRange,
};
