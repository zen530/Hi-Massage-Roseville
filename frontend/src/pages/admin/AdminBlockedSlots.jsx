import { useState, useEffect } from 'react'
import { STORE } from '../../config/store'
import { Link, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { format } from 'date-fns'
import { FaCalendarAlt, FaClock, FaBan, FaSignOutAlt, FaPlus, FaTrash, FaBars, FaTimes, FaCalendarCheck, FaEnvelope } from 'react-icons/fa'
import toast from 'react-hot-toast'
import { api } from '../../api/client'
import { useAuthStore, rolePermissions } from '../../store/authStore'
import AdminNav from '../../components/AdminNav'
import { useT } from '../../i18n'

function AdminBlockedSlots() {
  const navigate = useNavigate()
  const { isAuthenticated, user, logout } = useAuthStore()
  const { tr } = useT()
  const perms = rolePermissions(user)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [blockedSlots, setBlockedSlots] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [formData, setFormData] = useState({
    date: format(new Date(), 'yyyy-MM-dd'),
    end_date: '',  // For date range
    start_time: '10:00',
    end_time: '18:00',
    reason: '',
    is_full_day: false,
    is_date_range: false,  // New field for date range
  })
  
  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/admin/login')
      return
    }
    fetchBlockedSlots()
  }, [isAuthenticated, navigate])
  
  const fetchBlockedSlots = async () => {
    try {
      const response = await api.getBlockedSlots()
      setBlockedSlots(response.data.results || response.data || [])
    } catch (error) {
      console.error('Error fetching blocked slots:', error)
    } finally {
      setLoading(false)
    }
  }
  
  const handleSubmit = async (e) => {
    e.preventDefault()
    try {
      const isFullDay = formData.is_full_day || formData.is_date_range
      const submitData = {
        date: formData.date,
        end_date: formData.is_date_range ? formData.end_date : null,
        start_time: isFullDay ? '10:00' : formData.start_time,
        end_time: isFullDay ? '21:00' : formData.end_time,
        reason: formData.reason || '',
        is_full_day: isFullDay,
        is_date_range: formData.is_date_range || false,
      }
      await api.createBlockedSlot(submitData)
      toast.success('Time slot blocked successfully')
      fetchBlockedSlots()
      setShowForm(false)
      setFormData({
        date: format(new Date(), 'yyyy-MM-dd'),
        end_date: '',
        start_time: '10:00',
        end_time: '18:00',
        reason: '',
        is_full_day: false,
        is_date_range: false,
      })
    } catch (error) {
      console.error('Block slot error:', error)
      const errorMessage = error.response?.data?.error || error.response?.data?.start_time?.[0] || error.response?.data?.end_time?.[0] || 'Failed to block time slot'
      toast.error(errorMessage)
    }
  }
  
  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this blocked slot?')) return
    
    try {
      await api.deleteBlockedSlot(id)
      toast.success('Blocked slot removed')
      fetchBlockedSlots()
    } catch (error) {
      toast.error('Failed to remove blocked slot')
    }
  }
  
  const handleLogout = () => {
    logout()
    navigate('/admin/login')
  }
  
  if (!isAuthenticated) return null
  if (!perms.blockedSlots) {
    navigate('/admin/schedule')
    return null
  }
  
  return (
    <div className="min-h-screen bg-zen-cream staff-portal">
      {/* Mobile Menu Button */}
      <button
        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        className="lg:hidden fixed top-4 left-4 z-50 p-2 bg-zen-navy text-white rounded-lg shadow-lg"
      >
        {mobileMenuOpen ? <FaTimes size={20} /> : <FaBars size={20} />}
      </button>

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden fixed inset-0 bg-black/50 z-40"
            />
            <motion.aside
              initial={{ x: -256 }}
              animate={{ x: 0 }}
              exit={{ x: -256 }}
              transition={{ type: 'tween', duration: 0.3 }}
              className="lg:hidden fixed left-0 top-0 bottom-0 w-64 bg-zen-navy text-white p-6 z-50 overflow-y-auto"
            >
              <div className="mb-10">
                <Link to="/" className="flex items-center gap-3" onClick={() => setMobileMenuOpen(false)}>
                  <div className="w-10 h-10 rounded-full gradient-sage flex items-center justify-center">
                    <svg className="w-6 h-6 text-zen-navy" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
                    </svg>
                  </div>
                  <div>
                    <h1 className="font-display font-bold">{STORE.name}</h1>
                    <p className="text-xs text-white/60">Admin Panel</p>
                  </div>
                </Link>
              </div>
              
              <AdminNav current="blockedSlots" onNavigate={() => setMobileMenuOpen(false)} />
              
              <div className="absolute bottom-6 left-6 right-6">
                <button
                  onClick={() => {
                    setMobileMenuOpen(false)
                    handleLogout()
                  }}
                  className="flex items-center gap-2 text-white/60 hover:text-white transition-colors text-sm"
                >
                  <FaSignOutAlt />
                  Sign Out
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Desktop Sidebar */}
      <aside className="fixed left-0 top-0 bottom-0 w-64 bg-zen-navy text-white p-6 hidden lg:block">
        <div className="mb-10">
          <Link to="/" className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full gradient-sage flex items-center justify-center">
              <svg className="w-6 h-6 text-zen-navy" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
              </svg>
            </div>
            <div>
              <h1 className="font-display font-bold">{STORE.name}</h1>
              <p className="text-xs text-white/60">Admin Panel</p>
            </div>
          </Link>
        </div>
        
        <AdminNav current="blockedSlots" onNavigate={() => setMobileMenuOpen(false)} />
        
        <div className="absolute bottom-6 left-6 right-6">
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 text-white/60 hover:text-white transition-colors text-sm"
          >
            <FaSignOutAlt />
            Sign Out
          </button>
        </div>
      </aside>
      
      {/* Main Content */}
      <main className="lg:ml-64 p-4 sm:p-6 lg:p-8">
        <div className="max-w-4xl">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-6 sm:mb-8 gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-display font-bold text-zen-navy">{tr('Blocked Slots')}</h1>
              <p className="text-sm sm:text-base text-zen-navy/60">{tr('Block time when the spa is unavailable')}</p>
            </div>
            <button
              onClick={() => setShowForm(true)}
              className="btn-primary flex items-center gap-2 text-sm sm:text-base px-4 py-2"
            >
              <FaPlus />
              {tr('Add Blocked Slot')}
            </button>
          </div>
          
          {/* Blocked Slots List */}
          <div className="card">
            {loading ? (
              <div className="flex justify-center py-8 sm:py-12">
                <div className="w-8 h-8 border-4 border-zen-teal border-t-transparent rounded-full animate-spin" />
              </div>
            ) : blockedSlots.length > 0 ? (
              <div className="space-y-3 sm:space-y-4">
                {blockedSlots.map((slot) => (
                  <div
                    key={slot.id}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-3 sm:p-4 bg-zen-cream rounded-xl gap-3 sm:gap-4"
                  >
                    <div className="flex items-center gap-3 sm:gap-4">
                      <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-red-100 flex items-center justify-center flex-shrink-0">
                        <FaBan className="text-red-500 text-sm sm:text-base" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-sm sm:text-base text-zen-navy">{slot.date}</p>
                        <p className="text-xs sm:text-sm text-zen-navy/60">
                          {slot.is_full_day 
                            ? 'Full Day' 
                            : `${slot.start_time} - ${slot.end_time}`}
                        </p>
                        {slot.reason && (
                          <p className="text-xs sm:text-sm text-zen-navy/50 mt-1">{slot.reason}</p>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => handleDelete(slot.id)}
                      className="p-2 rounded-lg hover:bg-red-100 text-red-500 transition-colors self-start sm:self-auto"
                    >
                      <FaTrash className="text-sm sm:text-base" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center text-zen-navy/60 py-12">
                No blocked slots. All times are available for booking.
              </p>
            )}
          </div>
        </div>
      </main>
      
      {/* Add Blocked Slot Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-2xl shadow-xl max-w-md w-full"
          >
            <div className="p-6 border-b border-zen-sand">
              <h2 className="text-xl font-display font-bold text-zen-navy">
                Block Time Slot
              </h2>
            </div>
            
            <form onSubmit={handleSubmit} className="p-6 space-y-6">
              {/* Block Type Selection */}
              <div className="flex gap-4 mb-4">
                <button
                  type="button"
                  onClick={() => setFormData({...formData, is_date_range: false, is_full_day: false})}
                  className={`flex-1 py-2 px-4 rounded-lg border-2 transition-all ${
                    !formData.is_date_range 
                      ? 'border-zen-teal bg-zen-teal/10 text-zen-teal' 
                      : 'border-zen-sand text-zen-navy/60'
                  }`}
                >
                  Single Day
                </button>
                <button
                  type="button"
                  onClick={() => setFormData({...formData, is_date_range: true, is_full_day: true})}
                  className={`flex-1 py-2 px-4 rounded-lg border-2 transition-all ${
                    formData.is_date_range 
                      ? 'border-zen-teal bg-zen-teal/10 text-zen-teal' 
                      : 'border-zen-sand text-zen-navy/60'
                  }`}
                >
                  Date Range
                </button>
              </div>

              {formData.is_date_range ? (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-zen-navy mb-2">
                      Start Date
                    </label>
                    <input
                      type="date"
                      required
                      value={formData.date}
                      onChange={(e) => setFormData({...formData, date: e.target.value})}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-zen-navy mb-2">
                      End Date
                    </label>
                    <input
                      type="date"
                      required
                      value={formData.end_date}
                      min={formData.date}
                      onChange={(e) => setFormData({...formData, end_date: e.target.value})}
                      className="input-field"
                    />
                  </div>
                </div>
              ) : (
                <>
                  <div>
                    <label className="block text-sm font-medium text-zen-navy mb-2">
                      Date
                    </label>
                    <input
                      type="date"
                      required
                      value={formData.date}
                      onChange={(e) => setFormData({...formData, date: e.target.value})}
                      className="input-field"
                    />
                  </div>
                  
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      id="is_full_day"
                      checked={formData.is_full_day}
                      onChange={(e) => setFormData({...formData, is_full_day: e.target.checked})}
                      className="w-5 h-5 rounded border-zen-sand text-zen-teal focus:ring-zen-teal"
                    />
                    <label htmlFor="is_full_day" className="text-zen-navy">
                      Block entire day
                    </label>
                  </div>
                  
                  {!formData.is_full_day && (
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-zen-navy mb-2">
                          Start Time
                        </label>
                        <input
                          type="time"
                          required
                          value={formData.start_time}
                          onChange={(e) => setFormData({...formData, start_time: e.target.value})}
                          className="input-field"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-zen-navy mb-2">
                          End Time
                        </label>
                        <input
                          type="time"
                          required
                          value={formData.end_time}
                          onChange={(e) => setFormData({...formData, end_time: e.target.value})}
                          className="input-field"
                        />
                      </div>
                    </div>
                  )}
                </>
              )}
              
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">
                  Reason (optional)
                </label>
                <input
                  type="text"
                  value={formData.reason}
                  onChange={(e) => setFormData({...formData, reason: e.target.value})}
                  className="input-field"
                  placeholder="e.g., Vacation, Personal time off"
                />
              </div>
              
              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="btn-secondary py-2 px-6"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary py-2 px-6">
                  {formData.is_date_range ? 'Block Date Range' : 'Block Slot'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  )
}

export default AdminBlockedSlots

