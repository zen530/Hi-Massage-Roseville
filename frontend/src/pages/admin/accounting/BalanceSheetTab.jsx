import { useState, useEffect } from 'react'
import { FaPlus, FaTimes, FaSpinner, FaBox, FaHandHoldingUsd, FaFilePdf } from 'react-icons/fa'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { api } from '../../../api/client'
import { downloadBalanceSheetPdf } from '../../../utils/financialPdf'

const fmt = (n) => `$${(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export default function BalanceSheetTab({ tr = (s) => s }) {
  const [loading, setLoading] = useState(true)
  const [assets, setAssets] = useState([])
  const [liabilities, setLiabilities] = useState([])
  const [balance, setBalance] = useState(null)
  const [showAsset, setShowAsset] = useState(false)
  const [showLiability, setShowLiability] = useState(false)
  const [saving, setSaving] = useState(false)
  const [assetForm, setAssetForm] = useState({
    name: '', description: '', purchase_date: format(new Date(), 'yyyy-MM-dd'),
    cost: '', payment_method: 'cash',
  })
  const [liabilityForm, setLiabilityForm] = useState({
    name: '', lender: '', description: '', amount: '',
    date_incurred: format(new Date(), 'yyyy-MM-dd'),
  })

  const fetchAll = async () => {
    setLoading(true)
    try {
      const [aRes, lRes, bRes] = await Promise.all([
        api.getAssets(),
        api.getLiabilities(),
        api.getBalanceSheet(),
      ])
      setAssets(aRes.data.assets || [])
      setLiabilities(lRes.data.liabilities || [])
      setBalance(bRes.data)
    } catch (e) {
      toast.error('Failed to load balance sheet')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchAll() }, [])

  const handleAsset = async (e) => {
    e.preventDefault()
    if (!assetForm.name || !assetForm.cost) {
      toast.error('Name and cost are required')
      return
    }
    setSaving(true)
    try {
      await api.createAsset(assetForm)
      toast.success('Asset recorded')
      setShowAsset(false)
      setAssetForm({ name: '', description: '', purchase_date: format(new Date(), 'yyyy-MM-dd'), cost: '', payment_method: 'cash' })
      fetchAll()
    } catch (e) {
      toast.error('Failed to save asset')
    } finally {
      setSaving(false)
    }
  }

  const handleLiability = async (e) => {
    e.preventDefault()
    if (!liabilityForm.name || !liabilityForm.amount) {
      toast.error('Name and amount are required')
      return
    }
    setSaving(true)
    try {
      await api.createLiability(liabilityForm)
      toast.success('Liability recorded')
      setShowLiability(false)
      setLiabilityForm({ name: '', lender: '', description: '', amount: '', date_incurred: format(new Date(), 'yyyy-MM-dd') })
      fetchAll()
    } catch (e) {
      toast.error('Failed to save liability')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="w-12 h-12 border-4 border-zen-teal border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button type="button"
          onClick={() => {
            try {
              downloadBalanceSheetPdf({ assets, liabilities, balance, tr })
              toast.success(tr('PDF downloaded'))
            } catch {
              toast.error('Failed to generate PDF')
            }
          }}
          className="btn-secondary py-2 px-3 flex items-center gap-2 text-sm">
          <FaFilePdf className="text-red-600" /> {tr('Download PDF')}
        </button>
      </div>
      {/* Overview */}
      {balance && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="card p-4">
            <p className="text-sm text-zen-navy/60 mb-1">{tr('Total Assets')}</p>
            <p className="text-2xl font-bold text-purple-700">{fmt(balance.total_assets)}</p>
          </div>
          <div className="card p-4">
            <p className="text-sm text-zen-navy/60 mb-1">{tr('Total Liabilities')}</p>
            <p className="text-2xl font-bold text-red-700">{fmt(balance.total_liabilities)}</p>
          </div>
          <div className="card p-4">
            <p className="text-sm text-zen-navy/60 mb-1">{tr('Net Cash Flow (All Time)')}</p>
            <p className={`text-2xl font-bold ${balance.retained_earnings >= 0 ? 'text-green-700' : 'text-red-700'}`}>
              {fmt(balance.retained_earnings)}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Assets */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-bold text-zen-navy text-lg flex items-center gap-2">
              <FaBox className="text-purple-600" /> {tr('Assets')}
            </h2>
            <button onClick={() => setShowAsset(true)} className="btn-primary py-1.5 px-3 text-sm flex items-center gap-1">
              <FaPlus className="w-3 h-3" /> {tr('Add Asset')}
            </button>
          </div>
          {assets.length === 0 ? (
            <p className="text-zen-navy/50 text-sm py-6 text-center">{tr('No assets recorded')}</p>
          ) : (
            <div className="divide-y divide-zen-sand/50">
              {assets.map((a) => (
                <div key={a.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-zen-navy">{a.name}</p>
                    <p className="text-xs text-zen-navy/50">{a.purchase_date}{a.payment_method ? ` · ${a.payment_method}` : ''}</p>
                    {a.description && <p className="text-xs text-zen-navy/40 mt-0.5 truncate">{a.description}</p>}
                  </div>
                  <span className="font-semibold text-purple-700 whitespace-nowrap">{fmt(a.cost)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Liabilities */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-bold text-zen-navy text-lg flex items-center gap-2">
              <FaHandHoldingUsd className="text-blue-600" /> {tr('Liabilities')}
            </h2>
            <button onClick={() => setShowLiability(true)} className="btn-primary py-1.5 px-3 text-sm flex items-center gap-1">
              <FaPlus className="w-3 h-3" /> {tr('Add Liability')}
            </button>
          </div>
          {liabilities.length === 0 ? (
            <p className="text-zen-navy/50 text-sm py-6 text-center">{tr('No liabilities recorded')}</p>
          ) : (
            <div className="divide-y divide-zen-sand/50">
              {liabilities.map((l) => (
                <div key={l.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-zen-navy">{l.name}</p>
                    <p className="text-xs text-zen-navy/50">
                      {l.date_incurred}{l.lender ? ` · ${l.lender}` : ''}
                    </p>
                    {l.description && <p className="text-xs text-zen-navy/40 mt-0.5 truncate">{l.description}</p>}
                  </div>
                  <div className="text-right whitespace-nowrap">
                    <p className="font-semibold text-red-700">{fmt(l.balance)}</p>
                    {l.balance !== l.amount && (
                      <p className="text-xs text-zen-navy/40">of {fmt(l.amount)}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add Asset Modal */}
      {showAsset && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full">
            <div className="p-6 border-b border-zen-sand flex items-center justify-between">
              <h2 className="text-xl font-display font-bold text-zen-navy">{tr('Add Asset')}</h2>
              <button onClick={() => setShowAsset(false)} className="p-2 rounded-lg hover:bg-zen-sand"><FaTimes /></button>
            </div>
            <form onSubmit={handleAsset} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Name')} *</label>
                <input type="text" required value={assetForm.name}
                  onChange={(e) => setAssetForm({ ...assetForm, name: e.target.value })}
                  className="input-field w-full" placeholder="Massage Table" />
              </div>
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Description')}</label>
                <input type="text" value={assetForm.description}
                  onChange={(e) => setAssetForm({ ...assetForm, description: e.target.value })}
                  className="input-field w-full" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Purchase Date')}</label>
                  <input type="date" required value={assetForm.purchase_date}
                    onChange={(e) => setAssetForm({ ...assetForm, purchase_date: e.target.value })}
                    className="input-field w-full" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Cost')} *</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zen-navy/60">$</span>
                    <input type="number" step="0.01" min="0.01" required value={assetForm.cost}
                      onChange={(e) => setAssetForm({ ...assetForm, cost: e.target.value })}
                      className="input-field w-full pl-8" />
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Payment Method')}</label>
                <select value={assetForm.payment_method}
                  onChange={(e) => setAssetForm({ ...assetForm, payment_method: e.target.value })}
                  className="input-field w-full">
                  <option value="cash">Cash</option>
                  <option value="bank">Bank</option>
                  <option value="credit_card">Credit Card</option>
                  <option value="card">Card</option>
                </select>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-zen-sand">
                <button type="button" onClick={() => setShowAsset(false)} className="btn-secondary py-2 px-6">{tr('Cancel')}</button>
                <button type="submit" disabled={saving} className="btn-primary py-2 px-6 flex items-center gap-2">
                  {saving ? <><FaSpinner className="animate-spin" /> {tr('Saving...')}</> : tr('Save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Liability Modal */}
      {showLiability && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full">
            <div className="p-6 border-b border-zen-sand flex items-center justify-between">
              <h2 className="text-xl font-display font-bold text-zen-navy">{tr('Add Liability')}</h2>
              <button onClick={() => setShowLiability(false)} className="p-2 rounded-lg hover:bg-zen-sand"><FaTimes /></button>
            </div>
            <form onSubmit={handleLiability} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Name')} *</label>
                <input type="text" required value={liabilityForm.name}
                  onChange={(e) => setLiabilityForm({ ...liabilityForm, name: e.target.value })}
                  className="input-field w-full" placeholder="Investor Loan" />
              </div>
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Lender')}</label>
                <input type="text" value={liabilityForm.lender}
                  onChange={(e) => setLiabilityForm({ ...liabilityForm, lender: e.target.value })}
                  className="input-field w-full" placeholder="Friend, bank, investor..." />
              </div>
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Description')}</label>
                <input type="text" value={liabilityForm.description}
                  onChange={(e) => setLiabilityForm({ ...liabilityForm, description: e.target.value })}
                  className="input-field w-full" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Date')}</label>
                  <input type="date" required value={liabilityForm.date_incurred}
                    onChange={(e) => setLiabilityForm({ ...liabilityForm, date_incurred: e.target.value })}
                    className="input-field w-full" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Amount')} *</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zen-navy/60">$</span>
                    <input type="number" step="0.01" min="0.01" required value={liabilityForm.amount}
                      onChange={(e) => setLiabilityForm({ ...liabilityForm, amount: e.target.value })}
                      className="input-field w-full pl-8" />
                  </div>
                </div>
              </div>
              <p className="text-xs text-zen-navy/50">
                {tr('A loan journal entry will be created automatically.')}
              </p>
              <div className="flex justify-end gap-3 pt-4 border-t border-zen-sand">
                <button type="button" onClick={() => setShowLiability(false)} className="btn-secondary py-2 px-6">{tr('Cancel')}</button>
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
