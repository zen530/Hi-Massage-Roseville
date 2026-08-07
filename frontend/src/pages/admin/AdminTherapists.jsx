import { useState, useEffect } from 'react'
import { Navigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { FaPlus, FaEdit, FaTimes, FaKey, FaSpinner, FaUserFriends } from 'react-icons/fa'
import toast from 'react-hot-toast'
import { api } from '../../api/client'
import { useAuthStore, rolePermissions } from '../../store/authStore'
import StaffShell from '../../components/StaffShell'
import { useT } from '../../i18n'

const COLORS = ['#1387c0', '#f4520d', '#7C6FA8', '#5D8AC9', '#6FA87C', '#C95D8A', '#A8956F']

const WEEKDAYS = [
  { key: 'monday', label: 'Monday' },
  { key: 'tuesday', label: 'Tuesday' },
  { key: 'wednesday', label: 'Wednesday' },
  { key: 'thursday', label: 'Thursday' },
  { key: 'friday', label: 'Friday' },
  { key: 'saturday', label: 'Saturday' },
  { key: 'sunday', label: 'Sunday' },
]

const defaultWeeklySchedule = () =>
  Object.fromEntries(
    WEEKDAYS.map(({ key }) => [key, { enabled: true, start: '10:00', end: '21:00' }])
  )

const formatScheduleSummary = (schedule) => {
  if (!schedule) return ''
  const working = WEEKDAYS.filter(({ key }) => schedule[key]?.enabled)
  if (working.length === 0) return 'No working days'
  const dayLabels = working.map(({ key }) => key.slice(0, 3).charAt(0).toUpperCase() + key.slice(1, 3))
  const first = schedule[working[0].key]
  const sameHours = working.every(({ key }) =>
    schedule[key]?.start === first?.start && schedule[key]?.end === first?.end
  )
  const hours = sameHours && first ? `${first.start}–${first.end}` : 'varied hours'
  return `${dayLabels.join(', ')} · ${hours}`
}

const emptyForm = {
  name: '', title: 'Massage Therapist', bio: '', email: '', phone: '',
  color: COLORS[0], display_order: 0, is_active: true,
  weekly_schedule: defaultWeeklySchedule(),
}

function AdminTherapists() {
  const { isAuthenticated, user } = useAuthStore()
  const { tr } = useT()
  const perms = rolePermissions(user)
  const [therapists, setTherapists] = useState([])
  const [staff, setStaff] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [editing, setEditing] = useState(null) // null | 'new' | therapist object
  const [form, setForm] = useState(emptyForm)
  const [loginModal, setLoginModal] = useState(null) // therapist or {role:'marketer'}
  const [loginForm, setLoginForm] = useState({ email: '', phone: '', password: '' })
  const [editingFrontdesk, setEditingFrontdesk] = useState(null)
  const [frontdeskForm, setFrontdeskForm] = useState({
    first_name: '', last_name: '', email: '', password: '',
  })
  const [deactivateModal, setDeactivateModal] = useState(null)
  const [deactivateForm, setDeactivateForm] = useState({
    kind: 'permanent',
    start_date: '',
    end_date: '',
    start_time: '12:00',
    end_time: '13:00',
    reason: '',
  })

  useEffect(() => {
    if (isAuthenticated && perms.therapists) fetchData()
  }, [isAuthenticated])

  const fetchData = async () => {
    setLoading(true)
    try {
      const [tRes, sRes] = await Promise.all([api.getAdminTherapists(), api.getStaff()])
      setTherapists(tRes.data.results || tRes.data)
      setStaff(sRes.data.staff || [])
    } catch (error) {
      console.error(error)
      toast.error('Failed to load therapists')
    } finally {
      setLoading(false)
    }
  }

  if (!isAuthenticated || !perms.therapists) {
    return <Navigate to="/admin-login" replace />
  }

  const openEdit = (t) => {
    setEditing(t || 'new')
    setForm(t ? {
      name: t.name, title: t.title || '', bio: t.bio || '', email: t.email || '',
      phone: t.phone || '', color: t.color || COLORS[0],
      display_order: t.display_order || 0, is_active: t.is_active,
      weekly_schedule: { ...defaultWeeklySchedule(), ...(t.weekly_schedule || {}) },
    } : { ...emptyForm, display_order: therapists.length, weekly_schedule: defaultWeeklySchedule() })
  }

  const updateDaySchedule = (dayKey, patch) => {
    setForm((prev) => ({
      ...prev,
      weekly_schedule: {
        ...prev.weekly_schedule,
        [dayKey]: { ...prev.weekly_schedule[dayKey], ...patch },
      },
    }))
  }

  const handleSave = async (e) => {
    e.preventDefault()
    if (!form.name.trim()) { toast.error('Name is required'); return }
    setSaving(true)
    try {
      if (editing === 'new') {
        await api.createTherapist(form)
        toast.success('Therapist added')
      } else {
        await api.updateTherapist(editing.id, form)
        toast.success('Therapist updated')
      }
      setEditing(null)
      fetchData()
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to save therapist')
    } finally {
      setSaving(false)
    }
  }

  const openDeactivateModal = (t) => {
    setDeactivateModal(t)
    setDeactivateForm({
      kind: 'permanent',
      start_date: '',
      end_date: '',
      start_time: '12:00',
      end_time: '13:00',
      reason: '',
    })
  }

  const handleDeactivate = async (e) => {
    e.preventDefault()
    if (!deactivateModal) return
    setSaving(true)
    try {
      const payload = { kind: deactivateForm.kind, reason: deactivateForm.reason }
      if (deactivateForm.kind !== 'permanent') {
        payload.start_date = deactivateForm.start_date
        payload.end_date = deactivateForm.end_date || deactivateForm.start_date
        if (deactivateForm.kind === 'daily_time') {
          payload.start_time = deactivateForm.start_time
          payload.end_time = deactivateForm.end_time
        }
      }
      await api.deactivateTherapist(deactivateModal.id, payload)
      toast.success('Therapist availability updated')
      setDeactivateModal(null)
      fetchData()
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to update availability')
    } finally {
      setSaving(false)
    }
  }

  const handleReactivateTherapist = async (t) => {
    try {
      await api.reactivateTherapist(t.id)
      toast.success('Therapist reactivated for online booking')
      fetchData()
    } catch (error) {
      toast.error('Failed to reactivate therapist')
    }
  }

  const handleRemoveUnavailability = async (therapistId, ruleId) => {
    try {
      await api.removeTherapistUnavailability(therapistId, ruleId)
      toast.success('Scheduled block removed')
      fetchData()
    } catch (error) {
      toast.error('Failed to remove scheduled block')
    }
  }

  const formatUnavailability = (rule) => {
    const end = rule.end_date || rule.start_date
    if (rule.kind === 'date_range') {
      return rule.start_date === end
        ? `${rule.start_date} — day off`
        : `${rule.start_date} – ${end} — days off`
    }
    return `${rule.start_date}${end !== rule.start_date ? ` – ${end}` : ''} ${rule.start_time}–${rule.end_time}`
  }

  const accountFor = (t) => staff.find((s) => s.therapist_id === t.id)

  const handleCreateLogin = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      await api.createStaff({
        email: loginForm.email,
        phone: loginForm.phone,
        password: loginForm.password,
        role: loginModal.role || 'therapist',
        ...(loginModal.id ? { therapist_id: loginModal.id, first_name: loginModal.name } : {}),
      })
      toast.success('Login account created')
      setLoginModal(null)
      setLoginForm({ email: '', password: '' })
      fetchData()
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to create login')
    } finally {
      setSaving(false)
    }
  }

  const handleRemoveStaff = async (s) => {
    if (!confirm(`Remove staff access for ${s.email}?`)) return
    try {
      await api.removeStaff(s.id)
      toast.success('Staff access removed')
      fetchData()
    } catch (error) {
      toast.error('Failed to remove staff access')
    }
  }

  const staffRoleLabel = (role) => {
    if (role === 'marketer') return tr('Frontdesk')
    if (role === 'therapist') return tr('Therapist')
    return role
  }

  const frontdeskStaff = staff.filter((s) => s.role === 'marketer')
  const therapistStaff = staff.filter((s) => s.role === 'therapist')

  const openEditFrontdesk = (account) => {
    setEditingFrontdesk(account)
    setFrontdeskForm({
      first_name: account.first_name || '',
      last_name: account.last_name || '',
      email: account.email || '',
      password: '',
    })
  }

  const handleSaveFrontdesk = async (e) => {
    e.preventDefault()
    if (!editingFrontdesk) return
    setSaving(true)
    try {
      const payload = {
        first_name: frontdeskForm.first_name.trim(),
        last_name: frontdeskForm.last_name.trim(),
      }
      if (frontdeskForm.password) payload.password = frontdeskForm.password
      await api.updateStaff(editingFrontdesk.id, payload)
      toast.success('Frontdesk account updated')
      setEditingFrontdesk(null)
      setFrontdeskForm({ first_name: '', last_name: '', email: '', password: '' })
      fetchData()
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to update frontdesk account')
    } finally {
      setSaving(false)
    }
  }

  const toggleFrontdeskActive = async (account) => {
    try {
      await api.updateStaff(account.id, { is_active: !account.is_active })
      toast.success(account.is_active ? 'Frontdesk account deactivated' : 'Frontdesk account activated')
      fetchData()
    } catch (error) {
      toast.error('Failed to update frontdesk account')
    }
  }

  return (
    <StaffShell current="therapists">
      <div className="max-w-5xl mx-auto px-2 sm:px-4 lg:px-8 py-4 sm:py-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 sm:mb-8 gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-zen-navy">{tr('Manage Therapists')}</h1>
            <p className="text-sm sm:text-base text-zen-navy/60">{tr('Add and manage your team')}</p>
          </div>
          <button onClick={() => openEdit(null)} className="btn-primary py-2 px-5 flex items-center gap-2 self-start">
            <FaPlus /> {tr('Add Therapist')}
          </button>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-12 h-12 border-4 border-zen-teal border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <>
            <div className="grid gap-4 mb-10">
              {therapists.length === 0 && (
                <div className="card text-center py-10">
                  <FaUserFriends className="mx-auto text-4xl text-zen-navy/20 mb-3" />
                  <p className="text-zen-navy/50">{tr('No therapists yet')}</p>
                  <p className="text-zen-navy/40 text-sm mt-2">
                    Until a therapist is added, the booking flow works exactly as before (single therapist).
                  </p>
                </div>
              )}
              {therapists.map((t) => {
                const account = accountFor(t)
                return (
                  <div key={t.id} className={`card p-4 sm:p-5 ${!t.is_active ? 'opacity-60' : ''}`}>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                      <div
                        className="w-14 h-14 rounded-full flex items-center justify-center text-white text-xl font-bold flex-shrink-0"
                        style={{ backgroundColor: t.color || '#00539C' }}
                      >
                        {t.photo_url
                          ? <img src={t.photo_url} alt={t.name} className="w-14 h-14 rounded-full object-cover" />
                          : t.name?.[0]?.toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-semibold text-zen-navy text-lg">{t.name}</h3>
                          <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                            t.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                          }`}>
                            {t.is_active ? tr('Active') : tr('Inactive')}
                          </span>
                        </div>
                        <p className="text-sm text-zen-navy/60">{t.title}</p>
                        <p className="text-xs text-zen-teal/80 mt-1">
                          {tr('Online booking')}: {formatScheduleSummary(t.weekly_schedule)}
                        </p>
                        {account ? (
                          <p className="text-xs text-zen-navy/50 mt-1">
                            {tr('Login Account')}: {account.email}
                          </p>
                        ) : (
                          <p className="text-xs text-zen-navy/40 mt-1">{tr('Login Account')}: {tr('None')}</p>
                        )}
                        {(t.unavailabilities || []).length > 0 && (
                          <div className="mt-2 space-y-1">
                            {(t.unavailabilities || []).map((rule) => (
                              <div key={rule.id} className="flex items-center justify-between gap-2 text-xs text-amber-700 bg-amber-50 rounded-lg px-2 py-1">
                                <span>{formatUnavailability(rule)}{rule.reason ? ` · ${rule.reason}` : ''}</span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveUnavailability(t.id, rule.id)}
                                  className="text-red-600 hover:underline flex-shrink-0"
                                >
                                  {tr('Remove')}
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button onClick={() => openEdit(t)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zen-sage/20 hover:bg-zen-teal/20 text-sm font-medium transition-colors">
                          <FaEdit className="w-3 h-3" /> {tr('Edit')}
                        </button>
                        {!account && (
                          <button onClick={() => { setLoginModal(t); setLoginForm({ email: t.email || '', password: '' }) }}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-100 hover:bg-blue-200 text-blue-700 text-sm font-medium transition-colors">
                            <FaKey className="w-3 h-3" /> {tr('Create Login')}
                          </button>
                        )}
                        {t.is_active ? (
                          <button onClick={() => openDeactivateModal(t)}
                            className="px-3 py-1.5 rounded-lg text-sm font-medium transition-colors bg-red-100 hover:bg-red-200 text-red-700">
                            {tr('Deactivate')}
                          </button>
                        ) : (
                          <button onClick={() => handleReactivateTherapist(t)}
                            className="px-3 py-1.5 rounded-lg text-sm font-medium transition-colors bg-green-100 hover:bg-green-200 text-green-700">
                            {tr('Activate')}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="border-t border-zen-sand pt-10 mb-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                  <h2 className="text-xl sm:text-2xl font-display font-bold text-zen-navy">{tr('Manage Frontdesk')}</h2>
                  <p className="text-sm text-zen-navy/60">{tr('Add and manage frontdesk staff')}</p>
                </div>
                <button
                  onClick={() => { setLoginModal({ role: 'marketer' }); setLoginForm({ email: '', password: '' }) }}
                  className="btn-primary py-2 px-5 flex items-center gap-2 self-start"
                >
                  <FaPlus /> {tr('Add Frontdesk')}
                </button>
              </div>

              <div className="grid gap-4 mb-10">
                {frontdeskStaff.length === 0 && (
                  <div className="card text-center py-10">
                    <FaUserFriends className="mx-auto text-4xl text-zen-navy/20 mb-3" />
                    <p className="text-zen-navy/50">{tr('No frontdesk staff yet')}</p>
                  </div>
                )}
                {frontdeskStaff.map((account) => {
                  const displayName = [account.first_name, account.last_name].filter(Boolean).join(' ') || account.email
                  return (
                    <div key={account.id} className={`card p-4 sm:p-5 ${!account.is_active ? 'opacity-60' : ''}`}>
                      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                        <div className="w-14 h-14 rounded-full bg-zen-sage/30 flex items-center justify-center text-zen-navy text-xl font-bold flex-shrink-0">
                          {displayName[0]?.toUpperCase() || 'F'}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-semibold text-zen-navy text-lg">{displayName}</h3>
                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                              account.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                            }`}>
                              {account.is_active ? tr('Active') : tr('Inactive')}
                            </span>
                          </div>
                          <p className="text-sm text-zen-navy/60">{tr('Frontdesk')}</p>
                          <p className="text-xs text-zen-navy/50 mt-1">
                            {tr('Login Account')}: {account.email}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            onClick={() => openEditFrontdesk(account)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zen-sage/20 hover:bg-zen-teal/20 text-sm font-medium transition-colors"
                          >
                            <FaEdit className="w-3 h-3" /> {tr('Edit')}
                          </button>
                          <button
                            onClick={() => toggleFrontdeskActive(account)}
                            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                              account.is_active
                                ? 'bg-red-100 hover:bg-red-200 text-red-700'
                                : 'bg-green-100 hover:bg-green-200 text-green-700'
                            }`}
                          >
                            {account.is_active ? tr('Deactivate') : tr('Activate')}
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Therapist login accounts */}
            <div className="card">
              <div className="mb-4">
                <h2 className="font-display font-bold text-zen-navy text-lg">{tr('Staff Accounts')}</h2>
              </div>
              {therapistStaff.length === 0 ? (
                <p className="text-zen-navy/50 text-sm py-4 text-center">{tr('No staff accounts yet')}</p>
              ) : (
                <div className="divide-y divide-zen-sand">
                  {therapistStaff.map((s) => (
                    <div key={s.id} className="py-3 flex flex-col sm:flex-row sm:items-center gap-2">
                      <div className="flex-1">
                        <p className="font-medium text-zen-navy">{s.email}</p>
                        <p className="text-xs text-zen-navy/50">
                          {staffRoleLabel(s.role)}{s.therapist_name ? ` — ${s.therapist_name}` : ''}
                        </p>
                      </div>
                      <button onClick={() => handleRemoveStaff(s)}
                        className="self-start px-3 py-1.5 rounded-lg bg-red-100 hover:bg-red-200 text-red-700 text-sm font-medium transition-colors">
                        {tr('Remove Access')}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Add/Edit Therapist Modal */}
      {editing && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-2xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto"
          >
            <div className="p-4 sm:p-6 border-b border-zen-sand flex items-center justify-between">
              <h2 className="text-lg sm:text-xl font-display font-bold text-zen-navy">
                {editing === 'new' ? tr('Add Therapist') : tr('Edit Therapist')}
              </h2>
              <button onClick={() => setEditing(null)} className="p-2 rounded-lg hover:bg-zen-sand transition-colors">
                <FaTimes />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-4 sm:p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Name')} *</label>
                  <input type="text" required value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="input-field w-full" placeholder="Tina" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Title')}</label>
                  <input type="text" value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="input-field w-full" placeholder="Massage Therapist" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Bio')}</label>
                <textarea value={form.bio} rows={3}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  className="input-field w-full" placeholder="Specialties, experience..." />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Email')}</label>
                  <input type="email" value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="input-field w-full" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Phone')}</label>
                  <input type="tel" value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="input-field w-full" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Color')}</label>
                  <div className="flex gap-2 flex-wrap">
                    {COLORS.map((c) => (
                      <button key={c} type="button" onClick={() => setForm({ ...form, color: c })}
                        className={`w-8 h-8 rounded-full transition-transform ${form.color === c ? 'ring-2 ring-offset-2 ring-zen-navy scale-110' : ''}`}
                        style={{ backgroundColor: c }} />
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Display Order')}</label>
                  <input type="number" min="0" value={form.display_order}
                    onChange={(e) => setForm({ ...form, display_order: parseInt(e.target.value) || 0 })}
                    className="input-field w-full" />
                </div>
              </div>
              <div className="border-t border-zen-sand pt-4">
                <h3 className="text-sm font-semibold text-zen-navy mb-1">{tr('Weekly Working Hours')}</h3>
                <p className="text-xs text-zen-navy/50 mb-4">
                  {tr('Set which days and hours clients can book this therapist online.')}
                </p>
                <div className="space-y-2">
                  {WEEKDAYS.map(({ key, label }) => {
                    const day = form.weekly_schedule?.[key] || { enabled: false, start: '10:00', end: '21:00' }
                    return (
                      <div key={key} className="flex flex-wrap items-center gap-2 sm:gap-3 py-1.5">
                        <label className="flex items-center gap-2 min-w-[120px] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={!!day.enabled}
                            onChange={(e) => updateDaySchedule(key, { enabled: e.target.checked })}
                            className="rounded border-zen-sand text-zen-teal focus:ring-zen-teal"
                          />
                          <span className="text-sm text-zen-navy">{tr(label)}</span>
                        </label>
                        {day.enabled ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="time"
                              required
                              value={day.start}
                              onChange={(e) => updateDaySchedule(key, { start: e.target.value })}
                              className="input-field !py-2 !px-3 text-sm w-[118px]"
                            />
                            <span className="text-zen-navy/40">–</span>
                            <input
                              type="time"
                              required
                              value={day.end}
                              onChange={(e) => updateDaySchedule(key, { end: e.target.value })}
                              className="input-field !py-2 !px-3 text-sm w-[118px]"
                            />
                          </div>
                        ) : (
                          <span className="text-xs text-zen-navy/40">{tr('Off day')}</span>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-zen-sand">
                <button type="button" onClick={() => setEditing(null)} className="btn-secondary py-2 px-6">
                  {tr('Cancel')}
                </button>
                <button type="submit" disabled={saving} className="btn-primary py-2 px-6 flex items-center gap-2">
                  {saving ? <><FaSpinner className="animate-spin" /> {tr('Saving...')}</> : tr('Save')}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Create Login Modal */}
      {loginModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-2xl shadow-xl max-w-md w-full"
          >
            <div className="p-6 border-b border-zen-sand flex items-center justify-between">
              <h2 className="text-xl font-display font-bold text-zen-navy">
                {loginModal.role === 'marketer' ? tr('Add Frontdesk Login') : `${tr('Create Login')} — ${loginModal.name}`}
              </h2>
              <button onClick={() => setLoginModal(null)} className="p-2 rounded-lg hover:bg-zen-sand transition-colors">
                <FaTimes />
              </button>
            </div>
            <form onSubmit={handleCreateLogin} className="p-6 space-y-4">
              <p className="text-sm text-zen-navy/60">
                {loginModal.role === 'marketer'
                  ? tr('Frontdesk staff can view the schedule and CRM, but not financials or blocked slots.')
                  : tr('Therapists can view their own schedule (read-only) and client records. Phone numbers are masked for privacy.')}
              </p>
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Email')} *</label>
                <input type="email" required value={loginForm.email}
                  onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
                  className="input-field w-full" />
              </div>
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Phone')} (Optional)</label>
                <input type="tel" value={loginForm.phone}
                  onChange={(e) => setLoginForm({ ...loginForm, phone: e.target.value })}
                  className="input-field w-full" placeholder="(916) 555-0123" />
                <p className="text-xs text-zen-navy/50 mt-1">{tr('Staff can sign in with this phone number and password.')}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Password')} * (min 8 characters)</label>
                <input type="password" required minLength={8} value={loginForm.password}
                  onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                  className="input-field w-full" />
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-zen-sand">
                <button type="button" onClick={() => setLoginModal(null)} className="btn-secondary py-2 px-6">
                  {tr('Cancel')}
                </button>
                <button type="submit" disabled={saving} className="btn-primary py-2 px-6 flex items-center gap-2">
                  {saving ? <><FaSpinner className="animate-spin" /> {tr('Saving...')}</> : tr('Create Login')}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Edit Frontdesk Modal */}
      {editingFrontdesk && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-2xl shadow-xl max-w-md w-full"
          >
            <div className="p-6 border-b border-zen-sand flex items-center justify-between">
              <h2 className="text-xl font-display font-bold text-zen-navy">{tr('Edit Frontdesk')}</h2>
              <button onClick={() => setEditingFrontdesk(null)} className="p-2 rounded-lg hover:bg-zen-sand transition-colors">
                <FaTimes />
              </button>
            </div>
            <form onSubmit={handleSaveFrontdesk} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Email')}</label>
                <input type="email" value={frontdeskForm.email} disabled className="input-field w-full bg-zen-sand/40" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Name')}</label>
                  <input
                    type="text"
                    value={frontdeskForm.first_name}
                    onChange={(e) => setFrontdeskForm({ ...frontdeskForm, first_name: e.target.value })}
                    className="input-field w-full"
                    placeholder="Sarah"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Last Name')}</label>
                  <input
                    type="text"
                    value={frontdeskForm.last_name}
                    onChange={(e) => setFrontdeskForm({ ...frontdeskForm, last_name: e.target.value })}
                    className="input-field w-full"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">
                  {tr('Password')} ({tr('optional')})
                </label>
                <input
                  type="password"
                  minLength={8}
                  value={frontdeskForm.password}
                  onChange={(e) => setFrontdeskForm({ ...frontdeskForm, password: e.target.value })}
                  className="input-field w-full"
                  placeholder="Leave blank to keep current"
                />
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-zen-sand">
                <button type="button" onClick={() => setEditingFrontdesk(null)} className="btn-secondary py-2 px-6">
                  {tr('Cancel')}
                </button>
                <button type="submit" disabled={saving} className="btn-primary py-2 px-6 flex items-center gap-2">
                  {saving ? <><FaSpinner className="animate-spin" /> {tr('Saving...')}</> : tr('Save')}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
      {/* Deactivate Therapist Modal */}
      {deactivateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-2xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto"
          >
            <div className="p-6 border-b border-zen-sand flex items-center justify-between">
              <h2 className="text-xl font-display font-bold text-zen-navy">
                {tr('Deactivate')} — {deactivateModal.name}
              </h2>
              <button onClick={() => setDeactivateModal(null)} className="p-2 rounded-lg hover:bg-zen-sand transition-colors">
                <FaTimes />
              </button>
            </div>
            <form onSubmit={handleDeactivate} className="p-6 space-y-4">
              <p className="text-sm text-zen-navy/60">
                Existing appointments stay on the schedule and in bookings. This only controls whether clients can book this therapist online.
              </p>
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Type')}</label>
                <select
                  value={deactivateForm.kind}
                  onChange={(e) => setDeactivateForm({ ...deactivateForm, kind: e.target.value })}
                  className="input-field w-full"
                >
                  <option value="permanent">{tr('Permanent')}</option>
                  <option value="date_range">{tr('Date Range (full days)')}</option>
                  <option value="daily_time">{tr('Daily Time Range')}</option>
                </select>
              </div>
              {deactivateForm.kind !== 'permanent' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Start Date')}</label>
                    <input type="date" required value={deactivateForm.start_date}
                      onChange={(e) => setDeactivateForm({ ...deactivateForm, start_date: e.target.value })}
                      className="input-field w-full" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-zen-navy mb-2">{tr('End Date')}</label>
                    <input type="date" value={deactivateForm.end_date}
                      onChange={(e) => setDeactivateForm({ ...deactivateForm, end_date: e.target.value })}
                      className="input-field w-full" placeholder={tr('Same as start if blank')} />
                  </div>
                </div>
              )}
              {deactivateForm.kind === 'daily_time' && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-zen-navy mb-2">{tr('From')}</label>
                    <input type="time" required value={deactivateForm.start_time}
                      onChange={(e) => setDeactivateForm({ ...deactivateForm, start_time: e.target.value })}
                      className="input-field w-full" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-zen-navy mb-2">{tr('To')}</label>
                    <input type="time" required value={deactivateForm.end_time}
                      onChange={(e) => setDeactivateForm({ ...deactivateForm, end_time: e.target.value })}
                      className="input-field w-full" />
                  </div>
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">{tr('Reason')} ({tr('optional')})</label>
                <input type="text" value={deactivateForm.reason}
                  onChange={(e) => setDeactivateForm({ ...deactivateForm, reason: e.target.value })}
                  className="input-field w-full" placeholder="Vacation, training, etc." />
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-zen-sand">
                <button type="button" onClick={() => setDeactivateModal(null)} className="btn-secondary py-2 px-6">
                  {tr('Cancel')}
                </button>
                <button type="submit" disabled={saving} className="btn-primary py-2 px-6 flex items-center gap-2">
                  {saving ? <><FaSpinner className="animate-spin" /> {tr('Saving...')}</> : tr('Save')}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </StaffShell>
  )
}

export default AdminTherapists
