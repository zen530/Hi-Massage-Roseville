// Client record management for staff (admin + therapist).
// Search a client, see every intake form and SOAP note tied to them,
// and add new SOAP notes with picture-based selections.
// Therapists only see their own clients, with confidential contact info
// masked server-side; in 中文 mode free-text record content is
// auto-translated.
import { useState, useEffect } from 'react'
import { useSearchParams, Navigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { FaSearch, FaTimes, FaPlus, FaFilePdf, FaSpinner, FaUser, FaNotesMedical, FaClipboardList, FaCheck } from 'react-icons/fa'
import toast from 'react-hot-toast'
import { api } from '../../api/client'
import { useAuthStore, rolePermissions } from '../../store/authStore'
import StaffShell from '../../components/StaffShell'
import { useT } from '../../i18n'

const BODY_AREAS = ['Head', 'Neck', 'Shoulders', 'Upper back', 'Lower back', 'Arms & Hands', 'Hips', 'Legs', 'Feet']
const TECHNIQUES = ['Swedish', 'Deep Tissue', 'Trigger Point', 'Stretching', 'Acupressure', 'Reflexology', 'Hot Towel']
const PRESSURES = ['light', 'medium', 'firm', 'deep']
const RESPONSES = ['Relaxed', 'Improved mobility', 'Reduced pain', 'Some tenderness', 'No change']

function ChipSelect({ options, value, onChange, multi = true }) {
  const { tr } = useT()
  const selected = multi ? value : [value]
  const toggle = (opt) => {
    if (!multi) { onChange(opt); return }
    onChange(value.includes(opt) ? value.filter((v) => v !== opt) : [...value, opt])
  }
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => (
        <button key={opt} type="button" onClick={() => toggle(opt)}
          className={`px-3 py-2 rounded-full text-sm font-medium capitalize transition-all border ${
            selected.includes(opt)
              ? 'bg-zen-teal text-white border-zen-teal'
              : 'bg-white text-zen-navy border-zen-sand hover:border-zen-teal'
          }`}>
          {tr(opt)}
        </button>
      ))}
    </div>
  )
}

const emptySoap = {
  subjective: '', objective: '', assessment: '', plan: '',
  areas_worked: [], techniques: [], pressure: 'medium', client_response: [],
}

function AdminRecords() {
  const { isAuthenticated, user } = useAuthStore()
  const [searchParams] = useSearchParams()
  const { tr, lang } = useT()
  const perms = rolePermissions(user)
  const [query, setQuery] = useState('')
  const [clients, setClients] = useState([])
  const [searching, setSearching] = useState(false)
  const [record, setRecord] = useState(null)
  const [recordLoading, setRecordLoading] = useState(false)
  const [tab, setTab] = useState('intakes')
  const [showSoapModal, setShowSoapModal] = useState(false)
  const [soap, setSoap] = useState(emptySoap)
  const [saving, setSaving] = useState(false)
  const [expandedIntake, setExpandedIntake] = useState(null)
  // Machine translations of free-text record content (original -> 中文)
  const [zhMap, setZhMap] = useState({})

  useEffect(() => {
    if (!isAuthenticated || !perms.records) return
    const clientId = searchParams.get('client')
    if (clientId) {
      loadRecord(clientId)
    } else {
      doSearch('')
    }
  }, [isAuthenticated])

  // Auto-translate free-text content when viewing a record in 中文.
  // Structured selections (body areas, techniques, ...) translate via the
  // built-in dictionary; only typed text goes through the translate API.
  useEffect(() => {
    if (!record || lang !== 'zh') return
    const texts = new Set()
    record.intakes?.forEach((i) => {
      const d = i.data || {}
      ;[d.medications, d.allergies, d.notes, d.goals].forEach((t) => {
        if (t && typeof t === 'string') texts.add(t)
      })
    })
    record.soap_notes?.forEach((n) => {
      ;[n.subjective, n.objective, n.assessment, n.plan].forEach((t) => {
        if (t) texts.add(t)
      })
    })
    const pending = [...texts].filter((t) => !(t in zhMap) && !/^[\d\s\W]*$/.test(t))
    if (!pending.length) return
    api.translate(pending).then((res) => {
      const next = {}
      pending.forEach((t, i) => { next[t] = res.data.translations[i] })
      setZhMap((prev) => ({ ...prev, ...next }))
    }).catch(() => { /* keep originals if translation is unavailable */ })
  }, [record, lang])

  // Free text: translated via API when in 中文 (falls back to original)
  const zt = (text) => (lang === 'zh' && text && zhMap[text]) ? zhMap[text] : text
  // List values: translated via dictionary, joined for display
  const trList = (arr) => (arr || []).map((v) => tr(v)).join(', ')

  const doSearch = async (q) => {
    setSearching(true)
    try {
      const response = await api.searchClients(q)
      setClients(response.data.clients || [])
    } catch (error) {
      toast.error('Search failed')
    } finally {
      setSearching(false)
    }
  }

  const loadRecord = async (clientId) => {
    setRecordLoading(true)
    try {
      const response = await api.getClientRecord(clientId)
      setRecord(response.data)
      setTab(response.data.intakes?.length ? 'intakes' : 'soap')
    } catch (error) {
      toast.error('Failed to load client record')
    } finally {
      setRecordLoading(false)
    }
  }

  if (!isAuthenticated || !perms.records) {
    return <Navigate to="/admin-login" replace />
  }

  const handleSaveSoap = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const { subjective, objective, assessment, plan, ...visual } = soap
      await api.createSoapNote(record.client.id, {
        subjective, objective, assessment, plan,
        data: visual,
      })
      toast.success('SOAP note saved')
      setShowSoapModal(false)
      setSoap(emptySoap)
      loadRecord(record.client.id)
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to save SOAP note')
    } finally {
      setSaving(false)
    }
  }

  const intakeSummary = (data) => {
    const rows = [
      ['Visit Reason', trList(data.visit_reasons)],
      ['Pain Areas', trList(data.pain_areas)],
      ['Pain Level', data.pain_level !== undefined && data.pain_level !== '' ? `${data.pain_level}/10` : ''],
      ['Pressure', data.pressure ? tr(data.pressure) : ''],
      ['Conditions', trList(data.conditions)],
      ['Experience', data.experience ? tr(data.experience) : ''],
      ['Medications', zt(data.medications)],
      ['Allergies', zt(data.allergies)],
      ['Focus Areas', trList(data.focus_areas)],
      ['Avoid Areas', trList(data.avoid_areas)],
      ['Notes', zt(data.notes)],
    ]
    return rows.filter(([, v]) => v)
  }

  const openIntakePdf = async (intake) => {
    try {
      const res = await api.getIntakePdf(intake.id)
      const url = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }))
      window.open(url, '_blank', 'noopener')
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (error) {
      toast.error(error.response?.status === 403 ? 'PDF is admin-only' : 'Failed to open PDF')
    }
  }

  return (
    <StaffShell current="records">
      <div className="max-w-5xl mx-auto px-2 sm:px-4 lg:px-8 py-4 sm:py-8">
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-zen-navy">{tr('Client Records')}</h1>
            <p className="text-sm sm:text-base text-zen-navy/60">{tr('Intake Forms')} · {tr('SOAP Notes')}</p>
          </div>
          <a href="/intake" target="_blank" rel="noopener noreferrer"
            className="btn-secondary py-2 px-5 flex items-center gap-2 self-start text-sm">
            <FaClipboardList /> {tr('Open Intake Form (iPad)')}
          </a>
        </div>

        {!record ? (
          <>
            {/* Search */}
            <div className="card mb-4">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-zen-navy/30" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && doSearch(query)}
                    className="input-field w-full pl-11"
                    placeholder={perms.therapist ? tr('Search clients by name') : tr('Search clients by name, phone or email')}
                  />
                </div>
                <button onClick={() => doSearch(query)} className="btn-primary py-2 px-6">
                  {tr('Search')}
                </button>
              </div>
            </div>

            {searching ? (
              <div className="flex justify-center py-12">
                <div className="w-10 h-10 border-4 border-zen-teal border-t-transparent rounded-full animate-spin" />
              </div>
            ) : clients.length === 0 ? (
              <div className="card text-center py-10">
                <FaUser className="mx-auto text-4xl text-zen-navy/20 mb-3" />
                <p className="text-zen-navy/50">{tr('No clients found')}</p>
              </div>
            ) : (
              <div className="grid gap-3">
                {clients.map((c) => (
                  <button key={c.id} onClick={() => loadRecord(c.id)}
                    className="card p-4 text-left hover:shadow-md transition-shadow flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-zen-teal/15 text-zen-teal flex items-center justify-center font-bold flex-shrink-0">
                      {(c.first_name?.[0] || c.email?.[0] || '?').toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-zen-navy truncate">{c.name || c.email}</p>
                      <p className="text-sm text-zen-navy/50 truncate">
                        {c.phone}{c.phone && c.email ? ' · ' : ''}{c.email}
                      </p>
                    </div>
                    <div className="text-right text-xs text-zen-navy/50 flex-shrink-0">
                      <p>{c.intake_count} {tr('Intake Forms')}</p>
                      <p>{c.soap_count} {tr('SOAP Notes')}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </>
        ) : recordLoading ? (
          <div className="flex justify-center py-12">
            <div className="w-10 h-10 border-4 border-zen-teal border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <>
            {/* Client header */}
            <div className="card mb-4">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <button onClick={() => { setRecord(null); doSearch(query) }}
                  className="btn-secondary py-2 px-4 self-start text-sm">
                  ← {tr('Back')}
                </button>
                <div className="flex items-center gap-3 flex-1">
                  <div className="w-14 h-14 rounded-full bg-zen-teal/15 text-zen-teal flex items-center justify-center text-xl font-bold">
                    {(record.client.first_name?.[0] || '?').toUpperCase()}
                  </div>
                  <div>
                    <h2 className="text-xl font-display font-bold text-zen-navy">{record.client.name}</h2>
                    <p className="text-sm text-zen-navy/50">
                      {record.client.phone}{record.client.phone && record.client.email ? ' · ' : ''}{record.client.email}
                    </p>
                  </div>
                </div>
                <button onClick={() => setShowSoapModal(true)}
                  className="btn-primary py-2 px-5 flex items-center gap-2 self-start">
                  <FaPlus /> {tr('Add SOAP Note')}
                </button>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex items-center gap-1 sm:gap-2 bg-white rounded-xl p-1 shadow-sm mb-4 overflow-x-auto">
              {[
                { id: 'intakes', icon: FaClipboardList, label: `${tr('Intake Forms')} (${record.intakes.length})` },
                { id: 'soap', icon: FaNotesMedical, label: `${tr('SOAP Notes')} (${record.soap_notes.length})` },
                { id: 'bookings', icon: FaUser, label: `${tr('Booking History')} (${record.bookings.length})` },
              ].map(({ id, icon: Icon, label }) => (
                <button key={id} onClick={() => setTab(id)}
                  className={`flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg transition-all whitespace-nowrap text-sm ${
                    tab === id ? 'bg-zen-teal text-white' : 'text-zen-navy hover:bg-zen-sand'
                  }`}>
                  <Icon className="text-xs" /> {label}
                </button>
              ))}
            </div>

            {/* Intakes */}
            {tab === 'intakes' && (
              <div className="grid gap-3">
                {record.intakes.length === 0 && (
                  <div className="card text-center py-8 text-zen-navy/50">{tr('No records found')}</div>
                )}
                {record.intakes.map((intake) => (
                  <div key={intake.id} className="card p-4">
                    <button className="w-full flex items-center justify-between gap-3 text-left"
                      onClick={() => setExpandedIntake(expandedIntake === intake.id ? null : intake.id)}>
                      <div>
                        <p className="font-semibold text-zen-navy">
                          {new Date(intake.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                        </p>
                        <p className="text-xs text-zen-navy/50">
                          {intake.therapist_name ? `${tr('Therapist')}: ${intake.therapist_name} · ` : ''}
                          {intake.consent_agreed ? `✓ ${tr('Signed')}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {intake.pdf_url && (
                          <button type="button"
                            onClick={(e) => { e.stopPropagation(); openIntakePdf(intake) }}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-sm font-medium transition-colors">
                            <FaFilePdf className="w-3 h-3" /> PDF
                          </button>
                        )}
                        <span className="text-zen-navy/30 text-sm">{expandedIntake === intake.id ? '▲' : '▼'}</span>
                      </div>
                    </button>
                    {expandedIntake === intake.id && (
                      <div className="mt-4 pt-4 border-t border-zen-sand grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
                        {intakeSummary(intake.data || {}).map(([label, value]) => (
                          <div key={label}>
                            <span className="text-zen-navy/50">{tr(label)}: </span>
                            <span className="text-zen-navy font-medium capitalize">{String(value)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* SOAP notes */}
            {tab === 'soap' && (
              <div className="grid gap-3">
                {record.soap_notes.length === 0 && (
                  <div className="card text-center py-8 text-zen-navy/50">{tr('No records found')}</div>
                )}
                {record.soap_notes.map((note) => (
                  <div key={note.id} className="card p-4">
                    <div className="flex items-center justify-between mb-3">
                      <p className="font-semibold text-zen-navy">
                        {new Date(note.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                      </p>
                      <p className="text-xs text-zen-navy/50">
                        {note.therapist_name || note.created_by_name || ''}
                      </p>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3 text-sm">
                      {[['S', 'Subjective', note.subjective], ['O', 'Objective', note.objective],
                        ['A', 'Assessment', note.assessment], ['P', 'Plan', note.plan]]
                        .filter(([, , v]) => v)
                        .map(([letter, label, value]) => (
                        <div key={letter} className="p-3 rounded-lg bg-zen-sage/10">
                          <p className="text-xs font-bold text-zen-teal mb-1">{tr(label)}</p>
                          <p className="text-zen-navy whitespace-pre-wrap">{zt(value)}</p>
                        </div>
                      ))}
                    </div>
                    {note.data && (note.data.areas_worked?.length || note.data.techniques?.length) ? (
                      <div className="mt-3 pt-3 border-t border-zen-sand/50 flex flex-wrap gap-x-6 gap-y-1 text-xs text-zen-navy/60">
                        {note.data.areas_worked?.length > 0 && (
                          <span><strong>{tr('Areas Worked')}:</strong> {trList(note.data.areas_worked)}</span>
                        )}
                        {note.data.techniques?.length > 0 && (
                          <span><strong>{tr('Techniques Used')}:</strong> {trList(note.data.techniques)}</span>
                        )}
                        {note.data.pressure && (
                          <span><strong>{tr('Pressure Applied')}:</strong> {tr(note.data.pressure)}</span>
                        )}
                        {note.data.client_response?.length > 0 && (
                          <span><strong>{tr('Client Response')}:</strong> {trList(note.data.client_response)}</span>
                        )}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}

            {/* Bookings */}
            {tab === 'bookings' && (
              <div className="card overflow-x-auto">
                {record.bookings.length === 0 ? (
                  <p className="text-zen-navy/50 text-center py-8">{tr('No records found')}</p>
                ) : (
                  <table className="w-full text-sm min-w-[480px]">
                    <thead>
                      <tr className="text-left text-zen-navy/50 border-b border-zen-sand">
                        <th className="py-2 pr-3 font-medium">{tr('Date')}</th>
                        <th className="py-2 pr-3 font-medium">{tr('Time')}</th>
                        <th className="py-2 pr-3 font-medium">{tr('Service')}</th>
                        <th className="py-2 pr-3 font-medium">{tr('Therapist')}</th>
                        <th className="py-2 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {record.bookings.map((b) => (
                        <tr key={b.id} className="border-b border-zen-sand/50">
                          <td className="py-2.5 pr-3 text-zen-navy">{b.date}</td>
                          <td className="py-2.5 pr-3 text-zen-navy/70">{b.start_time}</td>
                          <td className="py-2.5 pr-3 text-zen-navy/70">{b.service}</td>
                          <td className="py-2.5 pr-3 text-zen-navy/70">{b.therapist || '—'}</td>
                          <td className="py-2.5">
                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                              b.status === 'completed' ? 'bg-blue-100 text-blue-700'
                              : b.status === 'confirmed' ? 'bg-green-100 text-green-700'
                              : b.status === 'cancelled' ? 'bg-red-100 text-red-600'
                              : 'bg-yellow-100 text-yellow-700'
                            }`}>{tr(b.status)}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Add SOAP Note Modal */}
      {showSoapModal && record && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-2xl shadow-xl max-w-2xl w-full max-h-[92vh] overflow-y-auto"
          >
            <div className="p-4 sm:p-6 border-b border-zen-sand flex items-center justify-between sticky top-0 bg-white rounded-t-2xl z-10">
              <h2 className="text-lg sm:text-xl font-display font-bold text-zen-navy">
                {tr('New SOAP Note')} — {record.client.name}
              </h2>
              <button onClick={() => setShowSoapModal(false)} className="p-2 rounded-lg hover:bg-zen-sand transition-colors">
                <FaTimes />
              </button>
            </div>
            <form onSubmit={handleSaveSoap} className="p-4 sm:p-6 space-y-5">
              {/* Visual selections first — designed to minimize typing */}
              <div>
                <label className="block text-sm font-semibold text-zen-navy mb-2">{tr('Areas Worked')}</label>
                <ChipSelect options={BODY_AREAS} value={soap.areas_worked}
                  onChange={(v) => setSoap({ ...soap, areas_worked: v })} />
              </div>
              <div>
                <label className="block text-sm font-semibold text-zen-navy mb-2">{tr('Techniques Used')}</label>
                <ChipSelect options={TECHNIQUES} value={soap.techniques}
                  onChange={(v) => setSoap({ ...soap, techniques: v })} />
              </div>
              <div className="grid sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-semibold text-zen-navy mb-2">{tr('Pressure Applied')}</label>
                  <ChipSelect options={PRESSURES} value={soap.pressure} multi={false}
                    onChange={(v) => setSoap({ ...soap, pressure: v })} />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-zen-navy mb-2">{tr('Client Response')}</label>
                  <ChipSelect options={RESPONSES} value={soap.client_response}
                    onChange={(v) => setSoap({ ...soap, client_response: v })} />
                </div>
              </div>
              {[['subjective', 'Subjective'], ['objective', 'Objective'], ['assessment', 'Assessment'], ['plan', 'Plan']].map(([key, label]) => (
                <div key={key}>
                  <label className="block text-sm font-semibold text-zen-navy mb-2">{tr(label)}</label>
                  <textarea value={soap[key]} rows={2}
                    onChange={(e) => setSoap({ ...soap, [key]: e.target.value })}
                    className="input-field w-full" placeholder="Optional" />
                </div>
              ))}
              <div className="flex justify-end gap-3 pt-4 border-t border-zen-sand">
                <button type="button" onClick={() => setShowSoapModal(false)} className="btn-secondary py-2 px-6">
                  {tr('Cancel')}
                </button>
                <button type="submit" disabled={saving} className="btn-primary py-2 px-6 flex items-center gap-2">
                  {saving ? <><FaSpinner className="animate-spin" /> {tr('Saving...')}</> : <><FaCheck /> {tr('Save')}</>}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </StaffShell>
  )
}

export default AdminRecords
