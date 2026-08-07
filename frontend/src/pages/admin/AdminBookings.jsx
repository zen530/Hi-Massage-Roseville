import { useState, useEffect } from 'react'
import { useNavigate, Navigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { format } from 'date-fns'
import { FaCheck, FaTimes, FaEye, FaPlus, FaDollarSign, FaChevronLeft, FaChevronRight, FaTrash } from 'react-icons/fa'
import toast from 'react-hot-toast'
import { api } from '../../api/client'
import { useAuthStore, rolePermissions } from '../../store/authStore'
import { groupServicesByMenu } from '../../config/store'
import StaffShell from '../../components/StaffShell'
import PaymentMethodPicker from '../../components/PaymentMethodPicker'
import { useT } from '../../i18n'

function AdminBookings() {
  const navigate = useNavigate()
  const { user, isAuthenticated } = useAuthStore()
  const { tr } = useT()
  const perms = rolePermissions(user)
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [selectedBooking, setSelectedBooking] = useState(null)
  const [showAddForm, setShowAddForm] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalCount, setTotalCount] = useState(0)
  const [showCompleteModal, setShowCompleteModal] = useState(false)
  const [completingBooking, setCompletingBooking] = useState(null)
  const [paymentAmount, setPaymentAmount] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('cash')
  const [therapists, setTherapists] = useState([])
  const [services, setServices] = useState([])
  const [newBooking, setNewBooking] = useState({
    service_id: '',
    therapist_id: '',
    date: format(new Date(), 'yyyy-MM-dd'),
    start_time: '10:00',
    guest_first_name: '',
    guest_last_name: '',
    guest_email: '',
    guest_phone: '',
    notes: '',
  })
  
  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/admin/login')
      return
    }
    fetchBookings()
    api.getAdminTherapists()
      .then((r) => setTherapists(r.data.results || r.data))
      .catch(() => {})
    api.getServices()
      .then((r) => {
        const list = r.data || []
        setServices(list)
        if (list.length && !newBooking.service_id) {
          setNewBooking((prev) => ({ ...prev, service_id: String(list[0].id) }))
        }
      })
      .catch(() => {})
  }, [isAuthenticated, navigate])
  
  const fetchBookings = async (page = currentPage) => {
    try {
      const params = { page }
      if (filter !== 'all') params.status = filter
      const response = await api.getBookings(params)
      const data = response.data
      if (data.results) {
        setBookings(data.results)
        setTotalCount(data.count || 0)
        setTotalPages(Math.ceil((data.count || 0) / 20))
      } else {
        setBookings(Array.isArray(data) ? data : [])
        setTotalCount(Array.isArray(data) ? data.length : 0)
        setTotalPages(1)
      }
    } catch (error) {
      console.error('Error fetching bookings:', error)
    } finally {
      setLoading(false)
    }
  }
  
  useEffect(() => {
    setCurrentPage(1)
    fetchBookings(1)
  }, [filter])
  
  const handlePageChange = (page) => {
    setCurrentPage(page)
    fetchBookings(page)
  }
  
  const handleStatusChange = async (bookingId, action) => {
    try {
      await api.updateBookingStatus(bookingId, action)
      toast.success(`Booking ${action}d successfully`)
      fetchBookings()
      setSelectedBooking(null)
    } catch (error) {
      toast.error('Failed to update booking')
    }
  }

  const handleDelete = async (bookingId) => {
    if (!window.confirm(tr('Delete this booking permanently?'))) return
    try {
      await api.deleteBooking(bookingId)
      toast.success(tr('Booking deleted'))
      fetchBookings()
      setSelectedBooking(null)
    } catch (error) {
      toast.error(tr('Failed to delete booking'))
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
      fetchBookings()
      setSelectedBooking(null)
    } catch (error) {
      toast.error('Failed to complete booking')
    }
  }
  
  const handleAddBooking = async (e) => {
    e.preventDefault()
    
    if (!newBooking.guest_first_name || !newBooking.guest_phone) {
      toast.error('Please fill in customer name and phone')
      return
    }
    
    try {
      const service = services.find((s) => s.id === parseInt(newBooking.service_id, 10))
      if (!service) {
        toast.error('Please select a service')
        return
      }
      const [hours, mins] = newBooking.start_time.split(':').map(Number)
      const startMins = hours * 60 + mins
      const endMins = startMins + service.duration
      const endHours = Math.floor(endMins / 60)
      const endMinsRemainder = endMins % 60
      const endTime = `${String(endHours).padStart(2, '0')}:${String(endMinsRemainder).padStart(2, '0')}`
      
      const payload = {
        ...newBooking,
        end_time: endTime,
        status: 'confirmed',
      }
      if (!payload.therapist_id) delete payload.therapist_id
      await api.adminCreateBooking(payload)
      
      toast.success('Booking created successfully!')
      setShowAddForm(false)
      setNewBooking({
        service_id: services[0] ? String(services[0].id) : '',
        therapist_id: '',
        date: format(new Date(), 'yyyy-MM-dd'),
        start_time: '10:00',
        guest_first_name: '',
        guest_last_name: '',
        guest_email: '',
        guest_phone: '',
        notes: '',
      })
      fetchBookings()
    } catch (error) {
      console.error('Error creating booking:', error)
      toast.error(error.response?.data?.error || 'Failed to create booking')
    }
  }
  
  if (!isAuthenticated) return null
  if (!perms.bookings) {
    return <Navigate to="/admin/schedule" replace />
  }
  
  return (
    <StaffShell current="bookings">
      <main className="p-4 sm:p-6 lg:p-8">
        <div className="max-w-6xl">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-6 sm:mb-8 gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-display font-bold text-zen-navy">{tr('Bookings')}</h1>
              <p className="text-sm sm:text-base text-zen-navy/60">{tr('Manage all appointments')}</p>
            </div>
            <button
              onClick={() => setShowAddForm(true)}
              className="btn-primary flex items-center gap-2"
            >
              <FaPlus />
              {tr('Add Booking')}
            </button>
          </div>
          
          {/* Filters */}
          <div className="flex gap-2 sm:gap-3 mb-4 sm:mb-6 overflow-x-auto pb-2">
            {['all', 'pending', 'confirmed', 'completed', 'cancelled'].map((status) => (
              <button
                key={status}
                onClick={() => setFilter(status)}
                className={`px-3 sm:px-4 py-2 rounded-full text-xs sm:text-sm font-medium transition-all whitespace-nowrap ${
                  filter === status
                    ? 'bg-zen-teal text-white'
                    : 'bg-white text-zen-navy hover:bg-zen-sand'
                }`}
              >
                {status === 'all' ? tr('All') : tr(status)}
              </button>
            ))}
          </div>
          
          {/* Bookings Table */}
          <div className="card">
            {loading ? (
              <div className="flex justify-center py-8 sm:py-12">
                <div className="w-8 h-8 border-4 border-zen-teal border-t-transparent rounded-full animate-spin" />
              </div>
            ) : bookings.length > 0 ? (
              <>
                <div className="text-sm text-zen-navy/60 mb-3">
                  Showing {bookings.length} of {totalCount} bookings (Page {currentPage} of {totalPages})
                </div>
                <div className="overflow-x-auto -mx-4 sm:mx-0">
                  <table className="w-full min-w-[900px]">
                    <thead>
                      <tr className="border-b border-zen-sand">
                        <th className="text-left py-2 sm:py-3 px-2 sm:px-4 text-xs sm:text-sm text-zen-navy/60 font-medium">Reference</th>
                        <th className="text-left py-2 sm:py-3 px-2 sm:px-4 text-xs sm:text-sm text-zen-navy/60 font-medium">Customer</th>
                        <th className="text-left py-2 sm:py-3 px-2 sm:px-4 text-xs sm:text-sm text-zen-navy/60 font-medium">Contact</th>
                        <th className="text-left py-2 sm:py-3 px-2 sm:px-4 text-xs sm:text-sm text-zen-navy/60 font-medium">Service</th>
                        <th className="text-left py-2 sm:py-3 px-2 sm:px-4 text-xs sm:text-sm text-zen-navy/60 font-medium">Therapist</th>
                        <th className="text-left py-2 sm:py-3 px-2 sm:px-4 text-xs sm:text-sm text-zen-navy/60 font-medium">Date & Time</th>
                        <th className="text-left py-2 sm:py-3 px-2 sm:px-4 text-xs sm:text-sm text-zen-navy/60 font-medium">Status</th>
                        <th className="text-left py-2 sm:py-3 px-2 sm:px-4 text-xs sm:text-sm text-zen-navy/60 font-medium">Paid</th>
                        <th className="text-left py-2 sm:py-3 px-2 sm:px-4 text-xs sm:text-sm text-zen-navy/60 font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bookings.map((booking) => (
                        <tr key={booking.id} className="border-b border-zen-sand/50 hover:bg-zen-cream/50">
                          <td className="py-3 sm:py-4 px-2 sm:px-4 font-mono text-xs sm:text-sm text-zen-teal">{booking.reference}</td>
                          <td className="py-3 sm:py-4 px-2 sm:px-4 text-xs sm:text-base text-zen-navy">{booking.customer_name}</td>
                          <td className="py-3 sm:py-4 px-2 sm:px-4">
                            <div className="text-xs sm:text-sm text-zen-navy">{booking.customer_email}</div>
                            {booking.customer_phone && (
                              <div className="text-xs text-zen-navy/60">{booking.customer_phone}</div>
                            )}
                          </td>
                          <td className="py-3 sm:py-4 px-2 sm:px-4 text-xs sm:text-base text-zen-navy">{booking.service?.name}</td>
                          <td className="py-3 sm:py-4 px-2 sm:px-4 text-xs sm:text-base text-zen-navy/70">
                            {booking.therapist?.name || '—'}
                            {booking.therapist && !booking.therapist.is_active && (
                              <span className="block text-xs text-zen-navy/40">Inactive</span>
                            )}
                          </td>
                          <td className="py-3 sm:py-4 px-2 sm:px-4 text-xs sm:text-base text-zen-navy/70">
                            <div>{booking.date}</div>
                            <div className="text-xs sm:text-sm">{booking.start_time} - {booking.end_time}</div>
                          </td>
                          <td className="py-3 sm:py-4 px-2 sm:px-4">
                            <span className={`px-2 sm:px-3 py-1 rounded-full text-xs font-medium ${
                              booking.status === 'confirmed' ? 'bg-green-100 text-green-700' :
                              booking.status === 'pending' ? 'bg-yellow-100 text-yellow-700' :
                              booking.status === 'cancelled' ? 'bg-red-100 text-red-700' :
                              booking.status === 'completed' ? 'bg-blue-100 text-blue-700' :
                              'bg-gray-100 text-gray-700'
                            }`}>
                              {booking.status}
                            </span>
                          </td>
                          <td className="py-3 sm:py-4 px-2 sm:px-4">
                            {booking.payment_amount ? (
                              <span className="text-green-700 font-semibold text-sm">
                                ${parseFloat(booking.payment_amount).toFixed(2)}
                              </span>
                            ) : (
                              <span className="text-zen-navy/30 text-xs">—</span>
                            )}
                          </td>
                          <td className="py-4 px-4">
                            <div className="flex gap-1">
                              <button
                                onClick={() => setSelectedBooking(booking)}
                                className="p-2 rounded-lg bg-zen-sand hover:bg-zen-sage/30 text-zen-navy transition-colors"
                                title="View Details"
                              >
                                <FaEye />
                              </button>
                              {booking.status === 'pending' && (
                                <button
                                  onClick={() => handleStatusChange(booking.id, 'confirm')}
                                  className="p-2 rounded-lg bg-green-100 hover:bg-green-200 text-green-700 transition-colors"
                                  title="Confirm"
                                >
                                  <FaCheck />
                                </button>
                              )}
                              {(booking.status === 'pending' || booking.status === 'confirmed') && (
                                <>
                                  <button
                                    onClick={() => handleCompleteClick(booking)}
                                    className="p-2 rounded-lg bg-blue-100 hover:bg-blue-200 text-blue-700 transition-colors"
                                    title="Complete with Payment"
                                  >
                                    <FaDollarSign />
                                  </button>
                                  <button
                                    onClick={() => handleStatusChange(booking.id, 'cancel')}
                                    className="p-2 rounded-lg bg-red-100 hover:bg-red-200 text-red-700 transition-colors"
                                    title={tr('Cancel')}
                                  >
                                    <FaTimes />
                                  </button>
                                  <button
                                    onClick={() => handleDelete(booking.id)}
                                    className="p-2 rounded-lg bg-red-100 hover:bg-red-200 text-red-700 transition-colors"
                                    title={tr('Delete')}
                                  >
                                    <FaTrash />
                                  </button>
                                </>
                              )}
                              {booking.status === 'cancelled' && perms.manageBookings && (
                                <button
                                  onClick={() => handleDelete(booking.id)}
                                  className="p-2 rounded-lg bg-red-100 hover:bg-red-200 text-red-700 transition-colors"
                                  title={tr('Delete')}
                                >
                                  <FaTrash />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                
                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-center gap-2 mt-6 pt-4 border-t border-zen-sand">
                    <button
                      onClick={() => handlePageChange(currentPage - 1)}
                      disabled={currentPage <= 1}
                      className="p-2 rounded-lg bg-zen-sand hover:bg-zen-sage/30 text-zen-navy transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      <FaChevronLeft />
                    </button>
                    {Array.from({ length: totalPages }, (_, i) => i + 1)
                      .filter(p => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 2)
                      .reduce((acc, p, i, arr) => {
                        if (i > 0 && p - arr[i - 1] > 1) acc.push('...')
                        acc.push(p)
                        return acc
                      }, [])
                      .map((p, i) => 
                        p === '...' ? (
                          <span key={`dots-${i}`} className="px-2 text-zen-navy/40">...</span>
                        ) : (
                          <button
                            key={p}
                            onClick={() => handlePageChange(p)}
                            className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
                              currentPage === p
                                ? 'bg-zen-teal text-white'
                                : 'bg-zen-sand hover:bg-zen-sage/30 text-zen-navy'
                            }`}
                          >
                            {p}
                          </button>
                        )
                      )}
                    <button
                      onClick={() => handlePageChange(currentPage + 1)}
                      disabled={currentPage >= totalPages}
                      className="p-2 rounded-lg bg-zen-sand hover:bg-zen-sage/30 text-zen-navy transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      <FaChevronRight />
                    </button>
                  </div>
                )}
              </>
            ) : (
              <p className="text-center text-zen-navy/60 py-12">{tr('No bookings found')}</p>
            )}
          </div>
        </div>
      </main>
      
      {/* Booking Details Modal */}
      {selectedBooking && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-2xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto"
          >
            <div className="p-6 border-b border-zen-sand">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-display font-bold text-zen-navy">
                  Booking Details
                </h2>
                <button
                  onClick={() => setSelectedBooking(null)}
                  className="p-2 rounded-lg hover:bg-zen-sand transition-colors"
                >
                  <FaTimes />
                </button>
              </div>
            </div>
            
            <div className="p-6 space-y-6">
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <p className="text-sm text-zen-navy/60 mb-1">Reference</p>
                  <p className="font-mono text-zen-teal">{selectedBooking.reference}</p>
                </div>
                <div>
                  <p className="text-sm text-zen-navy/60 mb-1">Status</p>
                  <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                    selectedBooking.status === 'confirmed' ? 'bg-green-100 text-green-700' :
                    selectedBooking.status === 'pending' ? 'bg-yellow-100 text-yellow-700' :
                    'bg-gray-100 text-gray-700'
                  }`}>
                    {selectedBooking.status}
                  </span>
                </div>
                <div>
                  <p className="text-sm text-zen-navy/60 mb-1">Customer</p>
                  <p className="font-medium text-zen-navy">{selectedBooking.customer_name}</p>
                </div>
                <div>
                  <p className="text-sm text-zen-navy/60 mb-1">Email</p>
                  <p className="text-zen-navy">{selectedBooking.customer_email}</p>
                </div>
                <div>
                  <p className="text-sm text-zen-navy/60 mb-1">Phone</p>
                  <p className="text-zen-navy">{selectedBooking.customer_phone || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm text-zen-navy/60 mb-1">Service</p>
                  <p className="text-zen-navy">{selectedBooking.service?.name}</p>
                </div>
                <div>
                  <p className="text-sm text-zen-navy/60 mb-1">Date</p>
                  <p className="text-zen-navy">{selectedBooking.date}</p>
                </div>
                <div>
                  <p className="text-sm text-zen-navy/60 mb-1">Time</p>
                  <p className="text-zen-navy">{selectedBooking.start_time} - {selectedBooking.end_time}</p>
                </div>
              </div>
              
              {selectedBooking.preferences && (
                <div className="border-t border-zen-sand pt-6">
                  <h3 className="font-semibold text-zen-navy mb-4">Session Preferences</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-zen-navy/60 mb-1">Pressure</p>
                      <p className="text-zen-navy capitalize">{selectedBooking.preferences.pressure}</p>
                    </div>
                    <div>
                      <p className="text-sm text-zen-navy/60 mb-1">Focus Areas</p>
                      <p className="text-zen-navy">
                        {selectedBooking.preferences.focus_areas?.join(', ') || 'Default'}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-zen-navy/60 mb-1">Techniques</p>
                      <p className="text-zen-navy">
                        {selectedBooking.preferences.techniques?.join(', ') || 'Default'}
                      </p>
                    </div>
                    {selectedBooking.preferences.health_conditions && (
                      <div className="col-span-2">
                        <p className="text-sm text-zen-navy/60 mb-1">Health Conditions</p>
                        <p className="text-zen-navy">{selectedBooking.preferences.health_conditions}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}
              
              {/* Payment Info */}
              {selectedBooking.payment_amount && (
                <div className="border-t border-zen-sand pt-6">
                  <h3 className="font-semibold text-zen-navy mb-2">Payment</h3>
                  <div className="flex items-center gap-2">
                    <FaDollarSign className="text-green-600" />
                    <span className="text-2xl font-bold text-green-700">
                      ${parseFloat(selectedBooking.payment_amount).toFixed(2)}
                    </span>
                    <span className="text-sm text-zen-navy/50">paid</span>
                  </div>
                </div>
              )}
            </div>
            
            <div className="p-6 border-t border-zen-sand flex justify-end gap-3">
              <button
                onClick={() => setSelectedBooking(null)}
                className="btn-secondary py-2 px-6"
              >
                Close
              </button>
              {selectedBooking.status === 'pending' && (
                <button
                  onClick={() => handleStatusChange(selectedBooking.id, 'confirm')}
                  className="btn-primary py-2 px-6"
                >
                  Confirm Booking
                </button>
              )}
              {(selectedBooking.status === 'pending' || selectedBooking.status === 'confirmed') && (
                <button
                  onClick={() => handleCompleteClick(selectedBooking)}
                  className="bg-blue-600 hover:bg-blue-700 text-white py-2 px-6 rounded-lg flex items-center gap-2 transition-colors"
                >
                  <FaDollarSign />
                  Complete with Payment
                </button>
              )}
            </div>
          </motion.div>
        </div>
      )}
      
      {/* Add Booking Modal */}
      {showAddForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-2xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto"
          >
            <div className="p-6 border-b border-zen-sand">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-display font-bold text-zen-navy">
                  Add Booking (Call-in Customer)
                </h2>
                <button
                  onClick={() => setShowAddForm(false)}
                  className="p-2 rounded-lg hover:bg-zen-sand transition-colors"
                >
                  <FaTimes />
                </button>
              </div>
            </div>
            
            <form onSubmit={handleAddBooking} className="p-6 space-y-4">
              {/* Service Selection */}
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">
                  Service *
                </label>
                <select
                  value={newBooking.service_id}
                  onChange={(e) => setNewBooking({...newBooking, service_id: e.target.value})}
                  className="input-field"
                >
                  {groupServicesByMenu(services).flatMap((section) =>
                    section.groups.flatMap((group) =>
                      group.items.map((service) => (
                        <option key={service.id} value={service.id}>
                          {section.title !== group.category ? `${group.category} · ` : ''}
                          {service.name}
                          {service.duration ? ` (${service.duration} min)` : ''}
                          {' - $'}
                          {Number(service.price).toFixed(Number(service.price) % 1 === 0 ? 0 : 2)}
                        </option>
                      ))
                    )
                  )}
                </select>
              </div>
              
              {/* Date & Time */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">
                    Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={newBooking.date}
                    onChange={(e) => setNewBooking({...newBooking, date: e.target.value})}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">
                    Start Time *
                  </label>
                  <select
                    value={newBooking.start_time}
                    onChange={(e) => setNewBooking({...newBooking, start_time: e.target.value})}
                    className="input-field"
                  >
                    {['10:00', '10:30', '11:00', '11:30', '12:00', '12:30', 
                      '13:00', '13:30', '14:00', '14:30', '15:00', '15:30', 
                      '16:00', '16:30', '17:00', '17:30', '18:00', '18:30', 
                      '19:00', '19:30', '20:00', '20:30'].map(time => (
                      <option key={time} value={time}>{time}</option>
                    ))}
                  </select>
                </div>
              </div>
              
              {/* Therapist */}
              {therapists.length > 1 && (
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">
                    Therapist
                  </label>
                  <select
                    value={newBooking.therapist_id}
                    onChange={(e) => setNewBooking({...newBooking, therapist_id: e.target.value})}
                    className="input-field"
                  >
                    <option value="">First available</option>
                    {therapists.filter((t) => t.is_active).map(t => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </div>
              )}
              
              {/* Customer Name */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">
                    First Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={newBooking.guest_first_name}
                    onChange={(e) => setNewBooking({...newBooking, guest_first_name: e.target.value})}
                    className="input-field"
                    placeholder="John"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">
                    Last Name
                  </label>
                  <input
                    type="text"
                    value={newBooking.guest_last_name}
                    onChange={(e) => setNewBooking({...newBooking, guest_last_name: e.target.value})}
                    className="input-field"
                    placeholder="Doe"
                  />
                </div>
              </div>
              
              {/* Contact */}
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">
                  Phone *
                </label>
                <input
                  type="tel"
                  required
                  value={newBooking.guest_phone}
                  onChange={(e) => setNewBooking({...newBooking, guest_phone: e.target.value})}
                  className="input-field"
                  placeholder="(916) 879-3032"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">
                  Email (optional - for confirmation email)
                </label>
                <input
                  type="email"
                  value={newBooking.guest_email}
                  onChange={(e) => setNewBooking({...newBooking, guest_email: e.target.value})}
                  className="input-field"
                  placeholder="john@example.com"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">
                  Notes (optional)
                </label>
                <textarea
                  value={newBooking.notes}
                  onChange={(e) => setNewBooking({...newBooking, notes: e.target.value})}
                  className="input-field"
                  rows={2}
                  placeholder="Any special notes..."
                />
              </div>
              
              <div className="flex justify-end gap-3 pt-4 border-t border-zen-sand">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="btn-secondary py-2 px-6"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary py-2 px-6">
                  Create Booking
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

export default AdminBookings

