export type Period = 'day' | 'week' | 'month' | 'year'
export type DateRange = { start: string; end: string }

function parseDate(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day, 12)
}

export function todayString(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function rangeFor(date: string, period: Period): DateRange {
  const start = parseDate(date)
  const end = parseDate(date)
  if (period === 'week') {
    start.setDate(start.getDate() - (start.getDay() + 6) % 7)
    end.setTime(start.getTime())
    end.setDate(start.getDate() + 6)
  }
  if (period === 'month') {
    start.setDate(1)
    end.setMonth(start.getMonth() + 1, 0)
  }
  if (period === 'year') {
    start.setMonth(0, 1)
    end.setMonth(11, 31)
  }
  return { start: todayString(start), end: todayString(end) }
}
