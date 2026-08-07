import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { format, addDays, subDays, addMonths, subMonths } from 'date-fns'
import { FaChevronLeft, FaChevronRight, FaCalendarDay, FaCalendarAlt, FaCalendarWeek, FaClock, FaUser, FaPhoneAlt, FaEnvelope, FaEdit, FaTimes, FaSpinner, FaBan, FaDollarSign, FaCheck, FaNotesMedical } from 'react-icons/fa'
import { useNavigate, Navigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { api } from '../../api/client'
import { useAuthStore, rolePermissions } from '../../store/authStore'
import StaffShell from '../../components/StaffShell'
import PaymentMethodPicker from '../../components/PaymentMethodPicker'
import { useT } from '../../i18n'
import { groupServicesByMenu } from '../../config/store'

const TIME_SLOTS = [
  '10:00', '10:30', '11:00', '11:30', '12:00', '12:30',
  '13:00', '13:30', '14:00', '14:30', '15:00', '15:30',
  '16:00', '16:30', '17:00', '17:30', '18:00', '18:30',
  '19:00', '19:30', '20:00', '20:30'
]

// Helper function to get current PST date
const getPSTDate = () => {
  const now = new Date()
  const pstString = now.toLocaleString('en-US', { timeZone: 'America/Los_Angeles' })
  return new Date(pstString)
}

// Helper function to get day of week in PST from a date string (YYYY-MM-DD)
const getPSTDayOfWeek = (dateString) => {
  if (!dateString || typeof dateString !== 'string') return 0
  // Parse the date string
  const [year, month, day] = dateString.split('-').map(Number)
  // Create a date string that represents noon in PST
  // PST is UTC-8, PDT is UTC-7, so noon PST = 20:00 UTC (winter) or 19:00 UTC (summer)
  // Use 20:00 UTC to be safe (works for both PST and PDT)
  const utcDate = new Date(Date.UTC(year, month - 1, day, 20, 0, 0))
  // Get the day of week in PST by formatting in PST timezone
  const pstDay = utcDate.toLocaleString('en-US', {
    timeZone: 'America/Los_Angeles',
    weekday: 'short'
  })
  // Map day names to numbers (0 = Sunday, 6 = Saturday)
  const dayMap = { 'Sun': 0, 'Mon': 1, 'Tue': 2, 'Wed': 3, 'Thu': 4, 'Fri': 5, 'Sat': 6 }
  return dayMap[pstDay] || 0
}

// Helper function to parse date string in PST timezone
const parsePSTDate = (dateString) => {
  // If dateString is in format "YYYY-MM-DD", parse it as PST date
  if (dateString && typeof dateString === 'string' && dateString.match(/^\d{4}-\d{2}-\d{2}$/)) {
    const [year, month, day] = dateString.split('-').map(Number)
    // Create UTC date at 20:00 UTC (noon PST) to avoid timezone edge cases
    const utcDate = new Date(Date.UTC(year, month - 1, day, 20, 0, 0))
    // Convert to PST string and parse back to get local representation
    const pstString = utcDate.toLocaleString('en-US', { timeZone: 'America/Los_Angeles' })
    return new Date(pstString)
  }
  // For other formats, parse normally
  return new Date(dateString)
}

function AdminSchedule() {
  const { isAuthenticated, user } = useAuthStore()
  const navigate = useNavigate()
  const { tr } = useT()
  const perms = rolePermissions(user)
  const [view, setView] = useState('day') // 'day', 'month', 'year'
  const [currentDate, setCurrentDate] = useState(getPSTDate())
  const [scheduleData, setScheduleData] = useState(null)
  const [loading, setLoading] = useState(true)
  // Therapist filter ('' = all). Therapist role is forced to their own
  // schedule server-side, so the filter chips only show for admin/marketer.
  const [therapistFilter, setTherapistFilter] = useState('')
  const [therapists, setTherapists] = useState([])
  const [editingBooking, setEditingBooking] = useState(null)
  const [modifyLoading, setModifyLoading] = useState(false)
  const [modifyForm, setModifyForm] = useState({
    date: '',
    start_time: '',
    service_id: '',
    customer_name: '',
    customer_phone: '',
    therapist_id: ''
  })
  const [showCompleteModal, setShowCompleteModal] = useState(false)
  const [completingBooking, setCompletingBooking] = useState(null)
  const [paymentAmount, setPaymentAmount] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('cash')
  const [services, setServices] = useState([])

  useEffect(() => {
    fetchSchedule()
  }, [view, currentDate, therapistFilter])

  useEffect(() => {
    api.getServices()
      .then((r) => setServices(r.data || []))
      .catch(() => {})
  }, [])

  const fetchSchedule = async () => {
    setLoading(true)
    try {
      let response
      if (view === 'day') {
        response = await api.getScheduleDay(format(currentDate, 'yyyy-MM-dd'), therapistFilter || undefined)
      } else if (view === 'month') {
        response = await api.getScheduleMonth(currentDate.getFullYear(), currentDate.getMonth() + 1, therapistFilter || undefined)
      } else {
        response = await api.getScheduleYear(currentDate.getFullYear(), therapistFilter || undefined)
      }
      setScheduleData(response.data)
      if (response.data.therapists) {
        setTherapists(response.data.therapists)
      }
    } catch (error) {
      console.error('Error fetching schedule:', error)
      toast.error('Failed to load schedule')
    } finally {
      setLoading(false)
    }
  }

  if (!isAuthenticated || !perms.schedule) {
    return <Navigate to="/admin-login" replace />
  }
  
  const navigatePrev = () => {
    if (view === 'day') setCurrentDate(subDays(currentDate, 1))
    else if (view === 'month') setCurrentDate(subMonths(currentDate, 1))
    else {
      // Create date in PST for year navigation
      const year = currentDate.getFullYear() - 1
      const utcDate = new Date(Date.UTC(year, 0, 1, 12, 0, 0))
      const pstString = utcDate.toLocaleString('en-US', { timeZone: 'America/Los_Angeles' })
      setCurrentDate(new Date(pstString))
    }
  }
  
  const navigateNext = () => {
    if (view === 'day') setCurrentDate(addDays(currentDate, 1))
    else if (view === 'month') setCurrentDate(addMonths(currentDate, 1))
    else {
      // Create date in PST for year navigation
      const year = currentDate.getFullYear() + 1
      const utcDate = new Date(Date.UTC(year, 0, 1, 12, 0, 0))
      const pstString = utcDate.toLocaleString('en-US', { timeZone: 'America/Los_Angeles' })
      setCurrentDate(new Date(pstString))
    }
  }
  
  const goToToday = () => setCurrentDate(getPSTDate())
  
  const handleModify = (booking) => {
    setEditingBooking(booking)
    setModifyForm({
      date: booking.date,
      start_time: booking.start_time?.substring(0, 5) || '',
      service_id: booking.service?.id || services[0]?.id || '',
      customer_name: booking.customer_name || '',
      customer_phone: booking.customer_phone || '',
      therapist_id: booking.therapist?.id || ''
    })
  }

  const handleViewRecord = async (booking) => {
    try {
      const response = await api.getClientByBooking(booking.reference)
      navigate(`/admin/records?client=${response.data.client_id}`)
    } catch (error) {
      toast.error('Could not find client record')
    }
  }
  
  const handleCancel = async (bookingId) => {
    if (!confirm('Are you sure you want to cancel this booking? This action cannot be undone.')) {
      return
    }
    
    try {
      await api.updateBookingStatus(bookingId, 'cancel')
      toast.success('Booking cancelled successfully')
      fetchSchedule()
    } catch (error) {
      console.error('Error cancelling booking:', error)
      toast.error('Failed to cancel booking')
    }
  }
  
  const handleSaveModify = async (e) => {
    e.preventDefault()
    setModifyLoading(true)
    
    try {
      await api.updateBooking(editingBooking.id, {
        date: modifyForm.date,
        start_time: modifyForm.start_time,
        service_id: modifyForm.service_id,
        customer_name: modifyForm.customer_name,
        customer_phone: modifyForm.customer_phone,
        ...(modifyForm.therapist_id ? { therapist_id: modifyForm.therapist_id } : {})
      })
      
      toast.success('Booking updated successfully! Original time slot is now available.')
      setEditingBooking(null)
      
      // If date changed, navigate to new date (in PST)
      if (modifyForm.date !== format(currentDate, 'yyyy-MM-dd')) {
        setCurrentDate(parsePSTDate(modifyForm.date))
      }
      
      fetchSchedule()
    } catch (error) {
      console.error('Error updating booking:', error)
      const errorMsg = error.response?.data?.error || 'Failed to update booking'
      toast.error(errorMsg)
    } finally {
      setModifyLoading(false)
    }
  }
  
  const handleCompleteClick = (booking) => {
    setCompletingBooking(booking)
    setPaymentAmount(booking.service?.price || '')
    setPaymentMethod('cash')
    setShowCompleteModal(true)
  }
  
  const handleCompleteBooking = async () => {
    if (!completingBooking) return
    if (!paymentAmount || isNaN(parseFloat(paymentAmount)) || parseFloat(paymentAmount) < 0) {
      toast.error('Please enter a valid payment amount')
      return
    }
    if (!paymentMethod) {
      toast.error('Please select a payment method')
      return
    }
    try {
      await api.completeBooking(completingBooking.id, parseFloat(paymentAmount), paymentMethod)
      toast.success(`Booking completed - $${parseFloat(paymentAmount).toFixed(2)} received (${paymentMethod})`)
      setShowCompleteModal(false)
      setCompletingBooking(null)
      setPaymentAmount('')
      setPaymentMethod('cash')
      fetchSchedule()
    } catch (error) {
      toast.error('Failed to complete booking')
    }
  }
  
  return (
    <StaffShell current="schedule">
      <div className="max-w-7xl mx-auto px-2 sm:px-4 lg:px-8 py-4 sm:py-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 sm:mb-8 gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-zen-navy">
              {perms.therapist ? tr('My Schedule') : tr('Schedule')}
            </h1>
            <p className="text-sm sm:text-base text-zen-navy/60">
              {perms.manageBookings ? tr('View and manage appointments') : tr('View your appointments')}
            </p>
          </div>
          
          {/* View Toggle */}
          <div className="flex items-center gap-1 sm:gap-2 bg-white rounded-xl p-1 shadow-sm overflow-x-auto">
            {[
              { id: 'day', icon: FaCalendarDay, label: 'Day' },
              { id: 'month', icon: FaCalendarAlt, label: 'Month' },
              { id: 'year', icon: FaCalendarWeek, label: 'Year' },
            ].map(({ id, icon: Icon, label }) => (
              <button
                key={id}
                onClick={() => setView(id)}
                className={`flex items-center gap-1 sm:gap-2 px-3 sm:px-4 py-2 rounded-lg transition-all whitespace-nowrap ${
                  view === id
                    ? 'bg-zen-teal text-white'
                    : 'text-zen-navy hover:bg-zen-sand'
                }`}
              >
                <Icon className="text-sm" />
                <span className="text-sm sm:text-base">{label}</span>
              </button>
            ))}
          </div>
        </div>
        
        {/* Therapist filter (admin/marketer with 2+ therapists) */}
        {!perms.therapist && therapists.length > 0 && (
          <div className="flex items-center gap-2 mb-4 overflow-x-auto pb-1">
            <button
              onClick={() => setTherapistFilter('')}
              className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all ${
                !therapistFilter ? 'bg-zen-navy text-white' : 'bg-white text-zen-navy hover:bg-zen-sand'
              }`}
            >
              {tr('All Therapists')}
            </button>
            {therapists.map((t) => (
              <button
                key={t.id}
                onClick={() => setTherapistFilter(String(t.id))}
                className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all ${
                  therapistFilter === String(t.id) ? 'text-white' : 'bg-white text-zen-navy hover:bg-zen-sand'
                }`}
                style={therapistFilter === String(t.id) ? { backgroundColor: t.color || '#00539C' } : {}}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: therapistFilter === String(t.id) ? 'white' : (t.color || '#00539C') }}
                />
                {t.name}{!t.is_active ? ` (${tr('Inactive')})` : ''}
              </button>
            ))}
          </div>
        )}

        {/* Navigation */}
        <div className="card mb-4 sm:mb-6">
          <div className="flex items-center justify-between">
            <button
              onClick={navigatePrev}
              className="p-2 sm:p-3 rounded-lg hover:bg-zen-sand transition-colors"
            >
              <FaChevronLeft className="text-zen-navy" />
            </button>
            
            <div className="text-center">
              <h2 className="text-base sm:text-xl font-semibold text-zen-navy">
                {view === 'day' && format(currentDate, 'EEE, MMM d, yyyy')}
                {view === 'month' && format(currentDate, 'MMMM yyyy')}
                {view === 'year' && format(currentDate, 'yyyy')}
              </h2>
              <button
                onClick={goToToday}
                className="text-xs sm:text-sm text-zen-teal hover:underline mt-1"
              >
                Go to Today
              </button>
            </div>
            
            <button
              onClick={navigateNext}
              className="p-2 sm:p-3 rounded-lg hover:bg-zen-sand transition-colors"
            >
              <FaChevronRight className="text-zen-navy" />
            </button>
          </div>
        </div>
        
        {/* Content */}
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-12 h-12 border-4 border-zen-teal border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <>
            {/* Day View */}
            {view === 'day' && scheduleData && (
              <DayView
                data={scheduleData}
                onCancel={handleCancel}
                onModify={handleModify}
                onComplete={handleCompleteClick}
                onViewRecord={handleViewRecord}
                canManage={perms.manageBookings}
                canViewRecords={perms.records}
                showTherapist={!perms.therapist}
                tr={tr}
              />
            )}
            
            {/* Month View */}
            {view === 'month' && scheduleData && (
              <MonthView data={scheduleData}               onDayClick={(date) => {
                setCurrentDate(parsePSTDate(date))
                setView('day')
              }} />
            )}
            
            {/* Year View */}
            {view === 'year' && scheduleData && (
              <YearView data={scheduleData}               onMonthClick={(month) => {
                // Create date in PST timezone
                const pstNow = getPSTDate()
                const year = pstNow.getFullYear()
                const utcDate = new Date(Date.UTC(year, month - 1, 1, 12, 0, 0))
                const pstString = utcDate.toLocaleString('en-US', { timeZone: 'America/Los_Angeles' })
                setCurrentDate(new Date(pstString))
                setView('month')
              }} />
            )}
          </>
        )}
      </div>
      
      {/* Modify Booking Modal */}
      {editingBooking && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-2xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto"
          >
            <div className="p-4 sm:p-6 border-b border-zen-sand">
              <div className="flex items-center justify-between">
                <h2 className="text-lg sm:text-xl font-display font-bold text-zen-navy">
                  Modify Appointment
                </h2>
                <button
                  onClick={() => setEditingBooking(null)}
                  className="p-2 rounded-lg hover:bg-zen-sand transition-colors"
                >
                  <FaTimes />
                </button>
              </div>
            </div>
            
            <form onSubmit={handleSaveModify} className="p-4 sm:p-6 space-y-4">
              {/* Current Booking Info */}
              <div className="bg-zen-sage/10 rounded-lg p-3 sm:p-4 text-sm">
                <p className="text-zen-navy/60 mb-1">Current: {editingBooking.customer_name}</p>
                <p className="text-zen-navy/60">
                  {editingBooking.date} at {editingBooking.start_time} - {editingBooking.end_time}
                </p>
              </div>
              
              {/* Service Selection */}
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">
                  Service
                </label>
                <select
                  value={modifyForm.service_id}
                  onChange={(e) => setModifyForm({...modifyForm, service_id: parseInt(e.target.value)})}
                  className="input-field w-full"
                >
                  {groupServicesByMenu(services).flatMap((section) =>
                    section.groups.flatMap((group) =>
                      group.items.map((service) => (
                        <option key={service.id} value={service.id}>
                          {section.title !== group.category ? `${group.category} · ` : ''}
                          {service.name} ({service.duration}min) - ${Number(service.price).toFixed(Number(service.price) % 1 === 0 ? 0 : 2)}
                        </option>
                      ))
                    )
                  )}
                </select>
              </div>
              
              {/* Date & Time */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">
                    New Date
                  </label>
                  <input
                    type="date"
                    value={modifyForm.date}
                    onChange={(e) => setModifyForm({...modifyForm, date: e.target.value})}
                    className="input-field w-full"
                    min={format(getPSTDate(), 'yyyy-MM-dd')}
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">
                    New Time
                  </label>
                  <select
                    value={modifyForm.start_time}
                    onChange={(e) => setModifyForm({...modifyForm, start_time: e.target.value})}
                    className="input-field w-full"
                    required
                  >
                    {TIME_SLOTS.map(time => (
                      <option key={time} value={time}>{time}</option>
                    ))}
                  </select>
                </div>
              </div>
              
              {/* Therapist */}
              {!perms.therapist && therapists.length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">
                    {tr('Therapist')}
                  </label>
                  <select
                    value={modifyForm.therapist_id}
                    onChange={(e) => setModifyForm({...modifyForm, therapist_id: e.target.value})}
                    className="input-field w-full"
                  >
                    <option value="">— {tr('Therapist')} —</option>
                    {therapists.map(t => (
                      <option key={t.id} value={t.id}>
                        {t.name}{!t.is_active ? ` (${tr('Inactive')})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Customer Info */}
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">
                  Customer Name
                </label>
                <input
                  type="text"
                  value={modifyForm.customer_name}
                  onChange={(e) => setModifyForm({...modifyForm, customer_name: e.target.value})}
                  className="input-field w-full"
                  placeholder="Customer name"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={modifyForm.customer_phone}
                  onChange={(e) => setModifyForm({...modifyForm, customer_phone: e.target.value})}
                  className="input-field w-full"
                  placeholder="(916) 879-3032"
                />
              </div>
              
              <div className="flex flex-col sm:flex-row justify-end gap-3 pt-4 border-t border-zen-sand">
                <button
                  type="button"
                  onClick={() => setEditingBooking(null)}
                  className="btn-secondary py-2 px-6 w-full sm:w-auto"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modifyLoading}
                  className="btn-primary py-2 px-6 w-full sm:w-auto flex items-center justify-center gap-2"
                >
                  {modifyLoading ? (
                    <>
                      <FaSpinner className="animate-spin" />
                      Saving...
                    </>
                  ) : (
                    'Save Changes'
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
      
      {/* Complete Booking with Payment Modal */}
      {showCompleteModal && completingBooking && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-2xl shadow-xl max-w-md w-full"
          >
            <div className="p-6 border-b border-zen-sand">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-display font-bold text-zen-navy">
                  Complete Booking
                </h2>
                <button
                  onClick={() => {
                    setShowCompleteModal(false)
                    setCompletingBooking(null)
                    setPaymentAmount('')
                    setPaymentMethod('cash')
                  }}
                  className="p-2 rounded-lg hover:bg-zen-sand transition-colors"
                >
                  <FaTimes />
                </button>
              </div>
            </div>
            
            <div className="p-6 space-y-4">
              <div className="bg-zen-sage/10 rounded-lg p-4 text-sm">
                <p className="font-semibold text-zen-navy">{completingBooking.customer_name || 'Guest'}</p>
                <p className="text-zen-navy/60">
                  {completingBooking.service?.name} • {completingBooking.date} at {completingBooking.start_time}
                </p>
                <p className="text-zen-navy/50 mt-1">
                  Service price: ${completingBooking.service?.price || '—'}
                </p>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">
                  <FaDollarSign className="inline mr-1" />
                  Payment Amount Received *
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zen-navy/60 font-semibold">$</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    className="input-field pl-8 text-lg font-semibold"
                    placeholder="0.00"
                    autoFocus
                  />
                </div>
              </div>

              <PaymentMethodPicker value={paymentMethod} onChange={setPaymentMethod} />
            </div>
            
            <div className="p-6 border-t border-zen-sand flex justify-end gap-3">
              <button
                onClick={() => {
                  setShowCompleteModal(false)
                  setCompletingBooking(null)
                  setPaymentAmount('')
                  setPaymentMethod('cash')
                }}
                className="btn-secondary py-2 px-6"
              >
                Cancel
              </button>
              <button
                onClick={handleCompleteBooking}
                className="bg-blue-600 hover:bg-blue-700 text-white py-2 px-6 rounded-lg flex items-center gap-2 transition-colors"
              >
                <FaCheck />
                Complete & Record Payment
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </StaffShell>
  )
}

function DayView({ data, onCancel, onModify, onComplete, onViewRecord, canManage = true, canViewRecords = false, showTherapist = false, tr = (s) => s }) {
  if (!data.is_open) {
    return (
      <div className="card text-center py-8 sm:py-12">
        <p className="text-lg sm:text-xl text-zen-navy/60">Closed on {data.day_name}</p>
        <p className="text-sm text-zen-navy/40 mt-2">Business hours: Mon-Sun, 10AM-9PM</p>
      </div>
    )
  }
  
  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <h3 className="font-semibold text-zen-navy">
            {data.total_bookings} Booking{data.total_bookings !== 1 ? 's' : ''}
          </h3>
          <div className="flex items-center gap-3 flex-wrap">
            {data.blocked_slots_count > 0 && (
              <span className="px-3 py-1 bg-red-100 text-red-700 rounded-full text-sm">
                {data.blocked_slots_count} Blocked
              </span>
            )}
            {data.business_hours && (
              <span className="text-zen-navy/50 text-sm">
                {data.business_hours.open} - {data.business_hours.close}
              </span>
            )}
          </div>
        </div>
      </div>
      
      <div className="grid gap-3">
        {data.schedule?.map((item, index) => (
          <motion.div
            key={`${item.type}-${item.start_time}-${index}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
            className={`card p-3 sm:p-4 ${
              item.type === 'booking' 
                ? 'border-l-4 border-l-zen-teal' 
                : item.type === 'blocked' 
                ? 'border-l-4 border-l-red-400 bg-red-50' 
                : 'bg-zen-sage/10 border-l-4 border-l-zen-sage/30'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-4">
              {/* Time Range */}
              <div className="flex-shrink-0 sm:w-32">
                <div className="font-semibold text-zen-navy">{item.start_display}</div>
                <div className="text-sm text-zen-navy/50">to {item.end_display}</div>
              </div>
              
              {/* Content */}
              {item.type === 'booking' && item.booking ? (
                <div className="flex-1">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <FaUser className="text-zen-teal" />
                      <span className="font-semibold text-zen-navy text-base sm:text-lg">
                        {item.booking.customer_name || 'Guest'}
                      </span>
                    </div>
                    <span className={`self-start sm:ml-auto px-3 py-1 rounded-full text-xs font-medium ${
                      item.booking.status === 'confirmed' 
                        ? 'bg-green-100 text-green-700' 
                        : item.booking.status === 'pending'
                        ? 'bg-yellow-100 text-yellow-700'
                        : 'bg-gray-100 text-gray-700'
                    }`}>
                      {item.booking.status}
                    </span>
                  </div>
                  <div className="text-sm text-zen-navy/60 space-y-1">
                    <p className="flex items-center gap-2">
                      <FaClock className="w-3 h-3 flex-shrink-0" />
                      <span className="truncate">{item.booking.service?.name} ({item.duration || item.booking.service?.duration}min)</span>
                    </p>
                    {showTherapist && item.booking.therapist && (
                      <p className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-full flex-shrink-0"
                          style={{ backgroundColor: item.booking.therapist.color || '#00539C' }}
                        />
                        <span className="truncate">
                          {tr('Therapist')}: {item.booking.therapist.name}
                          {!item.booking.therapist.is_active ? ` (${tr('Inactive')})` : ''}
                        </span>
                      </p>
                    )}
                    {item.booking.customer_phone && (
                      <p className="flex items-center gap-2">
                        <FaPhoneAlt className="w-3 h-3 flex-shrink-0" />
                        <a href={`tel:${item.booking.customer_phone}`} className="text-zen-teal hover:underline">
                          {item.booking.customer_phone}
                        </a>
                      </p>
                    )}
                    {item.booking.customer_email && (
                      <p className="flex items-center gap-2">
                        <FaEnvelope className="w-3 h-3 flex-shrink-0" />
                        <span className="truncate">{item.booking.customer_email}</span>
                      </p>
                    )}
                  </div>
                  
                  {/* Payment display for completed bookings */}
                  {item.booking.status === 'completed' && item.booking.payment_amount && (
                    <div className="flex items-center gap-2 mt-2 text-green-700">
                      <FaDollarSign className="w-3 h-3" />
                      <span className="font-semibold">${parseFloat(item.booking.payment_amount).toFixed(2)} paid</span>
                    </div>
                  )}
                  
                  {/* Action Buttons — booking management is admin-only;
                      therapists get a read-only view with client record access */}
                  {(canManage || canViewRecords) && (item.booking.status === 'confirmed' || item.booking.status === 'pending') && (
                    <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-zen-sand/50">
                      {canManage && (
                        <>
                          <button
                            onClick={() => onComplete(item.booking)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-100 hover:bg-blue-200 text-blue-700 text-sm font-medium transition-colors"
                          >
                            <FaDollarSign className="w-3 h-3" />
                            {tr('Complete')}
                          </button>
                          <button
                            onClick={() => onModify(item.booking)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zen-sage/20 hover:bg-zen-teal/20 text-sm font-medium transition-colors"
                          >
                            <FaEdit className="w-3 h-3" />
                            {tr('Modify')}
                          </button>
                          <button
                            onClick={() => onCancel(item.booking.id)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-100 hover:bg-red-200 text-red-700 text-sm font-medium transition-colors"
                          >
                            <FaTimes className="w-3 h-3" />
                            {tr('Cancel')}
                          </button>
                        </>
                      )}
                      {canViewRecords && (
                        <button
                          onClick={() => onViewRecord(item.booking)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-100 hover:bg-purple-200 text-purple-700 text-sm font-medium transition-colors"
                        >
                          <FaNotesMedical className="w-3 h-3" />
                          {tr('View Record')}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ) : item.type === 'blocked' ? (
                <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-2">
                  <div>
                    <span className="text-red-600 font-semibold">Blocked</span>
                    {item.reason && (
                      <p className="text-sm text-red-500/70 mt-1">{item.reason}</p>
                    )}
                  </div>
                  {item.is_full_day && (
                    <span className="self-start sm:ml-auto px-3 py-1 bg-red-200 text-red-700 rounded-full text-xs font-medium">
                      Full Day
                    </span>
                  )}
                </div>
              ) : (
                <div className="flex-1">
                  <span className="text-zen-sage font-medium">Available</span>
                </div>
              )}
            </div>
          </motion.div>
        ))}
        
        {(!data.schedule || data.schedule.length === 0) && (
          <div className="card text-center py-8">
            <p className="text-zen-navy/50">No schedule items for this day</p>
          </div>
        )}
      </div>
    </div>
  )
}

function MonthView({ data, onDayClick }) {
  return (
    <div className="card overflow-x-auto">
      <div className="min-w-[300px]">
        <div className="grid grid-cols-7 gap-1 mb-4">
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, i) => (
            <div key={i} className="text-center text-xs sm:text-sm font-medium text-zen-navy/50 py-2">
              <span className="hidden sm:inline">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][i]}</span>
              <span className="sm:hidden">{day}</span>
            </div>
          ))}
        </div>
        
        <div className="grid grid-cols-7 gap-1">
          {/* Empty cells for alignment - use PST day of week */}
          {data.days && data.days.length > 0 && 
            Array(getPSTDayOfWeek(data.days[0].date)).fill(null).map((_, i) => (
              <div key={`empty-${i}`} className="aspect-square" />
            ))
          }
          
          {data.days?.map((day) => (
            <motion.button
              key={day.date}
              whileHover={{ scale: 1.05 }}
              onClick={() => day.is_open && onDayClick(day.date)}
              disabled={!day.is_open}
              className={`aspect-square p-1 sm:p-2 rounded-lg transition-all flex flex-col items-center justify-center ${
                day.is_open
                  ? day.booking_count > 0
                    ? 'bg-zen-teal/20 text-zen-navy hover:bg-zen-teal/30 cursor-pointer'
                    : 'bg-zen-sage/20 text-zen-navy hover:bg-zen-sage/40 cursor-pointer'
                  : 'bg-gray-100 text-gray-400 cursor-not-allowed'
              }`}
            >
              <span className="text-sm sm:text-lg font-medium">{day.day}</span>
              {day.booking_count > 0 && (
                <span className="text-xs mt-0.5 sm:mt-1 px-1 sm:px-1.5 py-0.5 bg-zen-teal text-white rounded-full">
                  {day.booking_count}
                </span>
              )}
            </motion.button>
          ))}
        </div>
        
        <div className="mt-4 sm:mt-6 pt-4 border-t border-zen-sand flex flex-wrap items-center justify-center gap-3 sm:gap-6 text-xs sm:text-sm">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 sm:w-4 sm:h-4 rounded bg-zen-teal/20" />
            <span className="text-zen-navy/60">Has Bookings</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 sm:w-4 sm:h-4 rounded bg-zen-sage/20" />
            <span className="text-zen-navy/60">Open</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 sm:w-4 sm:h-4 rounded bg-gray-100" />
            <span className="text-zen-navy/60">Closed</span>
          </div>
        </div>
      </div>
    </div>
  )
}

function YearView({ data, onMonthClick }) {
  return (
    <div className="card">
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
        {data.months?.map((month) => (
          <motion.button
            key={month.month}
            whileHover={{ scale: 1.02 }}
            onClick={() => onMonthClick(month.month)}
            className="p-4 sm:p-6 rounded-xl bg-zen-sage/10 hover:bg-zen-sage/20 transition-all text-center"
          >
            <h3 className="font-semibold text-zen-navy text-base sm:text-lg mb-2">{month.short_name || month.name}</h3>
            <div className="text-2xl sm:text-3xl font-bold text-zen-teal">{month.booking_count}</div>
            <p className="text-xs text-zen-navy/50 mt-1">bookings</p>
          </motion.button>
        ))}
      </div>
      
      <div className="mt-4 sm:mt-6 pt-4 border-t border-zen-sand text-center">
        <p className="text-zen-navy/60 text-sm sm:text-base">
          Total Bookings in {data.year}: <span className="font-bold text-zen-teal text-lg sm:text-xl">{data.total_bookings}</span>
        </p>
      </div>
    </div>
  )
}

export default AdminSchedule
