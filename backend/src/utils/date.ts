const WIB_TIMEZONE = 'Asia/Jakarta';

export interface DateParts {
  year: number;
  month: number; // 1-12
  day: number;   // 1-31
}

/**
 * Formats a Date object into 'YYYY-MM-DD' using local date components.
 */
export const formatDateString = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const formatDateParts = (year: number, month: number, day: number): string =>
  `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

export const getDaysInMonth = (year: number, month: number): number =>
  new Date(year, month, 0).getDate();

export const clampDay = (year: number, month: number, day: number): number =>
  Math.max(1, Math.min(day, getDaysInMonth(year, month)));

/**
 * Returns the current date components in Asia/Jakarta (WIB, UTC+7),
 * independent of the host server's timezone (e.g. UTC on Render).
 */
export const getWIBParts = (date: Date = new Date()): DateParts & { dateStr: string } => {
  const dateStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: WIB_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);

  const [y, m, d] = dateStr.split('-').map(Number);
  return { year: y, month: m, day: d, dateStr };
};

export const getTodayWIBString = (): string => getWIBParts().dateStr;

/**
 * Parses a 'YYYY-MM-DD' string safely without UTC/local timezone shifts.
 */
export const parseDateParts = (dateStr: string): DateParts => {
  const [year, month, day] = dateStr.split('-').map(Number);
  return { year, month, day };
};

/**
 * Subtracts `monthsBack` months from (year, month, day) while clamping the day
 * to the target month's length (prevents e.g. Mar 31 - 1 month -> Mar 3).
 */
export const subtractMonthsClamped = (
  year: number,
  month: number,
  day: number,
  monthsBack: number
): DateParts => {
  const totalMonths = year * 12 + (month - 1) - monthsBack;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = (totalMonths % 12) + 1;
  const targetDay = clampDay(targetYear, targetMonth, day);
  return { year: targetYear, month: targetMonth, day: targetDay };
};

/**
 * Computes the active cycle date range and associated (bulan, tahun) in WIB.
 */
export const getSiklusRange = (
  siklusTgl: number = 26,
  ref: DateParts = getWIBParts()
): { start: string; end: string; bulan: number; tahun: number } => {
  const { year, month, day } = ref;

  if (siklusTgl <= 1) {
    return {
      start: formatDateParts(year, month, 1),
      end: formatDateParts(year, month, getDaysInMonth(year, month)),
      bulan: month,
      tahun: year,
    };
  }

  const effectiveTodayThreshold = clampDay(year, month, siklusTgl);

  let startYear = year;
  let startMonth = month;
  let endYear = year;
  let endMonth = month;

  if (day >= effectiveTodayThreshold) {
    endMonth = month + 1;
    if (endMonth > 12) {
      endMonth = 1;
      endYear += 1;
    }
  } else {
    startMonth = month - 1;
    if (startMonth === 0) {
      startMonth = 12;
      startYear -= 1;
    }
  }

  return {
    start: formatDateParts(startYear, startMonth, clampDay(startYear, startMonth, siklusTgl)),
    end: formatDateParts(endYear, endMonth, clampDay(endYear, endMonth, siklusTgl - 1)),
    bulan: endMonth,
    tahun: endYear,
  };
};

/**
 * Whole-day difference (target - ref) using pure calendar dates (no DST/hour skew).
 */
export const diffCalendarDays = (target: DateParts, ref: DateParts): number => {
  const tUtc = Date.UTC(target.year, target.month - 1, target.day);
  const rUtc = Date.UTC(ref.year, ref.month - 1, ref.day);
  return Math.round((tUtc - rUtc) / (1000 * 60 * 60 * 24));
};
