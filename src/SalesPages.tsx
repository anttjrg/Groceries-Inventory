import { useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, BarChart3, CalendarDays, Check, Coins, Pencil, Plus, Search, Trash2, Wallet, X } from 'lucide-react'
import type { PointsRecord } from './types.ts'
import { rangeFor, todayString, type DateRange, type Period } from './salesDateUtils.ts'
import './anita.css'

export type SaleRecord = { id: string; productName: string; type: 'sale'; quantity: number; unitCost: number; unitPrice: number; date: string; note: string }
export type GcashTransaction = { id: string; date: string; service: string; amount: number; fee: number; customerName: string; phoneNumber: string; reference: string }

const services = ['Cash in', 'Cash out', 'Load', 'Bills payment', 'Payment']
export const TABLE_PAGE_SIZE = 10


function parseDate(value: string) { const [year, month, day] = value.split('-').map(Number); return new Date(year, month - 1, day, 12) }
function dateText(value: string, options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }) { return parseDate(value).toLocaleDateString(undefined, options) }
function amountText(value: number) { return new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value) }

function moveDate(date: string, period: Period, step: number) {
  const value = parseDate(date)
  if (period === 'day') value.setDate(value.getDate() + step)
  if (period === 'week') value.setDate(value.getDate() + step * 7)
  if (period === 'month') value.setMonth(value.getMonth() + step, 1)
  if (period === 'year') value.setFullYear(value.getFullYear() + step, 0, 1)
  return todayString(value)
}
function formatRange(range: DateRange, period: Period) {
  if (period === 'day') return dateText(range.start)
  if (period === 'month') return dateText(range.start, { month: 'long', year: 'numeric' })
  if (period === 'year') return dateText(range.start, { year: 'numeric' })
  return `${dateText(range.start, { month: 'short', day: 'numeric' })} - ${dateText(range.end)}`
}
function newId() { return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}` }
function dateBuckets(range: DateRange, period: Period) {
  if (period === 'year') {
    return Array.from({ length: 12 }, (_, month) => {
      const date = parseDate(range.start)
      date.setMonth(month, 1)
      return todayString(date).slice(0, 7)
    })
  }
  const buckets: string[] = []
  const date = parseDate(range.start)
  const end = parseDate(range.end)
  while (date <= end) {
    buckets.push(todayString(date))
    date.setDate(date.getDate() + 1)
  }
  return buckets
}
function bucketLabel(value: string, period: Period) {
  if (period === 'year') return dateText(`${value}-01`, { month: 'short' })
  if (period === 'day') return dateText(value, { month: 'short', day: 'numeric' })
  if (period === 'week') return dateText(value, { weekday: 'short' })
  return dateText(value, { day: 'numeric' })
}

export function TablePagination({ itemCount, page, onPageChange, label }: {
  itemCount: number
  page: number
  onPageChange: (page: number) => void
  label: string
}) {
  const pageCount = Math.ceil(itemCount / TABLE_PAGE_SIZE)
  if (pageCount < 2) return null
  const firstItem = (page - 1) * TABLE_PAGE_SIZE + 1
  const lastItem = Math.min(page * TABLE_PAGE_SIZE, itemCount)
  return <nav className="inventory-pagination" aria-label={`${label} pages`}>
    <span>Showing {firstItem}-{lastItem} of {itemCount} · Page {page} of {pageCount}</span>
    <div>
      <button type="button" className="button button-secondary" onClick={() => onPageChange(page - 1)} disabled={page === 1}>Previous</button>
      <button type="button" className="button button-secondary" onClick={() => onPageChange(page + 1)} disabled={page === pageCount}>Next</button>
    </div>
  </nav>
}

export function PeriodPicker({ period, setPeriod, date, setDate }: { period: Period; setPeriod: (value: Period) => void; date: string; setDate: (value: string) => void }) {
  const range = rangeFor(date, period)
  const dateInputRef = useRef<HTMLInputElement>(null)
  function openCalendar() {
    const input = dateInputRef.current
    if (!input) return
    if (typeof input.showPicker === 'function') input.showPicker()
    else input.click()
  }
  return <div className="period-toolbar"><div className="period-switch" role="group" aria-label="Report period">{(['day', 'week', 'month', 'year'] as Period[]).map((item) => <button key={item} className={period === item ? 'period-option selected' : 'period-option'} onClick={() => setPeriod(item)}>{item[0].toUpperCase() + item.slice(1)}</button>)}</div><div className="period-navigation"><button className="icon-button" title="Previous period" onClick={() => setDate(moveDate(date, period, -1))}><ArrowLeft size={16} /></button><div className="period-date-control"><button type="button" className="period-date-picker" aria-label={`Choose report date, ${formatRange(range, period)}`} onClick={openCalendar}><CalendarDays size={14} /><span>{formatRange(range, period)}</span></button><input ref={dateInputRef} className="period-date-input" type="date" aria-label="Choose report date" value={date} onChange={(event) => setDate(event.target.value)} /></div><button className="icon-button" title="Next period" disabled={date >= todayString()} onClick={() => setDate(moveDate(date, period, 1))}><ArrowRight size={16} /></button><button className="period-today" onClick={() => setDate(todayString())}>Today</button></div></div>
}

export function SalesPage({ sales, points = [], onEdit, onDelete }: { sales: SaleRecord[]; points?: PointsRecord[]; onEdit: (id: string) => void; onDelete: (id: string) => void }) {
  const [period, setPeriod] = useState<Period>('day'), [date, setDate] = useState(todayString())
  const [page, setPage] = useState(1)
  const range = rangeFor(date, period)
  const rows = sales.filter((sale) => sale.date >= range.start && sale.date <= range.end).sort((a, b) => b.date.localeCompare(a.date))
  const pointRows = points.filter((record) => record.date >= range.start && record.date <= range.end)
  const pointIncome = pointRows.reduce((sum, record) => sum + record.points, 0)
  const ledgerRows = [
    ...rows.map((record) => ({ kind: 'sale' as const, date: record.date, record })),
    ...pointRows.map((record) => ({ kind: 'points' as const, date: record.date, record })),
  ].sort((left, right) => right.date.localeCompare(left.date))
  const pageCount = Math.max(1, Math.ceil(ledgerRows.length / TABLE_PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const pageRows = ledgerRows.slice((currentPage - 1) * TABLE_PAGE_SIZE, currentPage * TABLE_PAGE_SIZE)
  const total = rows.reduce((sum, sale) => sum + sale.quantity * sale.unitPrice, 0) + pointIncome
  const costTotal = rows.reduce((sum, sale) => sum + sale.quantity * sale.unitCost, 0)
  const profitTotal = total - costTotal
  const units = rows.reduce((sum, sale) => sum + sale.quantity, 0)
  const daily = new Map<string, { sales: number; costs: number; count: number; points: number }>()
  rows.forEach((sale) => {
    const key = period === 'year' ? sale.date.slice(0, 7) : sale.date
    const value = daily.get(key) ?? { sales: 0, costs: 0, count: 0, points: 0 }
    value.sales += sale.quantity * sale.unitPrice; value.costs += sale.quantity * sale.unitCost; value.count += 1
    daily.set(key, value)
  })
  pointRows.forEach((record) => {
    const key = period === 'year' ? record.date.slice(0, 7) : record.date
    const value = daily.get(key) ?? { sales: 0, costs: 0, count: 0, points: 0 }
    value.points += record.points
    daily.set(key, value)
  })
  return <>
    <section className="page-heading inventory-heading"><div><div className="eyebrow"><span className="eyebrow-line" />GROCERY SALES</div><h1>Sales, by the day.</h1><p>Review sales for a day, week, month or year.</p></div></section>
    <PeriodPicker period={period} setPeriod={(value) => { setPeriod(value); setPage(1) }} date={date} setDate={(value) => { setDate(value); setPage(1) }} />
    <section className="sales-summary-grid"><article className="sales-summary-card"><span>Total selling price</span><strong>{amountText(total)}</strong><small>Sales recorded this {period}</small></article><article className="sales-summary-card"><span>Total cost</span><strong>{amountText(costTotal)}</strong><small>Cost of goods sold</small></article><article className="sales-summary-card profit-card"><span>Gross profit</span><strong>{amountText(profitTotal)}</strong><small>Selling price less cost</small></article><article className="sales-summary-card"><span>Units sold</span><strong>{units}</strong><small>Across {rows.length} sale {rows.length === 1 ? 'record' : 'records'}</small></article></section>
    {period !== 'day' && <section className="panel daily-breakdown"><div className="panel-heading"><div><h2>{period === 'year' ? 'Sales by month' : 'Sales by day'}</h2><p>{period === 'year' ? 'Monthly cost, sales and profit for this year.' : `Cost, sales and profit by day this ${period}.`}</p></div></div>{daily.size ? <div className="table-scroll"><table className="inventory-table daily-summary-table sales-daily-table"><thead><tr><th>{period === 'year' ? 'MONTH' : 'DATE'}</th><th>SALE RECORDS</th><th>TOTAL COST</th><th>TOTAL SELLING PRICE</th><th>GROSS PROFIT</th></tr></thead><tbody>{[...daily].sort(([a], [b]) => b.localeCompare(a)).map(([day, sum]) => <tr key={day}><td>{period === 'year' ? dateText(`${day}-01`, { month: 'long', year: 'numeric' }) : dateText(day, { weekday: 'short', month: 'short', day: 'numeric' })}</td><td>{sum.count}</td><td>{amountText(sum.costs)}</td><td>{amountText(sum.sales + sum.points)}</td><td><strong>{amountText(sum.sales + sum.points - sum.costs)}</strong></td></tr>)}</tbody><tfoot><tr><td colSpan={2}>Total this {period}</td><td>{amountText(costTotal)}</td><td>{amountText(total)}</td><td>{amountText(profitTotal)}</td></tr></tfoot></table></div> : <div className="empty-table"><CalendarDays size={23} /><strong>No sales in this period</strong><span>Inventory sales will be totaled here.</span></div>}</section>}
    <section className="panel sales-record-panel">
      <div className="panel-heading"><div><h2>Income records</h2><p>Item sales and accumulated points, shown by date and source.</p></div><span className="record-count">{ledgerRows.length} records</span></div>
      {ledgerRows.length ? <>
        <div className="table-scroll"><table className="inventory-table sales-table">
          <thead><tr><th>DATE</th><th>SOURCE</th><th>ENTRY</th><th>QUANTITY</th><th>UNIT COST</th><th>INCOME</th><th>GROSS PROFIT</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
          <tbody>{pageRows.map((entry) => entry.kind === 'sale' ? (
            <tr key={`sale-${entry.record.id}`}><td>{dateText(entry.record.date)}</td><td><strong className="item-name">{entry.record.productName}</strong><span className="subline">{entry.record.note}</span></td><td>Item sale</td><td>{entry.record.quantity}</td><td>{amountText(entry.record.unitCost)}</td><td>{amountText(entry.record.quantity * entry.record.unitPrice)}</td><td className="profit-value">{amountText(entry.record.quantity * (entry.record.unitPrice - entry.record.unitCost))}</td><td><div className="row-actions"><button title="Edit sale" onClick={() => onEdit(entry.record.id)}><Pencil size={14} /></button><button title="Delete sale" onClick={() => onDelete(entry.record.id)}><Trash2 size={14} /></button></div></td></tr>
          ) : (
            <tr key={`points-${entry.record.id}`}><td>{dateText(entry.record.date)}</td><td><strong className="item-name">{entry.record.storeName}</strong><span className="subline">Points accumulated from this store</span></td><td>Points income</td><td>{entry.record.points} pts</td><td>-</td><td>{amountText(entry.record.points)}</td><td className="profit-value">{amountText(entry.record.points)}</td><td><span className="subline">Manage in Points</span></td></tr>
          ))}</tbody>
          <tfoot><tr><td colSpan={3}>Period totals</td><td>{units} units</td><td>{amountText(costTotal)}</td><td>{amountText(total)}</td><td>{amountText(profitTotal)}</td><td /></tr></tfoot>
        </table></div>
        <TablePagination itemCount={ledgerRows.length} page={currentPage} onPageChange={setPage} label="Sales and points" />
      </> : <div className="empty-table"><CalendarDays size={23} /><strong>No sales or points for this date</strong><span>Record an item sale or add accumulated points to track income.</span></div>}
    </section>
  </>
}

export function KeyMetricsPage({ sales, gcash = [], pointsRecords = [] }: { sales: SaleRecord[]; gcash?: GcashTransaction[]; pointsRecords?: PointsRecord[] }) {
  const [period, setPeriod] = useState<Period>('day'), [date, setDate] = useState(todayString())
  const [metric, setMetric] = useState<'sales' | 'profit'>('sales')
  const [breakdownPage, setBreakdownPage] = useState(1)
  const range = rangeFor(date, period)
  const rows = sales.filter((sale) => sale.date >= range.start && sale.date <= range.end)
  const pointRows = pointsRecords.filter((record) => record.date >= range.start && record.date <= range.end)
  const pointIncome = pointRows.reduce((sum, record) => sum + record.points, 0)
  const totalSales = rows.reduce((sum, sale) => sum + sale.quantity * sale.unitPrice, 0) + pointIncome
  const totalCost = rows.reduce((sum, sale) => sum + sale.quantity * sale.unitCost, 0)
  const totalProfit = totalSales - totalCost
  const dailyTotals = new Map<string, { sales: number; pointsIncome: number; cost: number }>()
  rows.forEach((sale) => {
    const key = period === 'year' ? sale.date.slice(0, 7) : sale.date
    const totals = dailyTotals.get(key) ?? { sales: 0, pointsIncome: 0, cost: 0 }
    totals.sales += sale.quantity * sale.unitPrice
    totals.cost += sale.quantity * sale.unitCost
    dailyTotals.set(key, totals)
  })
  pointRows.forEach((record) => {
    const key = period === 'year' ? record.date.slice(0, 7) : record.date
    const totals = dailyTotals.get(key) ?? { sales: 0, pointsIncome: 0, cost: 0 }
    totals.pointsIncome += record.points
    dailyTotals.set(key, totals)
  })
  const breakdownRows = dateBuckets(range, period).map((key) => ({ key, ...(dailyTotals.get(key) ?? { sales: 0, pointsIncome: 0, cost: 0 }) }))
    .filter((row) => row.sales > 0 || row.pointsIncome > 0)
    .reverse()
  const breakdownPageCount = Math.max(1, Math.ceil(breakdownRows.length / TABLE_PAGE_SIZE))
  const currentBreakdownPage = Math.min(breakdownPage, breakdownPageCount)
  const pageBreakdownRows = breakdownRows.slice((currentBreakdownPage - 1) * TABLE_PAGE_SIZE, currentBreakdownPage * TABLE_PAGE_SIZE)
  type RankedPeriod = { period: 'day' | 'month'; key: string; itemSales: number; pointsIncome: number; cost: number; saleCount: number; pointRecordCount: number }
  const rankedTotals = new Map<string, RankedPeriod>()
  function updateRankedPeriod(period: RankedPeriod['period'], key: string, values: Partial<Omit<RankedPeriod, 'period' | 'key'>>) {
    const id = `${period}:${key}`
    const totals = rankedTotals.get(id) ?? { period, key, itemSales: 0, pointsIncome: 0, cost: 0, saleCount: 0, pointRecordCount: 0 }
    totals.itemSales += values.itemSales ?? 0
    totals.pointsIncome += values.pointsIncome ?? 0
    totals.cost += values.cost ?? 0
    totals.saleCount += values.saleCount ?? 0
    totals.pointRecordCount += values.pointRecordCount ?? 0
    rankedTotals.set(id, totals)
  }
  sales.forEach((sale) => {
    const itemSales = sale.quantity * sale.unitPrice
    const cost = sale.quantity * sale.unitCost
    updateRankedPeriod('day', sale.date, { itemSales, cost, saleCount: 1 })
    updateRankedPeriod('month', sale.date.slice(0, 7), { itemSales, cost, saleCount: 1 })
  })
  pointsRecords.forEach((record) => {
    updateRankedPeriod('day', record.date, { pointsIncome: record.points, pointRecordCount: 1 })
    updateRankedPeriod('month', record.date.slice(0, 7), { pointsIncome: record.points, pointRecordCount: 1 })
  })
  const rankedPeriods = [...rankedTotals.values()].sort((left, right) =>
    (right.itemSales + right.pointsIncome) - (left.itemSales + left.pointsIncome) || right.key.localeCompare(left.key),
  )
  const topDay = rankedPeriods.find((item) => item.period === 'day')
  const topMonth = rankedPeriods.find((item) => item.period === 'month')
  const topPeriodRows = [
    { label: 'Top selling day', totals: topDay },
    { label: 'Top selling month', totals: topMonth },
  ].filter((item): item is { label: string; totals: RankedPeriod } => Boolean(item.totals))
  const bucketTotals = new Map<string, number>()
  rows.forEach((sale) => {
    const key = period === 'year' ? sale.date.slice(0, 7) : sale.date
    const value = metric === 'sales'
      ? sale.quantity * sale.unitPrice
      : sale.quantity * (sale.unitPrice - sale.unitCost)
    bucketTotals.set(key, (bucketTotals.get(key) ?? 0) + value)
  })
  pointRows.forEach((record) => {
    const key = period === 'year' ? record.date.slice(0, 7) : record.date
    bucketTotals.set(key, (bucketTotals.get(key) ?? 0) + record.points)
  })
  const points = dateBuckets(range, period).map((key) => ({ key, value: bucketTotals.get(key) ?? 0 }))
  const chartValue = metric === 'sales' ? totalSales : totalProfit
  const maxValue = Math.max(1, ...points.map((point) => point.value))
  const chart = { width: 760, height: 300, left: 62, right: 18, top: 18, bottom: 48 }
  const plotWidth = chart.width - chart.left - chart.right
  const plotHeight = chart.height - chart.top - chart.bottom
  const slotWidth = plotWidth / points.length
  const barWidth = Math.min(32, slotWidth * 0.58)
  const gridValues = Array.from({ length: 4 }, (_, index) => maxValue * (3 - index) / 3)

  const gcashRows = gcash.filter((row) => row.date >= range.start && row.date <= range.end)
  const gcashVolume = gcashRows.reduce((sum, row) => sum + row.amount, 0)
  const gcashFees = gcashRows.reduce((sum, row) => sum + row.fee, 0)
  const gcashCollected = gcashVolume + gcashFees

  return <>
    <section className="page-heading inventory-heading"><div><div className="eyebrow"><span className="eyebrow-line" />STORE PERFORMANCE</div><h1>Key metrics.</h1><p>Track selling price, gross profit and GCash totals over time.</p></div></section>
    <PeriodPicker period={period} setPeriod={(value) => { setPeriod(value); setBreakdownPage(1) }} date={date} setDate={(value) => { setDate(value); setBreakdownPage(1) }} />
    <section className="panel key-metrics-panel">
      <div className="key-metrics-heading">
        <div>
          <h2>{metric === 'sales' ? 'Total selling price' : 'Total gross profit'}</h2>
          <strong className="key-metrics-total">{amountText(chartValue)}</strong>
          <p>{formatRange(range, period)}</p>
        </div>
        <div className="key-metrics-tabs" role="tablist" aria-label="Metric chart">
          <button type="button" role="tab" aria-selected={metric === 'sales'} className={metric === 'sales' ? 'selected' : ''} onClick={() => setMetric('sales')}>Total selling price</button>
          <button type="button" role="tab" aria-selected={metric === 'profit'} className={metric === 'profit' ? 'selected' : ''} onClick={() => setMetric('profit')}>Total gross profit</button>
        </div>
      </div>
      {rows.length || pointRows.length ? <div className="key-metrics-chart">
        <svg viewBox={`0 0 ${chart.width} ${chart.height}`} role="img" aria-label={`${metric === 'sales' ? 'Total selling price' : 'Total gross profit'} graph for ${formatRange(range, period)}`}>
          {gridValues.map((value, index) => {
            const y = chart.top + index * plotHeight / 3
            return <g key={index}>
              <line x1={chart.left} y1={y} x2={chart.width - chart.right} y2={y} className="key-metrics-grid-line" />
              <text x={chart.left - 10} y={y + 4} textAnchor="end" className="key-metrics-axis-label">{amountText(value)}</text>
            </g>
          })}
          <line x1={chart.left} y1={chart.top + plotHeight} x2={chart.width - chart.right} y2={chart.top + plotHeight} className="key-metrics-axis-line" />
          {points.map((point, index) => {
            const height = point.value / maxValue * plotHeight
            const x = chart.left + slotWidth * index + (slotWidth - barWidth) / 2
            const y = chart.top + plotHeight - height
            return <g key={point.key}>
              <rect x={x} y={y} width={barWidth} height={Math.max(height, point.value > 0 ? 2 : 0)} rx="3" className={metric === 'sales' ? 'key-metrics-bar sales' : 'key-metrics-bar profit'}>
                <title>{`${bucketLabel(point.key, period)}: ${amountText(point.value)}`}</title>
              </rect>
              {(points.length <= 12 || index % 3 === 0 || index === points.length - 1) && <text x={chart.left + slotWidth * index + slotWidth / 2} y={chart.height - 17} textAnchor="middle" className="key-metrics-axis-label">{bucketLabel(point.key, period)}</text>}
            </g>
          })}
        </svg>
      </div> : <div className="empty-table key-metrics-empty"><BarChart3 size={24} /><strong>No sales in this period</strong><span>Record an item sale to see key metrics here.</span></div>}
    </section>

    <section className="panel daily-breakdown">
      <div className="panel-heading"><div><h2>{period === 'year' ? 'Metrics by month' : 'Daily metrics'}</h2><p>Item sales, points income, cost and gross profit on each date.</p></div></div>
      {breakdownRows.length ? <>
        <div className="table-scroll"><table className="inventory-table daily-summary-table">
          <thead><tr><th>{period === 'year' ? 'MONTH' : 'DATE'}</th><th>ITEM SALES</th><th>POINTS INCOME</th><th>TOTAL INCOME</th><th>TOTAL COST</th><th>GROSS PROFIT</th></tr></thead>
          <tbody>{pageBreakdownRows.map((row) => <tr key={row.key}><td>{period === 'year' ? dateText(`${row.key}-01`, { month: 'long', year: 'numeric' }) : dateText(row.key)}</td><td>{amountText(row.sales)}</td><td>{amountText(row.pointsIncome)}</td><td><strong>{amountText(row.sales + row.pointsIncome)}</strong></td><td>{amountText(row.cost)}</td><td className="profit-value">{amountText(row.sales + row.pointsIncome - row.cost)}</td></tr>)}</tbody>
          <tfoot><tr><td>Period totals</td><td>{amountText(rows.reduce((sum, sale) => sum + sale.quantity * sale.unitPrice, 0))}</td><td>{amountText(pointIncome)}</td><td>{amountText(totalSales)}</td><td>{amountText(totalCost)}</td><td>{amountText(totalProfit)}</td></tr></tfoot>
        </table></div>
        <TablePagination itemCount={breakdownRows.length} page={currentBreakdownPage} onPageChange={setBreakdownPage} label="Key metrics" />
      </> : <div className="empty-table"><BarChart3 size={24} /><strong>No sales or points in this period</strong><span>Sales and accumulated points will appear here by date.</span></div>}
    </section>

    <section className="panel daily-breakdown">
      <div className="panel-heading"><div><h2>Top selling periods</h2><p>Highest total income across all recorded sales and points.</p></div></div>
      {topPeriodRows.length ? <div className="table-scroll"><table className="inventory-table daily-summary-table">
        <thead><tr><th>PERIOD</th><th>DATE / MONTH</th><th>ITEM SALES</th><th>POINTS INCOME</th><th>TOTAL INCOME</th><th>TOTAL COST</th><th>GROSS PROFIT</th><th>SALE RECORDS</th><th>POINTS RECORDS</th></tr></thead>
        <tbody>{topPeriodRows.map(({ label, totals }) => <tr key={label}><td><strong>{label}</strong></td><td>{totals.period === 'month' ? dateText(`${totals.key}-01`, { month: 'long', year: 'numeric' }) : dateText(totals.key)}</td><td>{amountText(totals.itemSales)}</td><td>{amountText(totals.pointsIncome)}</td><td><strong>{amountText(totals.itemSales + totals.pointsIncome)}</strong></td><td>{amountText(totals.cost)}</td><td className="profit-value">{amountText(totals.itemSales + totals.pointsIncome - totals.cost)}</td><td>{totals.saleCount}</td><td>{totals.pointRecordCount}</td></tr>)}</tbody>
      </table></div> : <div className="empty-table"><BarChart3 size={24} /><strong>No sales or points recorded</strong><span>Top periods will appear after income is recorded.</span></div>}
    </section>

    <section className="panel key-metrics-panel">
      <div className="key-metrics-heading">
        <div>
          <h2>GCash totals</h2>
          <strong className="key-metrics-total">{amountText(gcashCollected)}</strong>
          <p>{formatRange(range, period)}</p>
        </div>
      </div>
      <section className="sales-summary-grid">
        <article className="sales-summary-card"><span>Processed</span><strong>{amountText(gcashVolume)}</strong><small>Money processed this {period}</small></article>
        <article className="sales-summary-card fee-card"><span>Fees</span><strong>{amountText(gcashFees)}</strong><small>GCash service fees</small></article>
        <article className="sales-summary-card collected-card"><span>Amount + fees</span><strong>{amountText(gcashCollected)}</strong><small>{gcashRows.length} GCash {gcashRows.length === 1 ? 'record' : 'records'}</small></article>
      </section>
      {gcashRows.length ? <div className="table-scroll"><table className="inventory-table sales-table"><thead><tr><th>DATE</th><th>SERVICE</th><th>AMOUNT</th><th>FEE</th><th>TOTAL</th></tr></thead><tbody>{gcashRows.sort((a, b) => b.date.localeCompare(a.date)).map((row) => <tr key={row.id}><td>{dateText(row.date)}</td><td>{row.service}</td><td>{amountText(row.amount)}</td><td>{amountText(row.fee)}</td><td><strong>{amountText(row.amount + row.fee)}</strong></td></tr>)}</tbody></table></div> : <div className="empty-table key-metrics-empty"><Wallet size={24} /><strong>No GCash in this period</strong><span>Add a GCash transaction to see it here.</span></div>}
    </section>
  </>
}

export function GcashPage({ records, onSave, onDelete }: {
  records: GcashTransaction[]
  onSave: (record: GcashTransaction) => Promise<void>
  onDelete: (id: string) => Promise<void>
}) {
  const [period, setPeriod] = useState<Period>('day'), [date, setDate] = useState(todayString()), [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<GcashTransaction | null>(null), [adding, setAdding] = useState(false)
  const [saveError, setSaveError] = useState('')
  const range = rangeFor(date, period), selected = records.filter((row) => row.date >= range.start && row.date <= range.end)
  const rows = selected.filter((row) => `${row.customerName} ${row.phoneNumber} ${row.reference} ${row.service}`.toLowerCase().includes(query.toLowerCase())).sort((a, b) => b.date.localeCompare(a.date))
  const pageCount = Math.max(1, Math.ceil(rows.length / TABLE_PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const pageRows = rows.slice((currentPage - 1) * TABLE_PAGE_SIZE, currentPage * TABLE_PAGE_SIZE)
  const volume = selected.reduce((sum, row) => sum + row.amount, 0), fees = selected.reduce((sum, row) => sum + row.fee, 0)
  const daily = new Map<string, { volume: number; fees: number; count: number }>()
  selected.forEach((row) => { const key = period === 'year' ? row.date.slice(0, 7) : row.date; const item = daily.get(key) ?? { volume: 0, fees: 0, count: 0 }; item.volume += row.amount; item.fees += row.fee; item.count += 1; daily.set(key, item) })

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget)
    const entry: GcashTransaction = { id: editing?.id ?? newId(), date: String(form.get('date')), service: String(form.get('service')), amount: Number(form.get('amount')), fee: Number(form.get('fee') || 0), customerName: String(form.get('customerName')).trim(), phoneNumber: String(form.get('phoneNumber')).trim(), reference: String(form.get('reference')).trim() }
    setSaveError('')
    try {
      await onSave(entry)
      setEditing(null); setAdding(false)
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : String(error))
    }
  }
  async function remove(entry: GcashTransaction) {
    if (!window.confirm(`Delete ${entry.service.toLowerCase()} record${entry.reference ? ` ${entry.reference}` : ''}?`)) return
    try {
      await onDelete(entry.id)
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : String(error))
    }
  }

  return <>
    <section className="page-heading inventory-heading"><div><div className="eyebrow"><span className="eyebrow-line" />GCASH SERVICES</div><h1>GCash, accounted for.</h1><p>Track cash-in, cash-out, load and bill payments with their fees.</p></div><button className="button button-primary" onClick={() => setAdding(true)}><Plus size={16} />Add GCash transaction</button></section>
    <PeriodPicker period={period} setPeriod={(value) => { setPeriod(value); setPage(1) }} date={date} setDate={(value) => { setDate(value); setPage(1) }} />
    <section className="sales-summary-grid"><article className="sales-summary-card"><span>Transaction amount</span><strong>{amountText(volume)}</strong><small>Money processed this {period}</small></article><article className="sales-summary-card fee-card"><span>Fees collected</span><strong>{amountText(fees)}</strong><small>Your fees this {period}</small></article><article className="sales-summary-card collected-card"><span>Amount + fees</span><strong>{amountText(volume + fees)}</strong><small>{selected.length} GCash transactions</small></article></section>
    <section className="panel gcash-summary-panel">
      <div className="panel-heading"><div><h2>Period totals</h2><p>GCash amounts and fees for this {period}.</p></div></div>
      <div className="table-scroll"><table className="inventory-table gcash-summary-table">
        <thead><tr><th>SUMMARY</th><th>AMOUNT</th><th>DETAILS</th></tr></thead>
        <tbody>
          <tr><td>Transaction amount</td><td>{amountText(volume)}</td><td>Money processed this {period}</td></tr>
          <tr><td>Fees collected</td><td>{amountText(fees)}</td><td>Service fees for this {period}</td></tr>
        </tbody>
        <tfoot><tr><td>Amount + fees</td><td>{amountText(volume + fees)}</td><td>{selected.length} GCash {selected.length === 1 ? 'transaction' : 'transactions'}</td></tr></tfoot>
      </table></div>
    </section>
    {period !== 'day' && <section className="panel daily-breakdown"><div className="panel-heading"><div><h2>{period === 'year' ? 'GCash by month' : 'Daily GCash totals'}</h2><p>{period === 'year' ? 'Monthly amounts and fees this year.' : `Transaction amounts and fees by day this ${period}.`}</p></div></div>{daily.size ? <div className="table-scroll"><table className="inventory-table daily-summary-table gcash-daily-table"><thead><tr><th>{period === 'year' ? 'MONTH' : 'DATE'}</th><th>TRANSACTIONS</th><th>AMOUNT</th><th>FEES</th><th>COLLECTED</th></tr></thead><tbody>{[...daily].sort(([a], [b]) => b.localeCompare(a)).map(([day, sum]) => <tr key={day}><td>{period === 'year' ? dateText(`${day}-01`, { month: 'long', year: 'numeric' }) : dateText(day, { weekday: 'short', month: 'short', day: 'numeric' })}</td><td>{sum.count}</td><td>{amountText(sum.volume)}</td><td>{amountText(sum.fees)}</td><td><strong>{amountText(sum.volume + sum.fees)}</strong></td></tr>)}</tbody><tfoot><tr><td colSpan={2}>Total this {period}</td><td>{amountText(volume)}</td><td>{amountText(fees)}</td><td>{amountText(volume + fees)}</td></tr></tfoot></table></div> : <div className="empty-table"><CalendarDays size={23} /><strong>No GCash transactions this {period}</strong><span>Add a GCash transaction to start a record.</span></div>}</section>}
    <section className="panel sales-record-panel gcash-record-panel"><div className="panel-heading gcash-table-heading"><div><h2>Transaction records</h2><p>{rows.length} of {selected.length} records in this period.</p></div><label className="search-box gcash-search"><Search size={15} /><input aria-label="Search GCash transactions" placeholder="Name, number or reference" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }} /></label></div>{rows.length ? <><div className="table-scroll"><table className="inventory-table gcash-table"><thead><tr><th>DATE</th><th>SERVICE</th><th>CUSTOMER</th><th>NUMBER</th><th>REFERENCE</th><th>AMOUNT</th><th>FEE</th><th><span className="visually-hidden">Actions</span></th></tr></thead><tbody>{pageRows.map((row) => <tr key={row.id}><td>{dateText(row.date, { month: 'short', day: 'numeric' })}</td><td><span className="service-tag">{row.service}</span></td><td>{row.customerName || '-'}</td><td>{row.phoneNumber || '-'}</td><td>{row.reference || '-'}</td><td>{amountText(row.amount)}</td><td>{amountText(row.fee)}</td><td><div className="row-actions"><button title="Edit transaction" onClick={() => setEditing(row)}><Pencil size={14} /></button><button title="Delete transaction" onClick={() => remove(row)}><Trash2 size={14} /></button></div></td></tr>)}</tbody><tfoot><tr><td colSpan={5}>Period totals</td><td>{amountText(volume)}</td><td>{amountText(fees)}</td><td /></tr></tfoot></table></div><TablePagination itemCount={rows.length} page={currentPage} onPageChange={setPage} label="GCash" /></> : <div className="empty-table"><Wallet size={24} /><strong>{query ? 'No matching transactions' : 'No GCash records this day'}</strong><span>{query ? 'Search another name, number or reference.' : 'Add a GCash transaction to begin tracking.'}</span>{!query && <button className="button button-secondary" onClick={() => setAdding(true)}><Plus size={15} />Add transaction</button>}</div>}</section>
    {saveError && <p className="auth-error" role="alert">{saveError}</p>}
    {(adding || editing) && <GcashDialog record={editing} error={saveError} onClose={() => { setAdding(false); setEditing(null); setSaveError('') }} onSubmit={save} />}
  </>
}

function GcashDialog({ record, error, onClose, onSubmit }: { record: GcashTransaction | null; error: string; onClose: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void | Promise<void> }) {
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="gcash-dialog-title"><div className="modal-heading"><div><div className="eyebrow"><span className="eyebrow-line" />GCASH RECORD</div><h2 id="gcash-dialog-title">{record ? 'Edit transaction' : 'Add transaction'}</h2><p>Enter the amount and service fee.</p></div><button className="icon-button" type="button" title="Close" onClick={onClose}><X size={18} /></button></div>{error && <p className="auth-error" role="alert">{error}</p>}<form onSubmit={onSubmit}><div className="form-grid"><label className="field">Service<select name="service" defaultValue={record?.service ?? services[0]}>{services.map((service) => <option key={service}>{service}</option>)}</select></label><label className="field">Transaction amount<input name="amount" type="number" min="0.01" step="0.01" defaultValue={record?.amount} placeholder="0.00" required autoFocus /></label><label className="field">Fee collected<input name="fee" type="number" min="0" step="0.01" defaultValue={record?.fee ?? 0} required /></label><label className="field">Customer name <span className="optional-label">optional</span><input name="customerName" defaultValue={record?.customerName} placeholder="Name" /></label><label className="field">Phone number <span className="optional-label">optional</span><input name="phoneNumber" type="tel" defaultValue={record?.phoneNumber} placeholder="09XX XXX XXXX" /></label><label className="field full-field">Date<input name="date" type="date" max={todayString()} defaultValue={record?.date ?? todayString()} required /></label><label className="field full-field">Reference number <span className="optional-label">optional</span><input name="reference" defaultValue={record?.reference} placeholder="Transaction reference" /></label></div><div className="modal-actions"><button type="button" className="button button-secondary" onClick={onClose}>Cancel</button><button className="button button-primary" type="submit">{record ? <Check size={15} /> : <Plus size={15} />}{record ? 'Save changes' : 'Save transaction'}</button></div></form></section></div>
}

export function PointsPage({ records, onSave, onDelete }: {
  records: PointsRecord[]
  onSave: (record: PointsRecord) => Promise<void>
  onDelete: (id: string) => Promise<void>
}) {
  const [period, setPeriod] = useState<Period>('day'), [date, setDate] = useState(todayString())
  const [page, setPage] = useState(1), [query, setQuery] = useState('')
  const [editing, setEditing] = useState<PointsRecord | null>(null), [adding, setAdding] = useState(false)
  const [saveError, setSaveError] = useState('')
  const range = rangeFor(date, period)
  const selected = records.filter((record) => record.date >= range.start && record.date <= range.end)
  const rows = selected.filter((record) => record.storeName.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((left, right) => right.date.localeCompare(left.date) || left.storeName.localeCompare(right.storeName))
  const pageCount = Math.max(1, Math.ceil(rows.length / TABLE_PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const pageRows = rows.slice((currentPage - 1) * TABLE_PAGE_SIZE, currentPage * TABLE_PAGE_SIZE)
  const totalPoints = selected.reduce((sum, record) => sum + record.points, 0)
  const storeCount = new Set(selected.map((record) => record.storeName.toLowerCase())).size

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const points = Number(form.get('points'))
    const storeName = String(form.get('storeName')).trim()
    if (!storeName || !Number.isInteger(points) || points < 1) {
      setSaveError('Enter a store name and a whole number of points greater than zero.')
      return
    }
    const record: PointsRecord = {
      id: editing?.id ?? newId(),
      storeName,
      points,
      date: String(form.get('date')),
    }
    setSaveError('')
    try {
      await onSave(record)
      setEditing(null)
      setAdding(false)
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : String(error))
    }
  }

  async function remove(record: PointsRecord) {
    if (!window.confirm(`Delete ${record.points} points from ${record.storeName}?`)) return
    try {
      await onDelete(record.id)
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : String(error))
    }
  }

  return <>
    <section className="page-heading inventory-heading">
      <div><div className="eyebrow"><span className="eyebrow-line" />STORE POINTS</div><h1>Points, accounted for.</h1><p>Record points by store and the day they were accumulated. Each point adds ₱1 to income.</p></div>
      <button className="button button-primary" onClick={() => { setSaveError(''); setAdding(true) }}><Plus size={16} />Add points</button>
    </section>
    <PeriodPicker period={period} setPeriod={(value) => { setPeriod(value); setPage(1) }} date={date} setDate={(value) => { setDate(value); setPage(1) }} />
    <section className="sales-summary-grid">
      <article className="sales-summary-card collected-card"><span>Points income</span><strong>{amountText(totalPoints)}</strong><small>Added to grocery income this {period}</small></article>
      <article className="sales-summary-card"><span>Points accumulated</span><strong>{totalPoints}</strong><small>1 point = ₱1</small></article>
      <article className="sales-summary-card fee-card"><span>Stores represented</span><strong>{storeCount}</strong><small>{selected.length} {selected.length === 1 ? 'record' : 'records'} this {period}</small></article>
    </section>
    <section className="panel sales-record-panel">
      <div className="panel-heading gcash-table-heading">
        <div><h2>Accumulated points</h2><p>{rows.length} of {selected.length} records in this period.</p></div>
        <label className="search-box gcash-search"><Search size={15} /><input aria-label="Search stores" placeholder="Search store name" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }} /></label>
      </div>
      {rows.length ? <>
        <div className="table-scroll"><table className="inventory-table sales-table">
          <thead><tr><th>DATE ACCUMULATED</th><th>STORE</th><th>POINTS</th><th>INCOME</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
          <tbody>{pageRows.map((record) => <tr key={record.id}>
            <td>{dateText(record.date)}</td><td><strong className="item-name">{record.storeName}</strong></td><td>{record.points}</td><td><strong>{amountText(record.points)}</strong></td>
            <td><div className="row-actions"><button title={`Edit points from ${record.storeName}`} aria-label={`Edit points from ${record.storeName}`} onClick={() => { setSaveError(''); setEditing(record) }}><Pencil size={14} /></button><button title={`Delete points from ${record.storeName}`} aria-label={`Delete points from ${record.storeName}`} onClick={() => { void remove(record) }}><Trash2 size={14} /></button></div></td>
          </tr>)}</tbody>
          <tfoot><tr><td colSpan={2}>Period total</td><td>{totalPoints}</td><td>{amountText(totalPoints)}</td><td /></tr></tfoot>
        </table></div>
        <TablePagination itemCount={rows.length} page={currentPage} onPageChange={setPage} label="Points" />
      </> : <div className="empty-table"><Coins size={24} /><strong>{query ? 'No matching stores' : 'No points for this period'}</strong><span>{query ? 'Try another store name.' : 'Add a points record to include it in grocery income.'}</span>{!query && <button className="button button-secondary" onClick={() => { setSaveError(''); setAdding(true) }}><Plus size={15} />Add points</button>}</div>}
    </section>
    {saveError && <p className="auth-error" role="alert">{saveError}</p>}
    {(adding || editing) && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) { setAdding(false); setEditing(null); setSaveError('') } }}>
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="points-dialog-title">
        <div className="modal-heading"><div><div className="eyebrow"><span className="eyebrow-line" />STORE POINTS</div><h2 id="points-dialog-title">{editing ? 'Edit points' : 'Add points'}</h2><p>Points are counted as income on the accumulation date.</p></div><button className="icon-button" type="button" title="Close" onClick={() => { setAdding(false); setEditing(null); setSaveError('') }}><X size={18} /></button></div>
        {saveError && <p className="auth-error" role="alert">{saveError}</p>}
        <form onSubmit={(event) => { void save(event) }}><div className="form-grid">
          <label className="field full-field">Store name<input name="storeName" defaultValue={editing?.storeName} maxLength={120} placeholder="e.g. Anita Store" required autoFocus /></label>
          <label className="field">Points accumulated<input name="points" type="number" min="1" step="1" defaultValue={editing?.points} placeholder="0" required /></label>
          <label className="field">Date accumulated<input name="date" type="date" max={todayString()} defaultValue={editing?.date ?? todayString()} required /></label>
        </div><div className="modal-actions"><button type="button" className="button button-secondary" onClick={() => { setAdding(false); setEditing(null); setSaveError('') }}>Cancel</button><button className="button button-primary" type="submit">{editing ? <Check size={15} /> : <Plus size={15} />}{editing ? 'Save changes' : 'Save points'}</button></div></form>
      </section>
    </div>}
  </>
}