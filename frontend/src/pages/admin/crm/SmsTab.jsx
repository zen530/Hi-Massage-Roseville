// Text-message marketing tab for the CRM (admin + frontdesk).
import { STORE } from '../../../config/store'
// Workflow: pick recipients -> write message -> confirm -> batched send
// with live progress. Admin additionally manages the TextBee gateway
// (API key / device — swappable per store for SaaS deployments),
// test sends and the opt-out list.
import { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import {
  FaSms, FaSearch, FaPaperPlane, FaCheckCircle, FaTimesCircle, FaTimes,
  FaCog, FaSpinner, FaPhone, FaShieldAlt, FaHistory, FaBan, FaPlug, FaCheck
} from 'react-icons/fa'
import toast from 'react-hot-toast'
import { api } from '../../../api/client'

const SEGMENT = 160
const MAX_LEN = 640

const segmentInfo = (text) => {
  const len = text.length
  return { len, segments: len === 0 ? 0 : Math.ceil(len / SEGMENT) }
}

function SmsTab({ customers, isAdmin, initialSelected = [] }) {
  // recipients: customer ids (only customers with phones are selectable)
  const [selected, setSelected] = useState(initialSelected)
  const [search, setSearch] = useState('')
  const [message, setMessage] = useState('')
  const [showConfirm, setShowConfirm] = useState(false)
  const [campaign, setCampaign] = useState(null) // running/last campaign status
  const [status, setStatus] = useState(null)     // gateway status
  const [logs, setLogs] = useState([])
  const [showSettings, setShowSettings] = useState(false)
  const [settings, setSettings] = useState(null)
  const [savingSettings, setSavingSettings] = useState(false)
  const [testPhone, setTestPhone] = useState('')
  const [testing, setTesting] = useState(false)
  const [optOuts, setOptOuts] = useState([])
  const [newOptOut, setNewOptOut] = useState('')
  const [checkingDevice, setCheckingDevice] = useState(false)
  const pollRef = useRef(null)
  const lastClickedIndexRef = useRef(null)

  const withPhone = customers.filter((c) => c.phone && c.phone.replace(/\D/g, '').length >= 10)
  const filtered = withPhone.filter((c) =>
    `${c.first_name} ${c.last_name}`.toLowerCase().includes(search.toLowerCase()) ||
    (c.email || '').toLowerCase().includes(search.toLowerCase()) ||
    (c.phone || '').includes(search)
  )

  useEffect(() => {
    refreshStatus()
    refreshLogs()
    return () => pollRef.current && clearInterval(pollRef.current)
  }, [])

  const refreshStatus = async () => {
    try {
      const r = await api.getSmsStatus()
      setStatus(r.data)
    } catch { /* non-fatal */ }
  }

  const refreshLogs = async () => {
    try {
      const r = await api.getSmsLogs()
      setLogs(r.data.logs || [])
    } catch { /* non-fatal */ }
  }

  const toggle = (id, index, event) => {
    if (event?.shiftKey && lastClickedIndexRef.current !== null) {
      const start = Math.min(lastClickedIndexRef.current, index)
      const end = Math.max(lastClickedIndexRef.current, index)
      const rangeIds = filtered.slice(start, end + 1).map((c) => c.id)
      setSelected((prev) => [...new Set([...prev, ...rangeIds])])
    } else {
      const checked = event.target.checked
      setSelected((prev) =>
        checked ? [...new Set([...prev, id])] : prev.filter((x) => x !== id)
      )
    }
    lastClickedIndexRef.current = index
  }

  const toggleAll = () =>
    setSelected(selected.length === filtered.length ? [] : filtered.map((c) => c.id))

  const recipients = withPhone.filter((c) => selected.includes(c.id))
  const { len, segments } = segmentInfo(message)

  const startSend = async () => {
    setShowConfirm(false)
    try {
      const r = await api.startSmsCampaign(recipients.map((c) => c.phone), message.trim())
      const id = r.data.campaign_id
      setCampaign({ campaign_id: id, status: 'running', total: r.data.total, sent: 0, failed: 0, skipped: r.data.skipped })
      pollRef.current = setInterval(async () => {
        try {
          const s = await api.getSmsCampaignStatus(id)
          setCampaign(s.data)
          if (s.data.status === 'completed' || s.data.status === 'failed') {
            clearInterval(pollRef.current)
            refreshLogs(); refreshStatus()
            if (s.data.status === 'completed') {
              toast.success(`Campaign finished: ${s.data.sent} sent${s.data.failed ? `, ${s.data.failed} failed` : ''}`)
              setMessage(''); setSelected([])
            } else {
              toast.error(`Campaign failed: ${s.data.error || 'unknown error'}`)
            }
          }
        } catch { /* keep polling */ }
      }, 2000)
    } catch (e) {
      toast.error(e.response?.data?.error || 'Failed to start campaign')
    }
  }

  // ----- settings (admin only) -----
  const openSettings = async () => {
    try {
      const [s, o] = await Promise.all([api.getSmsSettings(), api.getSmsOptOuts()])
      setSettings({ ...s.data, api_key: s.data.api_key_preview })
      setOptOuts(o.data.opt_outs || [])
      setShowSettings(true)
    } catch (e) {
      toast.error('Failed to load SMS settings')
    }
  }

  const saveSettings = async (e) => {
    e.preventDefault()
    setSavingSettings(true)
    try {
      const r = await api.updateSmsSettings(settings)
      setSettings({ ...r.data, api_key: r.data.api_key_preview })
      toast.success('SMS settings saved')
      refreshStatus()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save settings')
    } finally {
      setSavingSettings(false)
    }
  }

  const sendTest = async () => {
    if (!testPhone.trim()) { toast.error('Enter a phone number for the test'); return }
    setTesting(true)
    try {
      const r = await api.sendSmsTest(testPhone.trim())
      toast.success(`Test message sent to ${r.data.recipient}`)
      refreshLogs()
    } catch (e) {
      toast.error(e.response?.data?.error || 'Test send failed')
    } finally {
      setTesting(false)
    }
  }

  const checkDevice = async () => {
    setCheckingDevice(true)
    try {
      const r = await api.getSmsStatus(true)
      setStatus(r.data)
      if (r.data.device_online) toast.success(`Device connected${r.data.device_name ? ` (${r.data.device_name})` : ''}`)
      else toast.error(r.data.device_error || 'Device is offline or unreachable')
    } catch {
      toast.error('Device check failed')
    } finally {
      setCheckingDevice(false)
    }
  }

  const addOptOut = async () => {
    if (!newOptOut.trim()) return
    try {
      await api.addSmsOptOut(newOptOut.trim())
      setNewOptOut('')
      const o = await api.getSmsOptOuts()
      setOptOuts(o.data.opt_outs || [])
      toast.success('Number opted out')
    } catch (e) {
      toast.error(e.response?.data?.error || 'Failed to add opt-out')
    }
  }

  const removeOptOut = async (phone) => {
    try {
      await api.removeSmsOptOut(phone)
      setOptOuts((prev) => prev.filter((o) => o.phone !== phone))
    } catch {
      toast.error('Failed to remove opt-out')
    }
  }

  const running = campaign && (campaign.status === 'running' || campaign.status === 'pending')

  return (
    <div className="space-y-6">
      {/* Gateway status bar */}
      <div className="card flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex items-center gap-3 flex-1">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
            status?.configured ? 'gradient-teal' : 'bg-yellow-100'
          }`}>
            <FaSms className={status?.configured ? 'text-white' : 'text-yellow-600'} />
          </div>
          <div>
            <p className="font-semibold text-zen-navy">
              {status?.configured
                ? `Text messaging ready${status.sender_phone ? ` — from ${status.sender_phone}` : ''}`
                : 'Text messaging not set up yet'}
            </p>
            <p className="text-xs text-zen-navy/50">
              {status?.configured
                ? `${status.sent_today || 0} of ${status.daily_campaign_limit} daily campaign messages used`
                : isAdmin ? 'Open SMS Settings to connect your TextBee account' : 'Ask an admin to connect the TextBee account'}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          {status?.configured && (
            <button onClick={checkDevice} disabled={checkingDevice}
              className="btn-secondary py-2 px-4 flex items-center gap-2 text-sm">
              {checkingDevice ? <FaSpinner className="animate-spin" /> : <FaPlug />}
              Check Device
            </button>
          )}
          {isAdmin && (
            <button onClick={openSettings}
              className="btn-secondary py-2 px-4 flex items-center gap-2 text-sm">
              <FaCog /> SMS Settings
            </button>
          )}
        </div>
      </div>

      {/* Campaign progress */}
      {campaign && (
        <div className="card">
          <div className="flex items-center justify-between mb-2">
            <p className="font-semibold text-zen-navy flex items-center gap-2">
              {running ? <FaSpinner className="animate-spin text-zen-teal" /> :
                campaign.status === 'completed' ? <FaCheckCircle className="text-green-600" /> :
                <FaTimesCircle className="text-red-500" />}
              Campaign {campaign.status}
            </p>
            <p className="text-sm text-zen-navy/60">
              {campaign.sent + campaign.failed} / {campaign.total}
              {campaign.skipped ? ` (${campaign.skipped} skipped)` : ''}
            </p>
          </div>
          <div className="h-3 bg-zen-sand/60 rounded-full overflow-hidden">
            <div className="h-full gradient-teal rounded-full transition-all"
              style={{ width: `${campaign.total ? ((campaign.sent + campaign.failed) / campaign.total) * 100 : 0}%` }} />
          </div>
          {campaign.failed > 0 && (
            <p className="text-xs text-red-500 mt-2">{campaign.failed} message(s) failed — see history below</p>
          )}
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Step 1: recipients */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display font-bold text-zen-navy">
              1. Recipients <span className="text-zen-teal">({selected.length} selected)</span>
            </h3>
            <button onClick={toggleAll} className="text-sm text-zen-teal hover:underline">
              {selected.length === filtered.length && filtered.length > 0 ? 'Clear All' : `Select All (${filtered.length})`}
            </button>
          </div>
          <div className="relative mb-3">
            <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-zen-navy/30 text-sm" />
            <input value={search} onChange={(e) => setSearch(e.target.value)}
              className="input-field w-full pl-9 py-2 text-sm"
              placeholder="Search customers with phone numbers..." />
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-zen-sand/50 -mx-2">
            {filtered.length === 0 && (
              <p className="text-sm text-zen-navy/50 text-center py-6">No customers with phone numbers found</p>
            )}
            {filtered.map((c, index) => (
              <label key={c.id} className="flex items-center gap-3 px-2 py-2.5 cursor-pointer hover:bg-zen-sand/30 rounded-lg">
                <input type="checkbox" checked={selected.includes(c.id)}
                  onChange={(e) => toggle(c.id, index, e)}
                  className="w-4 h-4 accent-zen-teal shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-zen-navy truncate">
                    {`${c.first_name} ${c.last_name}`.trim() || c.email || 'Guest'}
                  </p>
                  <p className="text-xs text-zen-navy/50 flex items-center gap-1"><FaPhone className="text-[10px]" /> {c.phone}</p>
                </div>
                {c.booking_count > 0 && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-zen-teal/10 text-zen-teal">
                    {c.booking_count} bookings
                  </span>
                )}
              </label>
            ))}
          </div>
        </div>

        {/* Step 2: message */}
        <div className="card flex flex-col">
          <h3 className="font-display font-bold text-zen-navy mb-4">2. Message</h3>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value.slice(0, MAX_LEN))}
            rows={6}
            className="input-field w-full flex-1"
            placeholder={`e.g. ${STORE.name}: Enjoy $10 off any 90-minute session this week! Book at ${STORE.bookingUrl}. Reply STOP to opt out.`}
          />
          <div className="flex items-center justify-between mt-2 text-xs text-zen-navy/50">
            <span>{len}/{MAX_LEN} characters · {segments} SMS segment{segments === 1 ? '' : 's'}</span>
            {!/stop/i.test(message) && message.length > 0 && (
              <button onClick={() => setMessage((m) => `${m.trim()} Reply STOP to opt out.`)}
                className="text-zen-teal hover:underline">+ add opt-out text</button>
            )}
          </div>
          <div className="mt-3 p-3 rounded-xl bg-yellow-50 border border-yellow-200 text-xs text-yellow-800 flex gap-2">
            <FaShieldAlt className="mt-0.5 flex-shrink-0" />
            <span>
              Messages go out in small batches with pauses to protect your number from
              carrier spam filters. Marketing texts should include your business name and
              an opt-out option.
            </span>
          </div>
          <button
            onClick={() => {
              if (!status?.configured) { toast.error('SMS is not set up yet'); return }
              if (recipients.length === 0) { toast.error('Select at least one recipient'); return }
              if (!message.trim()) { toast.error('Write a message first'); return }
              setShowConfirm(true)
            }}
            disabled={running}
            className="btn-primary py-3 px-6 mt-4 flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <FaPaperPlane />
            {running ? 'Sending...' : `Send to ${recipients.length} recipient${recipients.length === 1 ? '' : 's'}`}
          </button>
        </div>
      </div>

      {/* History */}
      <div className="card overflow-x-auto">
        <h3 className="font-display font-bold text-zen-navy mb-4 flex items-center gap-2">
          <FaHistory className="text-zen-teal" /> Recent Messages
        </h3>
        {logs.length === 0 ? (
          <p className="text-sm text-zen-navy/50 text-center py-6">No messages sent yet</p>
        ) : (
          <table className="w-full text-sm min-w-[560px]">
            <thead>
              <tr className="text-left text-zen-navy/50 border-b border-zen-sand">
                <th className="py-2 pr-3 font-medium">Time</th>
                <th className="py-2 pr-3 font-medium">To</th>
                <th className="py-2 pr-3 font-medium">Type</th>
                <th className="py-2 pr-3 font-medium">Message</th>
                <th className="py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {logs.slice(0, 30).map((l) => (
                <tr key={l.id} className="border-b border-zen-sand/50 align-top">
                  <td className="py-2 pr-3 text-zen-navy/60 whitespace-nowrap">
                    {new Date(l.created_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                  </td>
                  <td className="py-2 pr-3 text-zen-navy whitespace-nowrap">{l.recipient}</td>
                  <td className="py-2 pr-3">
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-zen-sage/20 text-zen-navy whitespace-nowrap">
                      {l.category.replace(/_/g, ' ')}
                    </span>
                  </td>
                  <td className="py-2 pr-3 text-zen-navy/70 max-w-[260px]">
                    <span className="line-clamp-2">{l.message}</span>
                  </td>
                  <td className="py-2">
                    {l.success
                      ? <FaCheckCircle className="text-green-600" />
                      : <span className="text-red-500 text-xs" title={l.error}>failed</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Confirm modal */}
      {showConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-2xl shadow-xl max-w-md w-full">
            <div className="p-6 border-b border-zen-sand flex items-center justify-between">
              <h2 className="text-xl font-display font-bold text-zen-navy">Confirm Group Text</h2>
              <button onClick={() => setShowConfirm(false)} className="p-2 rounded-lg hover:bg-zen-sand"><FaTimes /></button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-sm text-zen-navy/70">
                Send to <strong>{recipients.length}</strong> recipient{recipients.length === 1 ? '' : 's'} ({segments} segment{segments === 1 ? '' : 's'} each):
              </p>
              <div className="p-4 rounded-xl bg-zen-sage/10 text-sm text-zen-navy whitespace-pre-wrap">{message}</div>
              {!/stop/i.test(message) && (
                <p className="text-xs text-yellow-700 bg-yellow-50 border border-yellow-200 rounded-lg p-2">
                  Tip: marketing texts should offer an opt-out (e.g. "Reply STOP to opt out").
                </p>
              )}
            </div>
            <div className="p-6 border-t border-zen-sand flex justify-end gap-3">
              <button onClick={() => setShowConfirm(false)} className="btn-secondary py-2 px-6">Cancel</button>
              <button onClick={startSend} className="btn-primary py-2 px-6 flex items-center gap-2">
                <FaPaperPlane /> Send Now
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Settings modal (admin) */}
      {showSettings && settings && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-2xl shadow-xl max-w-2xl w-full max-h-[92vh] overflow-y-auto">
            <div className="p-6 border-b border-zen-sand flex items-center justify-between sticky top-0 bg-white rounded-t-2xl z-10">
              <h2 className="text-xl font-display font-bold text-zen-navy">SMS Settings — TextBee Gateway</h2>
              <button onClick={() => setShowSettings(false)} className="p-2 rounded-lg hover:bg-zen-sand"><FaTimes /></button>
            </div>
            <form onSubmit={saveSettings} className="p-6 space-y-5">
              <p className="text-sm text-zen-navy/60">
                Connect any TextBee account: create an API key and register a device at{' '}
                <a href="https://textbee.dev" target="_blank" rel="noopener noreferrer" className="text-zen-teal hover:underline">textbee.dev</a>,
                then paste them here. Each store deployment can use its own account and number.
              </p>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-1.5">Account Label</label>
                  <input value={settings.label || ''} onChange={(e) => setSettings({ ...settings, label: e.target.value })}
                    className="input-field w-full" placeholder={`e.g. ${STORE.name} ${STORE.city}`} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-1.5">Sender Phone (display)</label>
                  <input value={settings.sender_phone || ''} onChange={(e) => setSettings({ ...settings, sender_phone: e.target.value })}
                    className="input-field w-full" placeholder="(916) 879-3032" />
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-1.5">TextBee API Key *</label>
                  <input value={settings.api_key || ''} onChange={(e) => setSettings({ ...settings, api_key: e.target.value })}
                    className="input-field w-full font-mono text-sm" placeholder="paste API key" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-1.5">Device ID *</label>
                  <input value={settings.device_id || ''} onChange={(e) => setSettings({ ...settings, device_id: e.target.value })}
                    className="input-field w-full font-mono text-sm" placeholder="from textbee.dev dashboard" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <label className="flex items-center gap-2 text-sm text-zen-navy">
                  <input type="checkbox" checked={!!settings.send_booking_sms}
                    onChange={(e) => setSettings({ ...settings, send_booking_sms: e.target.checked })}
                    className="w-4 h-4 accent-zen-teal" />
                  Text guests about bookings
                </label>
                <label className="flex items-center gap-2 text-sm text-zen-navy">
                  <input type="checkbox" checked={!!settings.notify_therapist}
                    onChange={(e) => setSettings({ ...settings, notify_therapist: e.target.checked })}
                    className="w-4 h-4 accent-zen-teal" />
                  Copy new bookings to therapist
                </label>
              </div>
              <div className="grid grid-cols-3 gap-4">
                {[['batch_size', 'Batch size'], ['batch_delay_seconds', 'Batch delay (sec)'], ['daily_campaign_limit', 'Daily limit']].map(([k, label]) => (
                  <div key={k}>
                    <label className="block text-sm font-medium text-zen-navy mb-1.5">{label}</label>
                    <input type="number" min={k === 'batch_size' ? 1 : 0} value={settings[k] ?? ''}
                      onChange={(e) => setSettings({ ...settings, [k]: e.target.value })}
                      className="input-field w-full" />
                  </div>
                ))}
              </div>
              <div className="flex justify-end">
                <button type="submit" disabled={savingSettings} className="btn-primary py-2 px-6 flex items-center gap-2">
                  {savingSettings ? <FaSpinner className="animate-spin" /> : <FaCheck />} Save Settings
                </button>
              </div>

              {/* Test send */}
              <div className="pt-4 border-t border-zen-sand">
                <label className="block text-sm font-medium text-zen-navy mb-1.5">Send a test message</label>
                <div className="flex gap-2">
                  <input value={testPhone} onChange={(e) => setTestPhone(e.target.value)}
                    className="input-field flex-1" placeholder="(408) 621-8525" />
                  <button type="button" onClick={sendTest} disabled={testing}
                    className="btn-secondary py-2 px-4 flex items-center gap-2">
                    {testing ? <FaSpinner className="animate-spin" /> : <FaPaperPlane />} Test
                  </button>
                </div>
              </div>

              {/* Opt-outs */}
              <div className="pt-4 border-t border-zen-sand">
                <label className="block text-sm font-medium text-zen-navy mb-1.5 flex items-center gap-2">
                  <FaBan className="text-red-400" /> Opted-out numbers (never texted by campaigns)
                </label>
                <div className="flex gap-2 mb-3">
                  <input value={newOptOut} onChange={(e) => setNewOptOut(e.target.value)}
                    className="input-field flex-1" placeholder="Add number to opt-out list" />
                  <button type="button" onClick={addOptOut} className="btn-secondary py-2 px-4">Add</button>
                </div>
                {optOuts.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {optOuts.map((o) => (
                      <span key={o.phone} className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 text-red-600 text-xs">
                        {o.phone}
                        <button type="button" onClick={() => removeOptOut(o.phone)} className="hover:text-red-800"><FaTimes /></button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  )
}

export default SmsTab
