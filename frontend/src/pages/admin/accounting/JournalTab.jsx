import { useState, useEffect, useRef } from 'react'
import { FaPlus, FaTimes, FaSpinner, FaTrash, FaFileAlt, FaFilePdf } from 'react-icons/fa'
import toast from 'react-hot-toast'
import { format, parseISO } from 'date-fns'
import { api } from '../../../api/client'
import { compressReceiptImage, formatFileSize } from '../../../utils/compressReceiptImage'
import { downloadJournalPdf, summaryFromEntries } from '../../../utils/financialPdf'

const fmt = (n) => {
  const sign = n >= 0 ? '+' : ''
  return `${sign}$${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

const TYPE_COLORS = {
  income: 'text-green-700 bg-green-50',
  expense: 'text-red-700 bg-red-50',
  loan: 'text-blue-700 bg-blue-50',
  asset_purchase: 'text-purple-700 bg-purple-50',
  equity: 'text-amber-700 bg-amber-50',
}

const emptyExpense = {
  date: format(new Date(), 'yyyy-MM-dd'),
  category: 'rent',
  description: '',
  amount: '',
  payment_method: 'cash',
  receipt: null,
}

export default function JournalTab({ tr = (s) => s }) {
  const [year, setYear] = useState(new Date().getFullYear())
  const [month, setMonth] = useState(null)
  const [typeFilter, setTypeFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState(null)
  const [showExpense, setShowExpense] = useState(false)
  const [showDraw, setShowDraw] = useState(false)
  const [saving, setSaving] = useState(false)
  const [compressingReceipt, setCompressingReceipt] = useState(false)
  const [receiptInfo, setReceiptInfo] = useState('')
  const receiptInputRef = useRef(null)
  const [expenseForm, setExpenseForm] = useState(emptyExpense)
  const [drawForm, setDrawForm] = useState({
    date: format(new Date(), 'yyyy-MM-dd'),
    amount: '',
    payment_method: 'cash',
    description: 'Owner Draw',
  })

  const fetchJournal = async () => {
    setLoading(true)
    try {
      const params = { year }
      if (month) params.month = month
      const res = await api.getJournal(params)
      setData(res.data)
    } catch (e) {
      toast.error('Failed to load journal')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchJournal() }, [year, month])

  const handleReceiptChange = async (e) => {
    const file = e.target.files?.[0]
    if (!file) {
      setExpenseForm({ ...expenseForm, receipt: null })
      setReceiptInfo('')
      return
    }
    if (!file.type.startsWith('image/')) {
      if (file.size > 900_000) {
        toast.error('PDF must be under 900 KB. Take a photo instead for large receipts.')
        e.target.value = ''
        return
      }
      setExpenseForm({ ...expenseForm, receipt: file })
      setReceiptInfo(formatFileSize(file.size))
      return
    }
    setCompressingReceipt(true)
    try {
      const originalSize = file.size
      const compressed = await compressReceiptImage(file)
      setExpenseForm({ ...expenseForm, receipt: compressed })
      const info = compressed.size < originalSize
        ? `${formatFileSize(originalSize)} → ${formatFileSize(compressed.size)}`
        : formatFileSize(compressed.size)
      setReceiptInfo(info)
      if (compressed.size < originalSize) {
        toast.success(`Receipt compressed (${info})`)
      }
    } catch {
      toast.error('Could not compress image; try a smaller photo')
      e.target.value = ''
      setExpenseForm({ ...expenseForm, receipt: null })
      setReceiptInfo('')
    } finally {
      setCompressingReceipt(false)
    }
  }

  const handleExpense = async (e) => {
    e.preventDefault()
    if (!expenseForm.amount || parseFloat(expenseForm.amount) <= 0) {
      toast.error('Enter a valid amount')
      return
    }
    setSaving(true)
    try {
      const fd = new FormData()
      fd.append('date', expenseForm.date)
      fd.append('category', expenseForm.category)
      fd.append('description', expenseForm.description)
      fd.append('amount', expenseForm.amount)
      fd.append('payment_method', expenseForm.payment_method)
      if (expenseForm.receipt) fd.append('receipt', expenseForm.receipt)
      await api.createExpense(fd)
      toast.success('Expense recorded')
      setShowExpense(false)
      setExpenseForm(emptyExpense)
      setReceiptInfo('')
      if (receiptInputRef.current) receiptInputRef.current.value = ''
      fetchJournal()
    } catch (e) {
      toast.error(e.response?.data?.error || 'Failed to save expense')
    } finally {
      setSaving(false)
    }
  }

  const handleDraw = async (e) => {
    e.preventDefault()
    if (!drawForm.amount || parseFloat(drawForm.amount) <= 0) {
      toast.error('Enter a valid amount')
      return
    }
    setSaving(true)
    try {
      await api.createOwnerDraw(drawForm)
      toast.success('Owner draw recorded')
      setShowDraw(false)
      setDrawForm({ date: format(new Date(), 'yyyy-MM-dd'), amount: '', payment_method: 'cash', description: 'Owner Draw' })
      fetchJournal()
    } catch (e) {
      toast.error('Failed to save owner draw')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (entry) => {
    if (entry.booking_reference) {
      toast.error('Cannot delete auto income from completed bookings')
      return
    }
    if (!confirm(`Delete "${entry.description}"?`)) return
    try {
      await api.deleteJournalEntry(entry.id)
      toast.success('Entry removed')
      fetchJournal()
    } catch (e) {
      toast.error(e.response?.data?.error || 'Failed to delete')
    }
  }

  if (loading || !data) {
    return (
      <div className="flex justify-center py-12">
        <div className="w-12 h-12 border-4 border-zen-teal border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  const s = data.summary || {}
  const filteredEntries = typeFilter
    ? (data.entries || []).filter((e) => e.entry_type === typeFilter)
    : (data.entries || [])
  const displaySummary = typeFilter ? summaryFromEntries(filteredEntries) : s

  const handleDownloadPdf = () => {
    try {
      downloadJournalPdf({
        entries: filteredEntries,
        summary: displaySummary,
        filters: { year, month, typeFilter },
        tr,
      })
      toast.success(tr('PDF downloaded'))
    } catch {
      toast.error('Failed to generate PDF')
    }
  }

  return (
    <div className="space-y-6">
      {/* Period filter */}
      <div className="flex items-center gap-2 flex-wrap">
        <select value={year} onChange={(e) => setYear(Number(e.target.value))}
          className="input-field py-2 px-3 text-sm w-auto">
          {[2024, 2025, 2026, 2027].map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <select value={month || ''} onChange={(e) => setMonth(e.target.value ? Number(e.target.value) : null)}
          className="input-field py-2 px-3 text-sm w-auto">
          <option value="">{tr('All Months')}</option>
          {['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'].map((m, i) => (
            <option key={m} value={i + 1}>{m}</option>
          ))}
        </select>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}
          className="input-field py-2 px-3 text-sm w-auto">
          <option value="">{tr('All Types')}</option>
          <option value="income">{tr('Income')}</option>
          <option value="expense">{tr('Expenses')}</option>
        </select>
        <button type="button" onClick={handleDownloadPdf}
          className="btn-secondary py-2 px-3 flex items-center gap-2 text-sm ml-auto sm:ml-0">
          <FaFilePdf className="text-red-600" /> {tr('Download PDF')}
        </button>
      </div>
      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: tr('Income'), value: displaySummary.total_income, color: 'text-green-700' },
          { label: tr('Expenses'), value: -displaySummary.total_expenses, color: 'text-red-700' },
          { label: tr('Loans'), value: displaySummary.total_loans, color: 'text-blue-700' },
          { label: tr('Asset Purchases'), value: -displaySummary.total_asset_purchases, color: 'text-purple-700' },
          { label: tr('Owner Draws'), value: -displaySummary.total_equity_draws, color: 'text-amber-700' },
          { label: tr('Net Cash Flow'), value: displaySummary.net_cash_flow, color: displaySummary.net_cash_flow >= 0 ? 'text-green-700' : 'text-red-700' },
        ].map((c) => (
          <div key={c.label} className="card p-3 text-center">
            <p className="text-xs text-zen-navy/50 mb-1">{c.label}</p>
            <p className={`text-lg font-bold ${c.color}`}>{fmt(c.value || 0)}</p>
          </div>
        ))}
      </div>

      {/* Actions */}
      <div className="flex flex-wrap gap-2">
        <button onClick={() => setShowExpense(true)} className="btn-primary py-2 px-4 flex items-center gap-2 text-sm">
          <FaPlus /> {tr('Add Expense')}
        </button>
        <button onClick={() => setShowDraw(true)} className="btn-secondary py-2 px-4 flex items-center gap-2 text-sm">
          <FaPlus /> {tr('Owner Draw')}
        </button>
      </div>

      {/* Journal table */}
      <div className="card overflow-x-auto">
        <h2 className="font-display font-bold text-zen-navy text-lg mb-4">{tr('Daily Journal')}</h2>
        {(filteredEntries.length || 0) === 0 ? (
          <p className="text-zen-navy/50 text-sm py-8 text-center">{tr('No journal entries yet')}</p>
        ) : (
          <table className="w-full text-sm min-w-[640px]">
            <thead>
              <tr className="text-left text-zen-navy/50 border-b border-zen-sand">
                <th className="py-2 pr-3 font-medium">{tr('Date')}</th>
                <th className="py-2 pr-3 font-medium">{tr('Description')}</th>
                <th className="py-2 pr-3 font-medium">{tr('Type')}</th>
                <th className="py-2 pr-3 font-medium">{tr('Payment')}</th>
                <th className="py-2 pr-3 text-right font-medium">{tr('Amount')}</th>
                <th className="py-2 w-10"></th>
              </tr>
            </thead>
            <tbody>
              {filteredEntries.map((entry) => (
                <tr key={entry.id} className="border-b border-zen-sand/50 hover:bg-zen-cream/30">
                  <td className="py-2.5 pr-3 text-zen-navy whitespace-nowrap">
                    {format(parseISO(entry.date), 'MMM d')}
                  </td>
                  <td className="py-2.5 pr-3 text-zen-navy">
                    <span className="font-medium">{entry.description}</span>
                    {entry.category_label && (
                      <span className="block text-xs text-zen-navy/50">{entry.category_label}</span>
                    )}
                    {entry.receipt_url && (
                      <a href={entry.receipt_url} target="_blank" rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-zen-teal hover:underline mt-0.5">
                        <FaFileAlt className="w-3 h-3" /> {tr('Receipt')}
                      </a>
                    )}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${TYPE_COLORS[entry.entry_type] || 'bg-gray-100'}`}>
                      {entry.type_label}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 text-zen-navy/60 capitalize">{entry.payment_method || '—'}</td>
                  <td className={`py-2.5 pr-3 text-right font-semibold ${entry.signed_amount >= 0 ? 'text-green-700' : 'text-red-700'}`}>
                    {fmt(entry.signed_amount)}
                  </td>
                  <td className="py-2.5">
                    {!entry.booking_reference && (
                      <button onClick={() => handleDelete(entry)} className="p-1.5 text-red-400 hover:text-red-600 rounded-lg hover:bg-red-50">
                        <FaTrash className="w-3 h-3" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Add Expense Modal */}
      {showExpense && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-zen-sand flex items-center justify-between">
              <h2 className="text-xl font-display font-bold text-zen-navy">{tr('Add Expense')}</h2>
              <button onClick={() => setShowExpense(false)} className="p-2 rounded-lg hover:bg-zen-sand"><FaTimes /></button>
            </div>
            <form onSubmit={handleExpense} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Date')}</label>
                  <input type="date" required value={expenseForm.date}
                    onChange={(e) => setExpenseForm({ ...expenseForm, date: e.target.value })}
                    className="input-field w-full" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Category')}</label>
                  <select value={expenseForm.category}
                    onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
                    className="input-field w-full">
                    {(data.categories || []).map((c) => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Description')}</label>
                <input type="text" value={expenseForm.description}
                  onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })}
                  className="input-field w-full" placeholder="Optional details" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Amount')} *</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zen-navy/60">$</span>
                    <input type="number" step="0.01" min="0.01" required value={expenseForm.amount}
                      onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                      className="input-field w-full pl-8" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Payment Method')}</label>
                  <select value={expenseForm.payment_method}
                    onChange={(e) => setExpenseForm({ ...expenseForm, payment_method: e.target.value })}
                    className="input-field w-full">
                    <option value="cash">Cash</option>
                    <option value="bank">Bank</option>
                    <option value="credit_card">Credit Card</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Receipt Upload')} ({tr('optional')})</label>
                <input
                  ref={receiptInputRef}
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleReceiptChange}
                  disabled={compressingReceipt}
                  className="input-field w-full text-sm"
                />
                {compressingReceipt && (
                  <p className="text-xs text-zen-teal mt-1 flex items-center gap-1">
                    <FaSpinner className="animate-spin w-3 h-3" /> {tr('Compressing receipt...')}
                  </p>
                )}
                {receiptInfo && !compressingReceipt && (
                  <p className="text-xs text-zen-navy/50 mt-1">{receiptInfo}</p>
                )}
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-zen-sand">
                <button type="button" onClick={() => setShowExpense(false)} className="btn-secondary py-2 px-6">{tr('Cancel')}</button>
                <button type="submit" disabled={saving || compressingReceipt} className="btn-primary py-2 px-6 flex items-center gap-2">
                  {saving ? <><FaSpinner className="animate-spin" /> {tr('Saving...')}</> : tr('Save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Owner Draw Modal */}
      {showDraw && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full">
            <div className="p-6 border-b border-zen-sand flex items-center justify-between">
              <h2 className="text-xl font-display font-bold text-zen-navy">{tr('Owner Draw')}</h2>
              <button onClick={() => setShowDraw(false)} className="p-2 rounded-lg hover:bg-zen-sand"><FaTimes /></button>
            </div>
            <form onSubmit={handleDraw} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Date')}</label>
                <input type="date" required value={drawForm.date}
                  onChange={(e) => setDrawForm({ ...drawForm, date: e.target.value })}
                  className="input-field w-full" />
              </div>
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Amount')} *</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zen-navy/60">$</span>
                  <input type="number" step="0.01" min="0.01" required value={drawForm.amount}
                    onChange={(e) => setDrawForm({ ...drawForm, amount: e.target.value })}
                    className="input-field w-full pl-8" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Payment Method')}</label>
                <select value={drawForm.payment_method}
                  onChange={(e) => setDrawForm({ ...drawForm, payment_method: e.target.value })}
                  className="input-field w-full">
                  <option value="cash">Cash</option>
                  <option value="bank">Bank</option>
                  <option value="credit_card">Credit Card</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Description')}</label>
                <input type="text" value={drawForm.description}
                  onChange={(e) => setDrawForm({ ...drawForm, description: e.target.value })}
                  className="input-field w-full" />
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-zen-sand">
                <button type="button" onClick={() => setShowDraw(false)} className="btn-secondary py-2 px-6">{tr('Cancel')}</button>
                <button type="submit" disabled={saving} className="btn-primary py-2 px-6 flex items-center gap-2">
                  {saving ? <><FaSpinner className="animate-spin" /> {tr('Saving...')}</> : tr('Save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
