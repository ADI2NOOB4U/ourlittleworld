/**
 * Pure date calculation helpers for Our Little World.
 * Safe across years, month boundaries, and leap years.
 * Never returns invalid/NaN values when a date is missing or malformed.
 */

export function parseLocalDate(value) {
  if (!value || typeof value !== "string") return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year
    || date.getMonth() !== month - 1
    || date.getDate() !== day
  ) {
    return null;
  }
  date.setHours(0, 0, 0, 0);
  return date;
}

export function isValidDateString(value) {
  return Boolean(parseLocalDate(value));
}

export function formatDisplayDate(value, options = { year: "numeric", month: "long", day: "numeric" }) {
  const date = parseLocalDate(value);
  if (!date) return "";
  try {
    return date.toLocaleDateString(undefined, options);
  } catch {
    return value;
  }
}

export function calculateRelationshipDuration(startDateStr, nowInput = new Date()) {
  const start = parseLocalDate(startDateStr);
  if (!start) return null;

  const now = new Date(nowInput.getFullYear(), nowInput.getMonth(), nowInput.getDate());
  const hours = nowInput.getHours();
  const minutes = nowInput.getMinutes();
  const seconds = nowInput.getSeconds();

  if (start > now) {
    const msDiff = start.getTime() - nowInput.getTime();
    const totalSeconds = Math.max(0, Math.floor(msDiff / 1000));
    const totalDays = Math.floor(totalSeconds / 86400);
    const remHours = Math.floor((totalSeconds % 86400) / 3600);
    const remMinutes = Math.floor((totalSeconds % 3600) / 60);
    const remSeconds = totalSeconds % 60;
    return {
      isFuture: true,
      years: 0,
      months: 0,
      days: totalDays,
      hours: remHours,
      minutes: remMinutes,
      seconds: remSeconds,
      totalDays,
    };
  }

  let years = now.getFullYear() - start.getFullYear();
  let months = now.getMonth() - start.getMonth();
  let days = now.getDate() - start.getDate();

  if (days < 0) {
    months -= 1;
    const prevMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);
    days += prevMonthEnd.getDate();
  }

  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const utcStart = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  const utcNow = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const totalDays = Math.max(0, Math.round((utcNow - utcStart) / 86400000));

  return { isFuture: false, years, months, days, hours, minutes, seconds, totalDays };
}

export function formatLiveClock(nowInput = new Date()) {
  const day = nowInput.getDate();
  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  const dateText = `${day} ${monthNames[nowInput.getMonth()]} ${nowInput.getFullYear()}`;
  let h = nowInput.getHours();
  const period = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  const pad = (n) => String(n).padStart(2, "0");
  const timeText = `${pad(h)}:${pad(nowInput.getMinutes())}:${pad(nowInput.getSeconds())} ${period}`;
  return { dateText, timeText };
}

export function getEventCountdown(dateStr, nowInput = new Date()) {
  const target = parseLocalDate(dateStr);
  if (!target) return null;

  const now = new Date(nowInput.getFullYear(), nowInput.getMonth(), nowInput.getDate());
  const utcNow = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());

  // Check annual next occurrence for recurring feel if date is in the past.
  const isPastOriginal = target < now;
  let nextDate = new Date(target.getTime());

  if (isPastOriginal) {
    const isLeapDay = target.getMonth() === 1 && target.getDate() === 29;
    const candidateYear = now.getFullYear();
    const makeDate = (year) => {
      if (isLeapDay) {
        const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
        return new Date(year, 1, leap ? 29 : 28);
      }
      return new Date(year, target.getMonth(), target.getDate());
    };
    nextDate = makeDate(candidateYear);
    if (nextDate < now) {
      nextDate = makeDate(candidateYear + 1);
    }
  }

  const utcNext = Date.UTC(nextDate.getFullYear(), nextDate.getMonth(), nextDate.getDate());
  const daysUntil = Math.max(0, Math.round((utcNext - utcNow) / 86400000));

  const utcOrig = Date.UTC(target.getFullYear(), target.getMonth(), target.getDate());
  const daysSince = target <= now ? Math.round((utcNow - utcOrig) / 86400000) : 0;

  return {
    daysUntil,
    daysSince,
    isToday: daysUntil === 0,
    isPastOriginal,
  };
}

export function sortEntriesByDate(entries) {
  return [...(entries || [])].sort((a, b) => {
    const da = parseLocalDate(a?.date);
    const db = parseLocalDate(b?.date);
    if (da && db) return da.getTime() - db.getTime();
    if (da) return -1;
    if (db) return 1;
    return 0;
  });
}
