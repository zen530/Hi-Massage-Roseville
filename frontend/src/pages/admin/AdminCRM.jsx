import { useState, useEffect } from 'react'
import { STORE } from '../../config/store'
import { motion } from 'framer-motion'
import { FaUsers, FaEnvelope, FaPhone, FaCalendar, FaSearch, FaPaperPlane, FaCheckCircle, FaTimes, FaCalendarAlt, FaClock, FaBan, FaCalendarCheck, FaPlus, FaStickyNote, FaEdit, FaTrash, FaDollarSign, FaChevronLeft, FaChevronRight, FaBook, FaSms } from 'react-icons/fa'
import { Navigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { api } from '../../api/client'
import { useAuthStore, rolePermissions } from '../../store/authStore'
import StaffShell from '../../components/StaffShell'
import SmsTab from './crm/SmsTab'
import { useT } from '../../i18n'

function AdminCRM() {
  const { isAuthenticated, user } = useAuthStore()
  const { tr } = useT()
  const perms = rolePermissions(user)
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCustomers, setSelectedCustomers] = useState([])
  const [showEmailModal, setShowEmailModal] = useState(false)
  const [emailData, setEmailData] = useState({ subject: '', message: '' })
  const [sending, setSending] = useState(false)
  const [showAddUserModal, setShowAddUserModal] = useState(false)
  const [newUser, setNewUser] = useState({ first_name: '', last_name: '', email: '', phone: '', notes: '' })
  const [addingUser, setAddingUser] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [editingCustomer, setEditingCustomer] = useState(null)
  const [editUser, setEditUser] = useState({ first_name: '', last_name: '', email: '', phone: '', notes: '' })
  const [updatingUser, setUpdatingUser] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deletingCustomer, setDeletingCustomer] = useState(null)
  const [deletingUser, setDeletingUser] = useState(false)
  const [activeTab, setActiveTab] = useState('customers') // 'customers' | 'sms' | 'bookkeeping'
  // Customers pre-selected on the Customers tab carry over to the SMS tab
  const [smsInitialSelected, setSmsInitialSelected] = useState([])
  const [bookkeepingData, setBookkeepingData] = useState(null)
  const [bookkeepingYear, setBookkeepingYear] = useState(new Date().getFullYear())
  const [bookkeepingMonth, setBookkeepingMonth] = useState(null)
  const [bookkeepingLoading, setBookkeepingLoading] = useState(false)
  
  useEffect(() => {
    fetchCustomers()
  }, [])
  
  const fetchCustomers = async () => {
    try {
      const response = await api.getCustomers()
      setCustomers(response.data.customers || [])
    } catch (error) {
      console.error('Error fetching customers:', error)
      toast.error('Failed to load customers')
    } finally {
      setLoading(false)
    }
  }
  
  const fetchBookkeeping = async (year = bookkeepingYear, month = bookkeepingMonth) => {
    setBookkeepingLoading(true)
    try {
      const params = { year }
      if (month) params.month = month
      const response = await api.getBookkeeping(params)
      setBookkeepingData(response.data)
    } catch (error) {
      console.error('Error fetching bookkeeping:', error)
      toast.error('Failed to load bookkeeping data')
    } finally {
      setBookkeepingLoading(false)
    }
  }
  
  useEffect(() => {
    if (activeTab === 'bookkeeping') {
      fetchBookkeeping()
    }
  }, [activeTab, bookkeepingYear, bookkeepingMonth])
  
  if (!isAuthenticated || !perms.crm) {
    return <Navigate to="/admin-login" replace />
  }
  
  const filteredCustomers = customers.filter(c => 
    c.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.first_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.last_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.phone?.includes(searchTerm)
  )
  
  const toggleCustomer = (id) => {
    setSelectedCustomers(prev => 
      prev.includes(id) 
        ? prev.filter(c => c !== id)
        : [...prev, id]
    )
  }
  
  const toggleAll = () => {
    if (selectedCustomers.length === filteredCustomers.length) {
      setSelectedCustomers([])
    } else {
      setSelectedCustomers(filteredCustomers.map(c => c.id))
    }
  }
  
  const handleSendEmail = async () => {
    if (!emailData.subject || !emailData.message) {
      toast.error('Please fill in subject and message')
      return
    }
    
    const recipients = customers
      .filter(c => selectedCustomers.includes(c.id))
      .map(c => c.email)
      .filter(Boolean)
    
    if (recipients.length === 0) {
      toast.error('No valid email addresses selected')
      return
    }
    
    setSending(true)
    try {
      const response = await api.sendCrmEmail(recipients, emailData.subject, emailData.message)
      if (response.data.success) {
        toast.success(`Email sent to ${response.data.sent} recipients!`)
        setShowEmailModal(false)
        setEmailData({ subject: '', message: '' })
        setSelectedCustomers([])
      } else {
        toast.error(response.data.error || 'Failed to send emails')
      }
    } catch (error) {
      console.error('Error sending email:', error)
      toast.error('Failed to send emails')
    } finally {
      setSending(false)
    }
  }
  
  
  const handleAddUser = async () => {
    setAddingUser(true)
    try {
      const response = await api.createCustomer(newUser)
      if (response.data.success) {
        toast.success('Customer added successfully!')
        setShowAddUserModal(false)
        setNewUser({ first_name: '', last_name: '', email: '', phone: '', notes: '' })
        fetchCustomers() // Refresh the list
      } else {
        toast.error(response.data.error || 'Failed to add customer')
      }
    } catch (error) {
      console.error('Error adding customer:', error)
      toast.error(error.response?.data?.error || 'Failed to add customer')
    } finally {
      setAddingUser(false)
    }
  }
  
  const handleEditClick = (customer, e) => {
    e.stopPropagation() // Prevent card selection
    setEditingCustomer(customer)
    setEditUser({
      first_name: customer.first_name || '',
      last_name: customer.last_name || '',
      email: customer.email || '',
      phone: customer.phone || '',
      notes: customer.notes || ''
    })
    setShowEditModal(true)
  }
  
  const handleUpdateUser = async () => {
    if (!editingCustomer) return
    
    setUpdatingUser(true)
    try {
      const response = await api.updateCustomer(editingCustomer.id, editUser)
      if (response.data.success) {
        toast.success('Customer updated successfully!')
        setShowEditModal(false)
        setEditingCustomer(null)
        setEditUser({ first_name: '', last_name: '', email: '', phone: '', notes: '' })
        fetchCustomers() // Refresh the list
      } else {
        toast.error(response.data.error || 'Failed to update customer')
      }
    } catch (error) {
      console.error('Error updating customer:', error)
      toast.error(error.response?.data?.error || 'Failed to update customer')
    } finally {
      setUpdatingUser(false)
    }
  }
  
  const handleDeleteClick = (customer, e) => {
    e.stopPropagation() // Prevent card selection
    setDeletingCustomer(customer)
    setShowDeleteConfirm(true)
  }
  
  const handleDeleteUser = async () => {
    if (!deletingCustomer) return
    
    setDeletingUser(true)
    try {
      const response = await api.deleteCustomer(deletingCustomer.id)
      if (response.data.success) {
        toast.success(response.data.message || 'Customer deleted successfully!')
        setShowDeleteConfirm(false)
        setDeletingCustomer(null)
        fetchCustomers() // Refresh the list
      } else {
        toast.error(response.data.error || 'Failed to delete customer')
      }
    } catch (error) {
      console.error('Error deleting customer:', error)
      toast.error(error.response?.data?.error || 'Failed to delete customer')
    } finally {
      setDeletingUser(false)
    }
  }
  
  const handleToggleClientStatus = async (customer, e) => {
    e.stopPropagation() // Prevent card selection
    
    // Only allow toggling for registered users (not guests)
    if (customer.type !== 'registered') {
      toast.error('Cannot toggle status for guest customers')
      return
    }
    
    const newStatus = !customer.is_potential_client
    
    try {
      const response = await api.updateCustomer(customer.id, { is_potential_client: newStatus })
      if (response.data.success) {
        toast.success(newStatus ? 'Marked as Potential Client' : 'Marked as Booking Client')
        fetchCustomers() // Refresh the list
      } else {
        toast.error(response.data.error || 'Failed to update client status')
      }
    } catch (error) {
      console.error('Error updating client status:', error)
      toast.error(error.response?.data?.error || 'Failed to update client status')
    }
  }

  return (
    <StaffShell current="crm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold text-zen-navy">{tr('Customer CRM')}</h1>
            <p className="text-zen-navy/60">Manage customers, bookkeeping & email campaigns</p>
          </div>
          
          <div className="flex items-center gap-3">
            {activeTab === 'customers' && (
              <>
                <button
                  onClick={() => setShowAddUserModal(true)}
                  className="btn-secondary py-2 px-4 flex items-center gap-2"
                >
                  <FaPlus />
                  Add User
                </button>
                {selectedCustomers.length > 0 && (
                  <>
                    <button
                      onClick={() => setShowEmailModal(true)}
                      className="btn-primary py-2 px-4 flex items-center gap-2"
                    >
                      <FaEnvelope />
                      Email {selectedCustomers.length} Selected
                    </button>
                    <button
                      onClick={() => {
                        setSmsInitialSelected(selectedCustomers)
                        setActiveTab('sms')
                      }}
                      className="btn-primary py-2 px-4 flex items-center gap-2"
                    >
                      <FaSms />
                      Text {selectedCustomers.length} Selected
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </div>
        
        {/* Tab Toggle */}
        <div className="flex items-center gap-2 mb-6 bg-white rounded-xl p-1 shadow-sm w-fit">
          <button
            onClick={() => setActiveTab('customers')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all ${
              activeTab === 'customers'
                ? 'bg-zen-teal text-white'
                : 'text-zen-navy hover:bg-zen-sand'
            }`}
          >
            <FaUsers className="text-sm" />
            Customers
          </button>
          <button
            onClick={() => setActiveTab('sms')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all ${
              activeTab === 'sms'
                ? 'bg-zen-teal text-white'
                : 'text-zen-navy hover:bg-zen-sand'
            }`}
          >
            <FaSms className="text-sm" />
            Text Messages
          </button>
          <button
            onClick={() => setActiveTab('bookkeeping')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all ${
              activeTab === 'bookkeeping'
                ? 'bg-zen-teal text-white'
                : 'text-zen-navy hover:bg-zen-sand'
            }`}
          >
            <FaBook className="text-sm" />
            Bookkeeping
          </button>
        </div>

        {/* ========== TEXT MESSAGES TAB ========== */}
        {activeTab === 'sms' && (
          <SmsTab
            key={smsInitialSelected.join(',')}
            customers={customers}
            isAdmin={perms.admin}
            initialSelected={smsInitialSelected}
          />
        )}
        
        {/* ========== CUSTOMERS TAB ========== */}
        {activeTab === 'customers' && (
        <>
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <div className="card text-center">
            <FaUsers className="text-3xl text-zen-teal mx-auto mb-2" />
            <div className="text-2xl font-bold text-zen-navy">{customers.length}</div>
            <div className="text-sm text-zen-navy/60">Total Customers</div>
          </div>
          <div className="card text-center">
            <FaEnvelope className="text-3xl text-zen-sage mx-auto mb-2" />
            <div className="text-2xl font-bold text-zen-navy">
              {customers.filter(c => c.email).length}
            </div>
            <div className="text-sm text-zen-navy/60">With Email</div>
          </div>
          <div className="card text-center">
            <FaCalendar className="text-3xl text-zen-gold mx-auto mb-2" />
            <div className="text-2xl font-bold text-zen-navy">
              {customers.reduce((sum, c) => sum + (c.booking_count || 0), 0)}
            </div>
            <div className="text-sm text-zen-navy/60">Total Bookings</div>
          </div>
          <div className="card text-center">
            <FaCheckCircle className="text-3xl text-green-500 mx-auto mb-2" />
            <div className="text-2xl font-bold text-zen-navy">
              {customers.filter(c => (c.booking_count || 0) > 1).length}
            </div>
            <div className="text-sm text-zen-navy/60">Repeat Customers</div>
          </div>
        </div>
        
        {/* Search */}
        <div className="card mb-6">
          <div className="flex items-center gap-4">
            <div className="flex-1 relative">
              <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-zen-navy/40" />
              <input
                type="text"
                placeholder="Search by name, email, or phone..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="input-field pl-10"
              />
            </div>
            <button
              onClick={toggleAll}
              className="btn-secondary py-3 px-4"
            >
              {selectedCustomers.length === filteredCustomers.length ? 'Deselect All' : 'Select All'}
            </button>
          </div>
        </div>
        
        {/* Customer List */}
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-12 h-12 border-4 border-zen-teal border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <div className="space-y-3">
            {filteredCustomers.length === 0 ? (
              <div className="card text-center py-12">
                <p className="text-zen-navy/60">No customers found</p>
              </div>
            ) : (
              filteredCustomers.map((customer) => (
                <motion.div
                  key={customer.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`card p-4 cursor-pointer transition-all ${
                    selectedCustomers.includes(customer.id)
                      ? 'border-2 border-zen-teal bg-zen-teal/5'
                      : 'hover:shadow-md'
                  }`}
                  onClick={() => toggleCustomer(customer.id)}
                >
                  <div className="flex items-center gap-4">
                    <div className={`w-5 h-5 rounded border-2 flex items-center justify-center ${
                      selectedCustomers.includes(customer.id)
                        ? 'bg-zen-teal border-zen-teal'
                        : 'border-zen-navy/30'
                    }`}>
                      {selectedCustomers.includes(customer.id) && (
                        <FaCheckCircle className="text-white text-sm" />
                      )}
                    </div>
                    
                    <div className="w-12 h-12 rounded-full bg-zen-sage/30 flex items-center justify-center">
                      <span className="text-lg font-semibold text-zen-navy">
                        {(customer.first_name?.[0] || customer.email?.[0] || '?').toUpperCase()}
                      </span>
                    </div>
                    
                    <div className="flex-1">
                      <h3 className="font-semibold text-zen-navy">
                        {customer.first_name || customer.last_name 
                          ? `${customer.first_name} ${customer.last_name}`.trim()
                          : 'Guest'}
                      </h3>
                      <div className="flex flex-wrap gap-4 text-sm text-zen-navy/60">
                        {customer.email && (
                          <span className="flex items-center gap-1">
                            <FaEnvelope className="w-3 h-3" />
                            {customer.email}
                          </span>
                        )}
                        {customer.phone && (
                          <span className="flex items-center gap-1">
                            <FaPhone className="w-3 h-3" />
                            {customer.phone}
                          </span>
                        )}
                      </div>
                      {customer.notes && (
                        <div className="mt-1 text-xs text-zen-navy/50 flex items-start gap-1">
                          <FaStickyNote className="w-3 h-3 mt-0.5 flex-shrink-0 text-amber-500" />
                          <span className="line-clamp-2">{customer.notes}</span>
                        </div>
                      )}
                    </div>
                    
                    <div className="text-right">
                      <div className="text-2xl font-bold text-zen-teal">{customer.booking_count || 0}</div>
                      <div className="text-xs text-zen-navy/50">bookings</div>
                    </div>
                    
                    {/* Client Status Checkbox */}
                    <div className="flex flex-col items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <label className="flex items-center gap-2 cursor-pointer" onClick={(e) => customer.type === 'registered' && handleToggleClientStatus(customer, e)}>
                        <input
                          type="checkbox"
                          checked={!customer.is_potential_client}
                          onChange={(e) => customer.type === 'registered' && handleToggleClientStatus(customer, e)}
                          disabled={customer.type !== 'registered'}
                          className="w-4 h-4 text-zen-teal rounded focus:ring-zen-teal cursor-pointer disabled:cursor-not-allowed"
                        />
                        <span className="text-xs font-medium text-zen-navy">
                          {customer.is_potential_client ? 'Potential' : 'Booking'}
                        </span>
                      </label>
                      <span className={`px-2 py-1 rounded text-xs font-medium ${
                        customer.type === 'registered' 
                          ? 'bg-green-100 text-green-700'
                          : 'bg-gray-100 text-gray-600'
                      }`}>
                        {customer.type === 'registered' ? 'Registered' : 'Guest'}
                      </span>
                    </div>
                    
                    {/* Edit and Delete Buttons */}
                    <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={(e) => handleEditClick(customer, e)}
                        className="p-2 text-zen-teal hover:bg-zen-teal/10 rounded-lg transition-colors"
                        title="Edit customer"
                      >
                        <FaEdit />
                      </button>
                      <button
                        onClick={(e) => handleDeleteClick(customer, e)}
                        className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                        title="Delete customer"
                      >
                        <FaTrash />
                      </button>
                    </div>
                  </div>
                </motion.div>
              ))
            )}
          </div>
        )}
        </>
        )}
        
        {/* ========== BOOKKEEPING TAB ========== */}
        {activeTab === 'bookkeeping' && (
          <BookkeepingView 
            data={bookkeepingData} 
            loading={bookkeepingLoading}
            year={bookkeepingYear}
            month={bookkeepingMonth}
            onYearChange={(y) => { setBookkeepingYear(y); setBookkeepingMonth(null) }}
            onMonthClick={(m) => setBookkeepingMonth(m)}
            onBackToYear={() => setBookkeepingMonth(null)}
          />
        )}
      </div>
      
      {/* Email Modal */}
      {showEmailModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-2xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto"
          >
            <div className="p-6 border-b border-zen-sand flex items-center justify-between">
              <h2 className="text-xl font-semibold text-zen-navy">Send Email Campaign</h2>
              <button
                onClick={() => setShowEmailModal(false)}
                className="p-2 hover:bg-zen-sand rounded-lg transition-colors"
              >
                <FaTimes className="text-zen-navy/60" />
              </button>
            </div>
            
            <div className="p-6 space-y-6">
              <div>
                <p className="text-sm text-zen-navy/60 mb-4">
                  Sending to {selectedCustomers.length} customer{selectedCustomers.length !== 1 ? 's' : ''}
                </p>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">
                  Subject *
                </label>
                <input
                  type="text"
                  value={emailData.subject}
                  onChange={(e) => setEmailData({ ...emailData, subject: e.target.value })}
                  className="input-field"
                  placeholder={`e.g., Special Holiday Offer at ${STORE.name}`}
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">
                  Message *
                </label>
                <textarea
                  value={emailData.message}
                  onChange={(e) => setEmailData({ ...emailData, message: e.target.value })}
                  className="input-field min-h-[200px]"
                  placeholder="Write your message here..."
                />
              </div>
            </div>
            
            <div className="p-6 border-t border-zen-sand flex justify-end gap-3">
              <button
                onClick={() => setShowEmailModal(false)}
                className="btn-secondary py-2 px-6"
              >
                Cancel
              </button>
              <button
                onClick={handleSendEmail}
                disabled={sending}
                className="btn-primary py-2 px-6 flex items-center gap-2"
              >
                {sending ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <FaPaperPlane />
                    Send Email
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </div>
      )}
      
      {/* Add User Modal */}
      {showAddUserModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-2xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto"
          >
            <div className="p-6 border-b border-zen-sand flex items-center justify-between">
              <h2 className="text-xl font-semibold text-zen-navy">Add New Customer</h2>
              <button
                onClick={() => {
                  setShowAddUserModal(false)
                  setNewUser({ first_name: '', last_name: '', email: '', phone: '', notes: '' })
                }}
                className="p-2 hover:bg-zen-sand rounded-lg transition-colors"
              >
                <FaTimes className="text-zen-navy/60" />
              </button>
            </div>
            
            <div className="p-6 space-y-4">
              <div className="text-sm text-zen-navy/60 mb-4">
                All fields are optional. Add as much information as available.
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">
                    First Name
                  </label>
                  <input
                    type="text"
                    value={newUser.first_name}
                    onChange={(e) => setNewUser({ ...newUser, first_name: e.target.value })}
                    className="input-field"
                    placeholder="First name"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">
                    Last Name
                  </label>
                  <input
                    type="text"
                    value={newUser.last_name}
                    onChange={(e) => setNewUser({ ...newUser, last_name: e.target.value })}
                    className="input-field"
                    placeholder="Last name"
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">
                  <FaEnvelope className="inline mr-2" />
                  Email
                </label>
                <input
                  type="email"
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                  className="input-field"
                  placeholder="email@example.com"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">
                  <FaPhone className="inline mr-2" />
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={newUser.phone}
                  onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
                  className="input-field"
                  placeholder="(123) 456-7890"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">
                  <FaStickyNote className="inline mr-2" />
                  Notes
                </label>
                <textarea
                  value={newUser.notes}
                  onChange={(e) => setNewUser({ ...newUser, notes: e.target.value })}
                  className="input-field min-h-[100px]"
                  placeholder="Add any notes about this customer..."
                />
              </div>
            </div>
            
            <div className="p-6 border-t border-zen-sand flex justify-end gap-3">
              <button
                onClick={() => {
                  setShowAddUserModal(false)
                  setNewUser({ first_name: '', last_name: '', email: '', phone: '', notes: '' })
                }}
                className="btn-secondary py-2 px-6"
              >
                Cancel
              </button>
              <button
                onClick={handleAddUser}
                disabled={addingUser}
                className="btn-primary py-2 px-6 flex items-center gap-2"
              >
                {addingUser ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Adding...
                  </>
                ) : (
                  <>
                    <FaPlus />
                    Add Customer
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </div>
      )}
      
      {/* Edit User Modal */}
      {showEditModal && editingCustomer && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-2xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto"
          >
            <div className="p-6 border-b border-zen-sand flex items-center justify-between">
              <h2 className="text-xl font-semibold text-zen-navy">Edit Customer</h2>
              <button
                onClick={() => {
                  setShowEditModal(false)
                  setEditingCustomer(null)
                  setEditUser({ first_name: '', last_name: '', email: '', phone: '', notes: '' })
                }}
                className="p-2 hover:bg-zen-sand rounded-lg transition-colors"
              >
                <FaTimes className="text-zen-navy/60" />
              </button>
            </div>
            
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">
                    First Name
                  </label>
                  <input
                    type="text"
                    value={editUser.first_name}
                    onChange={(e) => setEditUser({ ...editUser, first_name: e.target.value })}
                    className="input-field"
                    placeholder="First name"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">
                    Last Name
                  </label>
                  <input
                    type="text"
                    value={editUser.last_name}
                    onChange={(e) => setEditUser({ ...editUser, last_name: e.target.value })}
                    className="input-field"
                    placeholder="Last name"
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">
                  <FaEnvelope className="inline mr-2" />
                  Email
                </label>
                <input
                  type="email"
                  value={editUser.email}
                  onChange={(e) => setEditUser({ ...editUser, email: e.target.value })}
                  className="input-field"
                  placeholder="email@example.com"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">
                  <FaPhone className="inline mr-2" />
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={editUser.phone}
                  onChange={(e) => setEditUser({ ...editUser, phone: e.target.value })}
                  className="input-field"
                  placeholder="(123) 456-7890"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-zen-navy mb-2">
                  <FaStickyNote className="inline mr-2" />
                  Notes
                </label>
                <textarea
                  value={editUser.notes}
                  onChange={(e) => setEditUser({ ...editUser, notes: e.target.value })}
                  className="input-field min-h-[100px]"
                  placeholder="Add any notes about this customer..."
                />
              </div>
            </div>
            
            <div className="p-6 border-t border-zen-sand flex justify-end gap-3">
              <button
                onClick={() => {
                  setShowEditModal(false)
                  setEditingCustomer(null)
                  setEditUser({ first_name: '', last_name: '', email: '', phone: '', notes: '' })
                }}
                className="btn-secondary py-2 px-6"
              >
                Cancel
              </button>
              <button
                onClick={handleUpdateUser}
                disabled={updatingUser}
                className="btn-primary py-2 px-6 flex items-center gap-2"
              >
                {updatingUser ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Updating...
                  </>
                ) : (
                  <>
                    <FaEdit />
                    Update Customer
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </div>
      )}
      
      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && deletingCustomer && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-2xl shadow-xl max-w-md w-full"
          >
            <div className="p-6 border-b border-zen-sand">
              <h2 className="text-xl font-semibold text-zen-navy">Delete Customer</h2>
            </div>
            
            <div className="p-6">
              <p className="text-zen-navy/70 mb-4">
                Are you sure you want to delete{' '}
                <span className="font-semibold">
                  {deletingCustomer.first_name || deletingCustomer.last_name
                    ? `${deletingCustomer.first_name} ${deletingCustomer.last_name}`.trim()
                    : deletingCustomer.email || 'this customer'}
                </span>
                ?
              </p>
              {deletingCustomer.type === 'guest' && (
                <p className="text-sm text-zen-navy/60 mb-4">
                  This will anonymize the customer's booking records but keep the bookings.
                </p>
              )}
              {deletingCustomer.type === 'registered' && (
                <p className="text-sm text-red-600 mb-4">
                  Warning: This will permanently delete the customer account and all associated data.
                </p>
              )}
            </div>
            
            <div className="p-6 border-t border-zen-sand flex justify-end gap-3">
              <button
                onClick={() => {
                  setShowDeleteConfirm(false)
                  setDeletingCustomer(null)
                }}
                className="btn-secondary py-2 px-6"
                disabled={deletingUser}
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteUser}
                disabled={deletingUser}
                className="bg-red-500 hover:bg-red-600 text-white py-2 px-6 rounded-lg flex items-center gap-2 transition-colors disabled:opacity-50"
              >
                {deletingUser ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <FaTrash />
                    Delete
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </StaffShell>
  )
}

function BookkeepingView({ data, loading, year, month, onYearChange, onMonthClick, onBackToYear }) {
  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="w-12 h-12 border-4 border-zen-teal border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }
  
  if (!data) return null
  
  return (
    <div className="space-y-6">
      {/* Year Navigation */}
      <div className="card">
        <div className="flex items-center justify-between">
          <button
            onClick={() => onYearChange(year - 1)}
            className="p-2 rounded-lg hover:bg-zen-sand transition-colors"
          >
            <FaChevronLeft className="text-zen-navy" />
          </button>
          <div className="text-center">
            <h2 className="text-xl font-semibold text-zen-navy">
              {month ? `${data.month_detail?.month_name || ''} ${year}` : `${year} Revenue`}
            </h2>
            {month && (
              <button
                onClick={onBackToYear}
                className="text-sm text-zen-teal hover:underline mt-1"
              >
                ← Back to Year View
              </button>
            )}
          </div>
          <button
            onClick={() => onYearChange(year + 1)}
            className="p-2 rounded-lg hover:bg-zen-sand transition-colors"
          >
            <FaChevronRight className="text-zen-navy" />
          </button>
        </div>
      </div>
      
      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="card text-center">
          <FaDollarSign className="text-3xl text-green-600 mx-auto mb-2" />
          <div className="text-2xl font-bold text-green-700">
            ${(month ? data.month_detail?.total_revenue : data.year_stats?.total_revenue || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-sm text-zen-navy/60">{month ? 'Month' : 'Year'} Revenue</div>
        </div>
        <div className="card text-center">
          <FaCheckCircle className="text-3xl text-blue-500 mx-auto mb-2" />
          <div className="text-2xl font-bold text-zen-navy">
            {month ? data.month_detail?.total_completed || 0 : data.year_stats?.total_completed || 0}
          </div>
          <div className="text-sm text-zen-navy/60">{month ? 'Month' : 'Year'} Completed</div>
        </div>
        <div className="card text-center">
          <FaDollarSign className="text-3xl text-zen-teal mx-auto mb-2" />
          <div className="text-2xl font-bold text-zen-teal">
            ${(data.all_time?.total_revenue || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-sm text-zen-navy/60">All-Time Revenue</div>
        </div>
        <div className="card text-center">
          <FaCalendar className="text-3xl text-zen-gold mx-auto mb-2" />
          <div className="text-2xl font-bold text-zen-navy">
            {data.all_time?.total_completed || 0}
          </div>
          <div className="text-sm text-zen-navy/60">All-Time Completed</div>
        </div>
      </div>
      
      {/* Monthly Breakdown or Daily Breakdown */}
      {!month ? (
        <div className="card">
          <h3 className="text-lg font-semibold text-zen-navy mb-4">Monthly Revenue - {year}</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {data.months?.map((m) => (
              <motion.button
                key={m.month}
                whileHover={{ scale: 1.02 }}
                onClick={() => onMonthClick(m.month)}
                className={`p-4 rounded-xl transition-all text-center ${
                  m.revenue > 0 
                    ? 'bg-green-50 hover:bg-green-100 border border-green-200' 
                    : 'bg-zen-sage/10 hover:bg-zen-sage/20'
                }`}
              >
                <h4 className="font-semibold text-zen-navy text-sm mb-1">{m.short_name}</h4>
                <div className={`text-lg font-bold ${m.revenue > 0 ? 'text-green-700' : 'text-zen-navy/30'}`}>
                  ${m.revenue.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                </div>
                <p className="text-xs text-zen-navy/50 mt-1">{m.count} booking{m.count !== 1 ? 's' : ''}</p>
              </motion.button>
            ))}
          </div>
          
          <div className="mt-6 pt-4 border-t border-zen-sand text-center">
            <p className="text-zen-navy/60">
              Year Total: <span className="font-bold text-green-700 text-xl">
                ${(data.year_stats?.total_revenue || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
              <span className="ml-4 text-sm">({data.year_stats?.total_completed || 0} completed bookings)</span>
            </p>
          </div>
        </div>
      ) : data.month_detail && (
        <div className="card">
          <h3 className="text-lg font-semibold text-zen-navy mb-4">
            Daily Revenue - {data.month_detail.month_name} {year}
          </h3>
          {data.month_detail.daily?.length > 0 ? (
            <div className="space-y-2">
              {data.month_detail.daily.map((day) => (
                <div key={day.date} className="flex items-center justify-between p-3 rounded-lg bg-zen-sage/10">
                  <div>
                    <span className="font-medium text-zen-navy">{day.date}</span>
                    <span className="ml-2 text-sm text-zen-navy/50">({day.count} booking{day.count !== 1 ? 's' : ''})</span>
                  </div>
                  <span className="font-bold text-green-700">${day.revenue.toFixed(2)}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-center text-zen-navy/50 py-6">No completed bookings with payments this month</p>
          )}
        </div>
      )}
      
      {/* Customer Payment Totals */}
      <div className="card">
        <h3 className="text-lg font-semibold text-zen-navy mb-4">Customer Payment Totals</h3>
        {data.customer_payments?.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-zen-sand">
                  <th className="text-left py-3 px-4 text-sm text-zen-navy/60 font-medium">Customer</th>
                  <th className="text-left py-3 px-4 text-sm text-zen-navy/60 font-medium">Contact</th>
                  <th className="text-right py-3 px-4 text-sm text-zen-navy/60 font-medium">Completed</th>
                  <th className="text-right py-3 px-4 text-sm text-zen-navy/60 font-medium">Total Paid</th>
                </tr>
              </thead>
              <tbody>
                {data.customer_payments.map((cp, idx) => (
                  <tr key={cp.id || idx} className="border-b border-zen-sand/50 hover:bg-zen-cream/50">
                    <td className="py-3 px-4 font-medium text-zen-navy">{cp.name}</td>
                    <td className="py-3 px-4 text-sm text-zen-navy/60">
                      {cp.email && <div>{cp.email}</div>}
                      {cp.phone && <div>{cp.phone}</div>}
                    </td>
                    <td className="py-3 px-4 text-right text-zen-navy">{cp.completed_count}</td>
                    <td className="py-3 px-4 text-right font-bold text-green-700">
                      ${cp.total_paid.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-zen-sand">
                  <td colSpan="2" className="py-3 px-4 font-semibold text-zen-navy">Grand Total</td>
                  <td className="py-3 px-4 text-right font-semibold text-zen-navy">
                    {data.customer_payments.reduce((s, c) => s + c.completed_count, 0)}
                  </td>
                  <td className="py-3 px-4 text-right font-bold text-green-700 text-lg">
                    ${data.customer_payments.reduce((s, c) => s + c.total_paid, 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <p className="text-center text-zen-navy/50 py-6">No completed bookings with payments yet</p>
        )}
      </div>
    </div>
  )
}

export default AdminCRM


