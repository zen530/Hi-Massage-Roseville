/**
import { STORE } from '../config/store'
 * Financial report PDF exports — store-branded print layout (see config/store.js).
 */
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import { format, parseISO } from 'date-fns'

const TEAL = [74, 155, 155]
const NAVY = [45, 62, 80]
const SAND = [245, 240, 232]

const fmt = (n) =>
  `$${(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const fmtSigned = (n) => {
  const v = n || 0
  const sign = v >= 0 ? '+' : '-'
  return `${sign}${fmt(Math.abs(v))}`
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function periodLabel({ year, month, typeFilter }) {
  let label = month ? `${MONTHS[month - 1]} ${year}` : String(year)
  if (typeFilter === 'income') label += ' — Income'
  else if (typeFilter === 'expense') label += ' — Expenses'
  return label
}

function addHeader(doc, title, subtitle) {
  doc.setFillColor(...TEAL)
  doc.rect(0, 0, 210, 32, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(20)
  doc.text(STORE.name, 14, 14)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(11)
  doc.text(`${STORE.city} — Financial Report`, 14, 22)
  doc.setFontSize(16)
  doc.setFont('helvetica', 'bold')
  doc.text(title, 14, 42)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(...NAVY)
  if (subtitle) doc.text(subtitle, 14, 49)
  doc.setDrawColor(...TEAL)
  doc.setLineWidth(0.5)
  doc.line(14, 52, 196, 52)
  return 58
}

function addFooter(doc) {
  const pageCount = doc.internal.getNumberOfPages()
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i)
    doc.setFontSize(8)
    doc.setTextColor(120, 120, 120)
    doc.text(
      `Generated ${format(new Date(), 'MMM d, yyyy h:mm a')}  ·  Page ${i} of ${pageCount}`,
      14,
      290,
    )
  }
}

function savePdf(doc, filename) {
  addFooter(doc)
  doc.save(filename)
}

export function summaryFromEntries(entries) {
  let total_income = 0
  let total_expenses = 0
  let total_loans = 0
  let total_asset_purchases = 0
  let total_equity = 0
  entries.forEach((e) => {
    const amt = parseFloat(e.amount) || 0
    if (e.entry_type === 'income') total_income += amt
    else if (e.entry_type === 'expense') total_expenses += amt
    else if (e.entry_type === 'loan') total_loans += amt
    else if (e.entry_type === 'asset_purchase') total_asset_purchases += amt
    else if (e.entry_type === 'equity') total_equity += amt
  })
  return {
    total_income,
    total_expenses,
    total_loans,
    total_asset_purchases,
    total_equity_draws: total_equity,
    net_cash_flow: total_income + total_loans - total_expenses - total_asset_purchases - total_equity,
  }
}

export function downloadJournalPdf({ entries, summary, filters, tr = (s) => s }) {
  const doc = new jsPDF()
  const subtitle = periodLabel(filters)
  let y = addHeader(doc, tr('Daily Journal'), subtitle)

  const summaryRows = [
    [tr('Income'), fmtSigned(summary.total_income)],
    [tr('Expenses'), fmtSigned(-summary.total_expenses)],
    [tr('Loans'), fmtSigned(summary.total_loans)],
    [tr('Net Cash Flow'), fmtSigned(summary.net_cash_flow)],
  ]

  autoTable(doc, {
    startY: y,
    head: [[tr('Summary'), tr('Amount')]],
    body: summaryRows,
    theme: 'plain',
    headStyles: { fillColor: NAVY, textColor: 255, fontStyle: 'bold' },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
    margin: { left: 14, right: 14 },
  })

  y = doc.lastAutoTable.finalY + 8

  const body = entries.map((e) => [
    format(parseISO(e.date), 'MMM d, yyyy'),
    e.description + (e.category_label ? `\n${e.category_label}` : ''),
    e.type_label || e.entry_type,
    e.payment_method || '—',
    fmtSigned(e.signed_amount),
  ])

  autoTable(doc, {
    startY: y,
    head: [[tr('Date'), tr('Description'), tr('Type'), tr('Payment'), tr('Amount')]],
    body: body.length ? body : [['—', tr('No journal entries yet'), '', '', '']],
    theme: 'striped',
    headStyles: { fillColor: TEAL, textColor: 255, fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 28 },
      4: { halign: 'right', fontStyle: 'bold' },
    },
    styles: { fontSize: 9, cellPadding: 3 },
    margin: { left: 14, right: 14 },
  })

  savePdf(doc, `zen-journal-${filters.year}${filters.month ? `-${String(filters.month).padStart(2, '0')}` : ''}.pdf`)
}

export function downloadReportsPdf({ data, filters, tr = (s) => s }) {
  const doc = new jsPDF()
  const { year, month, therapistId } = filters
  let subtitle = periodLabel({ year, month })
  if (therapistId && data.therapists) {
    const t = data.therapists.find((x) => String(x.id) === String(therapistId))
    if (t) subtitle += `  ·  ${t.name}`
  }
  let y = addHeader(doc, tr('Financial Reports'), subtitle)

  const summaryRows = [
    [tr('Total Revenue') + ' — ' + tr('All Time'), fmt(data.all_time?.total_revenue), `${data.all_time?.total_completed || 0} ${tr('sessions')}`],
    [`${year} ${tr('Total Revenue')}`, fmt(data.year_stats?.total_revenue), `${data.year_stats?.total_completed || 0} ${tr('sessions')}`],
    [month ? data.month_detail?.month_name : tr('This Month'), fmt(month ? data.month_detail?.total_revenue : data.months?.[new Date().getMonth()]?.revenue), ''],
  ]

  autoTable(doc, {
    startY: y,
    head: [[tr('Period'), tr('Amount'), tr('sessions')]],
    body: summaryRows,
    theme: 'striped',
    headStyles: { fillColor: NAVY, textColor: 255 },
    margin: { left: 14, right: 14 },
  })

  y = doc.lastAutoTable.finalY + 10

  if (data.months?.length) {
    doc.setFontSize(12)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...NAVY)
    doc.text(`${tr('Monthly Revenue')} — ${year}`, 14, y)
    y += 6

    autoTable(doc, {
      startY: y,
      head: [[tr('Month'), tr('Amount'), tr('sessions')]],
      body: data.months.map((m) => [m.short_name || m.name, fmt(m.revenue), String(m.count)]),
      theme: 'striped',
      headStyles: { fillColor: TEAL, textColor: 255 },
      columnStyles: { 1: { halign: 'right' } },
      margin: { left: 14, right: 14 },
    })
    y = doc.lastAutoTable.finalY + 10
  }

  if (data.payments?.length) {
    doc.setFontSize(12)
    doc.setFont('helvetica', 'bold')
    doc.text(tr('Payment History'), 14, y)
    y += 4

    autoTable(doc, {
      startY: y,
      head: [[tr('Date'), tr('Time'), tr('Customer'), tr('Service'), tr('Therapist'), tr('Amount')]],
      body: data.payments.map((p) => [p.date, p.time, p.customer_name || 'Guest', p.service, p.therapist || '—', fmt(p.amount)]),
      theme: 'striped',
      headStyles: { fillColor: TEAL, textColor: 255, fontSize: 8 },
      styles: { fontSize: 8 },
      columnStyles: { 5: { halign: 'right', fontStyle: 'bold' } },
      margin: { left: 14, right: 14 },
    })
  }

  savePdf(doc, `zen-reports-${year}.pdf`)
}

export function downloadBalanceSheetPdf({ assets, liabilities, balance, tr = (s) => s }) {
  const doc = new jsPDF()
  let y = addHeader(doc, tr('Assets & Liabilities'), format(new Date(), 'MMMM d, yyyy'))

  if (balance) {
    autoTable(doc, {
      startY: y,
      head: [[tr('Overview'), tr('Amount')]],
      body: [
        [tr('Total Assets'), fmt(balance.total_assets)],
        [tr('Total Liabilities'), fmt(balance.total_liabilities)],
        [tr('Net Cash Flow (All Time)'), fmtSigned(balance.retained_earnings)],
      ],
      theme: 'plain',
      headStyles: { fillColor: NAVY, textColor: 255 },
      columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
      margin: { left: 14, right: 14 },
    })
    y = doc.lastAutoTable.finalY + 10
  }

  doc.setFontSize(12)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(...NAVY)
  doc.text(tr('Assets'), 14, y)
  y += 4

  autoTable(doc, {
    startY: y,
    head: [[tr('Name'), tr('Purchase Date'), tr('Payment Method'), tr('Cost')]],
    body: assets.length
      ? assets.map((a) => [a.name, a.purchase_date, a.payment_method || '—', fmt(a.cost)])
      : [[tr('No assets recorded'), '', '', '']],
    theme: 'striped',
    headStyles: { fillColor: TEAL, textColor: 255 },
    columnStyles: { 3: { halign: 'right', fontStyle: 'bold' } },
    margin: { left: 14, right: 14 },
  })

  y = doc.lastAutoTable.finalY + 10
  doc.text(tr('Liabilities'), 14, y)
  y += 4

  autoTable(doc, {
    startY: y,
    head: [[tr('Name'), tr('Lender'), tr('Date'), tr('Balance')]],
    body: liabilities.length
      ? liabilities.map((l) => [l.name, l.lender || '—', l.date_incurred, fmt(l.balance)])
      : [[tr('No liabilities recorded'), '', '', '']],
    theme: 'striped',
    headStyles: { fillColor: TEAL, textColor: 255 },
    columnStyles: { 3: { halign: 'right', fontStyle: 'bold' } },
    margin: { left: 14, right: 14 },
  })

  savePdf(doc, `zen-balance-sheet-${format(new Date(), 'yyyy-MM-dd')}.pdf`)
}
