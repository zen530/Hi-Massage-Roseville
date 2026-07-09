import { useState, useEffect } from 'react'
import { Navigate } from 'react-router-dom'
import { FaChevronLeft, FaChevronRight, FaDollarSign, FaCalendarCheck, FaChartLine, FaBook, FaBalanceScale, FaFilePdf } from 'react-icons/fa'
import toast from 'react-hot-toast'
import { api } from '../../api/client'
import { useAuthStore, rolePermissions } from '../../store/authStore'
import StaffShell from '../../components/StaffShell'
import { useT } from '../../i18n'
import JournalTab from './accounting/JournalTab'
import BalanceSheetTab from './accounting/BalanceSheetTab'
import { downloadReportsPdf } from '../../utils/financialPdf'

const fmt = (n) => `$${(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const TABS = [
  { key: 'reports', icon: FaChartLine, label: 'Reports' },
  { key: 'journal', icon: FaBook, label: 'Daily Journal' },
  { key: 'balance', icon: FaBalanceScale, label: 'Assets & Liabilities' },
]

function AdminFinancials() {
  const { isAuthenticated, user } = useAuthStore()
  const { tr } = useT()
  const perms = rolePermissions(user)
  const [activeTab, setActiveTab] = useState('journal')
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState(null)
  const [year, setYear] = useState(new Date().getFullYear())
  const [month, setMonth] = useState(null) // null = whole year
  const [therapistId, setTherapistId] = useState('')

  useEffect(() => {
    if (isAuthenticated && perms.financials && activeTab === 'reports') fetchData()
  }, [isAuthenticated, year, month, therapistId, activeTab])

  const fetchData = async () => {
    setLoading(true)
    try {
      const params = { year }
      if (month) params.month = month
      if (therapistId) params.therapist_id = therapistId
      const response = await api.getBookkeeping(params)
      setData(response.data)
    } catch (error) {
      console.error(error)
      toast.error('Failed to load financials')
    } finally {
      setLoading(false)
    }
  }

  if (!isAuthenticated || !perms.financials) {
    return <Navigate to="/admin-login" replace />
  }

  const maxMonthRevenue = Math.max(1, ...(data?.months || []).map((m) => m.revenue))

  return (
    <StaffShell current="financials">
      <div className="max-w-7xl mx-auto px-2 sm:px-4 lg:px-8 py-4 sm:py-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-zen-navy">{tr('Financial Reports')}</h1>
            <p className="text-sm sm:text-base text-zen-navy/60">{tr('Revenue, journal, and balance sheet')}</p>
          </div>
          {activeTab === 'reports' && (
            <div className="flex items-center gap-2 self-start">
              <div className="flex items-center gap-2 bg-white rounded-xl p-1 shadow-sm">
                <button onClick={() => setYear(year - 1)} className="p-2 rounded-lg hover:bg-zen-sand transition-colors">
                  <FaChevronLeft className="text-zen-navy" />
                </button>
                <span className="font-semibold text-zen-navy px-2">{year}</span>
                <button onClick={() => setYear(year + 1)} className="p-2 rounded-lg hover:bg-zen-sand transition-colors">
                  <FaChevronRight className="text-zen-navy" />
                </button>
              </div>
              {data && (
                <button type="button"
                  onClick={() => {
                    try {
                      downloadReportsPdf({ data, filters: { year, month, therapistId }, tr })
                      toast.success(tr('PDF downloaded'))
                    } catch {
                      toast.error('Failed to generate PDF')
                    }
                  }}
                  className="btn-secondary py-2 px-3 flex items-center gap-2 text-sm">
                  <FaFilePdf className="text-red-600" /> {tr('Download PDF')}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Sub-page tabs */}
        <div className="flex gap-1 mb-6 bg-white rounded-xl p-1 shadow-sm overflow-x-auto">
          {TABS.map(({ key, icon: Icon, label }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap transition-all ${
                activeTab === key
                  ? 'bg-zen-teal text-white shadow-sm'
                  : 'text-zen-navy/70 hover:bg-zen-sand'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tr(label)}
            </button>
          ))}
        </div>

        {activeTab === 'journal' && (
          <JournalTab tr={tr} />
        )}

        {activeTab === 'balance' && (
          <BalanceSheetTab tr={tr} />
        )}

        {activeTab === 'reports' && (
        <>

        {/* Therapist filter */}
        {(data?.therapists?.length || 0) > 0 && (
          <div className="flex items-center gap-2 mb-6 overflow-x-auto pb-1">
            <button
              onClick={() => setTherapistId('')}
              className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all ${
                !therapistId ? 'bg-zen-navy text-white' : 'bg-white text-zen-navy hover:bg-zen-sand'
              }`}
            >
              {tr('All Therapists')}
            </button>
            {data.therapists.map((t) => (
              <button
                key={t.id}
                onClick={() => setTherapistId(String(t.id))}
                className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all ${
                  therapistId === String(t.id) ? 'text-white' : 'bg-white text-zen-navy hover:bg-zen-sand'
                }`}
                style={therapistId === String(t.id) ? { backgroundColor: t.color || '#4A9B9B' } : {}}
              >
                <span className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: therapistId === String(t.id) ? 'white' : (t.color || '#4A9B9B') }} />
                {t.name}
              </button>
            ))}
          </div>
        )}

        {loading || !data ? (
          <div className="flex justify-center py-12">
            <div className="w-12 h-12 border-4 border-zen-teal border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <div className="space-y-6">
            {/* Summary cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="card">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-10 h-10 rounded-xl gradient-teal flex items-center justify-center">
                    <FaDollarSign className="text-white" />
                  </div>
                  <p className="text-zen-navy/60 text-sm">{tr('Total Revenue')} — {tr('All Time')}</p>
                </div>
                <p className="text-3xl font-bold text-zen-navy">{fmt(data.all_time?.total_revenue)}</p>
                <p className="text-sm text-zen-navy/50 mt-1">{data.all_time?.total_completed || 0} {tr('sessions')}</p>
              </div>
              <div className="card">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-10 h-10 rounded-xl gradient-sage flex items-center justify-center">
                    <FaChartLine className="text-zen-navy" />
                  </div>
                  <p className="text-zen-navy/60 text-sm">{year} {tr('Total Revenue')}</p>
                </div>
                <p className="text-3xl font-bold text-zen-navy">{fmt(data.year_stats?.total_revenue)}</p>
                <p className="text-sm text-zen-navy/50 mt-1">{data.year_stats?.total_completed || 0} {tr('sessions')}</p>
              </div>
              <div className="card">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-10 h-10 rounded-xl bg-zen-navy flex items-center justify-center">
                    <FaCalendarCheck className="text-white" />
                  </div>
                  <p className="text-zen-navy/60 text-sm">
                    {month ? data.month_detail?.month_name : tr('This Month')}
                  </p>
                </div>
                <p className="text-3xl font-bold text-zen-navy">
                  {month
                    ? fmt(data.month_detail?.total_revenue)
                    : fmt(data.months?.[new Date().getMonth()]?.revenue)}
                </p>
                <p className="text-sm text-zen-navy/50 mt-1">
                  {(month ? data.month_detail?.total_completed : data.months?.[new Date().getMonth()]?.count) || 0} {tr('sessions')}
                </p>
              </div>
            </div>

            {/* Monthly revenue bars (click to drill into a month) */}
            <div className="card">
              <h2 className="font-display font-bold text-zen-navy text-lg mb-4">{tr('Monthly Revenue')} — {year}</h2>
              <div className="space-y-2">
                {data.months?.map((m) => (
                  <button
                    key={m.month}
                    onClick={() => setMonth(month === m.month ? null : m.month)}
                    className={`w-full flex items-center gap-3 p-2 rounded-lg transition-colors ${
                      month === m.month ? 'bg-zen-teal/10 ring-1 ring-zen-teal' : 'hover:bg-zen-sand/50'
                    }`}
                  >
                    <span className="w-10 text-sm text-zen-navy/60 text-left">{m.short_name}</span>
                    <div className="flex-1 h-6 bg-zen-sand/50 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full gradient-teal transition-all"
                        style={{ width: `${(m.revenue / maxMonthRevenue) * 100}%` }}
                      />
                    </div>
                    <span className="w-28 text-right font-semibold text-zen-navy text-sm">{fmt(m.revenue)}</span>
                    <span className="w-12 text-right text-xs text-zen-navy/50">{m.count}</span>
                  </button>
                ))}
              </div>
              {month && data.month_detail?.daily?.length > 0 && (
                <div className="mt-6 pt-4 border-t border-zen-sand">
                  <h3 className="font-semibold text-zen-navy mb-3">
                    {data.month_detail.month_name} — {tr('Day')}
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                    {data.month_detail.daily.map((d) => (
                      <div key={d.date} className="p-3 rounded-lg bg-zen-sage/10">
                        <p className="text-xs text-zen-navy/50">{d.date}</p>
                        <p className="font-semibold text-zen-navy">{fmt(d.revenue)}</p>
                        <p className="text-xs text-zen-navy/50">{d.count} {tr('sessions')}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Per-therapist breakdown */}
            {(data.therapist_breakdown?.length || 0) > 0 && (
              <div className="card">
                <h2 className="font-display font-bold text-zen-navy text-lg mb-4">
                  {tr('Revenue by Therapist')} — {month ? data.month_detail?.month_name : year}
                </h2>
                <div className="space-y-3">
                  {data.therapist_breakdown.map((t) => {
                    const maxT = Math.max(1, ...data.therapist_breakdown.map((x) => x.revenue))
                    return (
                      <div key={t.id ?? 'none'} className="flex items-center gap-3">
                        <span className="w-24 sm:w-32 text-sm font-medium text-zen-navy truncate flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: t.color || '#4A9B9B' }} />
                          {t.name}
                        </span>
                        <div className="flex-1 h-6 bg-zen-sand/50 rounded-full overflow-hidden">
                          <div className="h-full rounded-full transition-all"
                            style={{ width: `${(t.revenue / maxT) * 100}%`, backgroundColor: t.color || '#4A9B9B' }} />
                        </div>
                        <span className="w-28 text-right font-semibold text-zen-navy text-sm">{fmt(t.revenue)}</span>
                        <span className="w-12 text-right text-xs text-zen-navy/50">{t.count}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Payment history */}
            <div className="card overflow-x-auto">
              <h2 className="font-display font-bold text-zen-navy text-lg mb-4">
                {tr('Payment History')} {month ? `— ${data.month_detail?.month_name} ${year}` : `— ${year}`}
              </h2>
              {(data.payments?.length || 0) === 0 ? (
                <p className="text-zen-navy/50 text-sm py-4 text-center">{tr('No payments found')}</p>
              ) : (
                <table className="w-full text-sm min-w-[560px]">
                  <thead>
                    <tr className="text-left text-zen-navy/50 border-b border-zen-sand">
                      <th className="py-2 pr-3 font-medium">{tr('Date')}</th>
                      <th className="py-2 pr-3 font-medium">{tr('Time')}</th>
                      <th className="py-2 pr-3 font-medium">{tr('Customer')}</th>
                      <th className="py-2 pr-3 font-medium">{tr('Service')}</th>
                      <th className="py-2 pr-3 font-medium">{tr('Therapist')}</th>
                      <th className="py-2 text-right font-medium">{tr('Amount')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.payments.map((p) => (
                      <tr key={p.id} className="border-b border-zen-sand/50">
                        <td className="py-2.5 pr-3 text-zen-navy">{p.date}</td>
                        <td className="py-2.5 pr-3 text-zen-navy/70">{p.time}</td>
                        <td className="py-2.5 pr-3 text-zen-navy font-medium">{p.customer_name || 'Guest'}</td>
                        <td className="py-2.5 pr-3 text-zen-navy/70">{p.service}</td>
                        <td className="py-2.5 pr-3 text-zen-navy/70">{p.therapist || '—'}</td>
                        <td className="py-2.5 text-right font-semibold text-green-700">{fmt(p.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Top customers */}
            {(data.customer_payments?.length || 0) > 0 && (
              <div className="card">
                <h2 className="font-display font-bold text-zen-navy text-lg mb-4">{tr('Top Customers')}</h2>
                <div className="divide-y divide-zen-sand/50">
                  {data.customer_payments.slice(0, 15).map((c) => (
                    <div key={c.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium text-zen-navy truncate">{c.name}</p>
                        <p className="text-xs text-zen-navy/50">{c.completed_count} {tr('sessions')}</p>
                      </div>
                      <span className="font-semibold text-zen-navy">{fmt(c.total_paid)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
        </>
        )}
      </div>
    </StaffShell>
  )
}

export default AdminFinancials
