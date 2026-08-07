import axios from 'axios'
import { useAuthStore } from '../store/authStore'

const API_BASE = import.meta.env.VITE_API_URL || '/api'

const client = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Add auth token to requests
client.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Handle auth errors
client.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      useAuthStore.getState().logout()
    }
    return Promise.reject(error)
  }
)

const unwrapList = (data) => (Array.isArray(data) ? data : data?.results || [])

// API functions
export const api = {
  // Business info
  getBusinessInfo: () => client.get('/business-info/'),
  
  // Services
  getServices: () =>
    client.get('/bookings/services/').then((response) => ({
      ...response,
      data: unwrapList(response.data),
    })),
  
  // Therapists (public)
  getTherapists: () => client.get('/bookings/therapists/'),

  // Availability (therapistId optional: omit or 'any' = any therapist)
  checkAvailability: (date, serviceId, therapistId) =>
    client.get('/bookings/availability/', {
      params: { date, service_id: serviceId, ...(therapistId ? { therapist_id: therapistId } : {}) }
    }),
  getNextAvailable: (serviceId, therapistId) =>
    client.get('/bookings/next-available/', {
      params: { service_id: serviceId, ...(therapistId ? { therapist_id: therapistId } : {}) }
    }),
  
  // Booking
  createBooking: (data) => client.post('/bookings/book/', data),
  updatePreferences: (reference, data) => 
    client.post(`/bookings/preferences/${reference}/`, data),
  
  // Auth
  // Auth — email or phone + password
  adminLogin: (identifier, password) =>
    client.post('/users/login/', { identifier, password }),
  userLogin: (identifier, password) =>
    client.post('/users/login/', { identifier, password }),
  getCurrentUser: () => client.get('/users/me/'),
  
  // Admin - Bookings
  getBookings: (params) => client.get('/bookings/admin/bookings/', { params }),
  getBooking: (id) => client.get(`/bookings/admin/bookings/${id}/`),
  updateBookingStatus: (id, action) => 
    client.post(`/bookings/admin/bookings/${id}/${action}/`),
  updateBooking: (id, data) => client.patch(`/bookings/admin/bookings/${id}/`, data),
  deleteBooking: (id) => client.delete(`/bookings/admin/bookings/${id}/`),
  getBlockedSlots: () => client.get('/bookings/admin/blocked-slots/'),
  createBlockedSlot: (data) => client.post('/bookings/admin/blocked-slots/', data),
  deleteBlockedSlot: (id) => client.delete(`/bookings/admin/blocked-slots/${id}/`),
  getDashboardStats: () => client.get('/bookings/admin/stats/'),
  
  // Admin - Users
  getUsers: () => client.get('/users/list/'),
  getCustomers: () => client.get('/users/customers/'),
  createCustomer: (data) => client.post('/users/customers/create/', data),
  updateCustomer: (id, data) => client.patch(`/users/customers/${id}/`, data),
  deleteCustomer: (id) => client.delete(`/users/customers/${id}/delete/`),
  
  // Admin - Schedule (therapistId optional filter)
  getScheduleDay: (date, therapistId) =>
    client.get('/bookings/admin/schedule/day/', { params: { date, ...(therapistId ? { therapist_id: therapistId } : {}) } }),
  getScheduleMonth: (year, month, therapistId) =>
    client.get('/bookings/admin/schedule/month/', { params: { year, month, ...(therapistId ? { therapist_id: therapistId } : {}) } }),
  getScheduleYear: (year, therapistId) =>
    client.get('/bookings/admin/schedule/year/', { params: { year, ...(therapistId ? { therapist_id: therapistId } : {}) } }),

  // Admin - Therapist management
  getAdminTherapists: () => client.get('/bookings/admin/therapists/'),
  createTherapist: (data) => client.post('/bookings/admin/therapists/', data),
  updateTherapist: (id, data) => client.patch(`/bookings/admin/therapists/${id}/`, data),
  deleteTherapist: (id) => client.delete(`/bookings/admin/therapists/${id}/`),
  deactivateTherapist: (id, data) => client.post(`/bookings/admin/therapists/${id}/deactivate/`, data),
  reactivateTherapist: (id) => client.post(`/bookings/admin/therapists/${id}/reactivate/`),
  removeTherapistUnavailability: (id, ruleId) =>
    client.delete(`/bookings/admin/therapists/${id}/unavailability/${ruleId}/`),

  // Admin - Staff accounts (therapist/marketer logins)
  getStaff: () => client.get('/users/staff/'),
  createStaff: (data) => client.post('/users/staff/', data),
  updateStaff: (id, data) => client.patch(`/users/staff/${id}/`, data),
  removeStaff: (id) => client.delete(`/users/staff/${id}/`),

  // Client records (staff only, except intake submission)
  submitIntake: (data) => client.post('/records/intake/submit/', data),
  searchClients: (q) => client.get('/records/clients/search/', { params: q ? { q } : {} }),
  getClientRecord: (clientId) => client.get(`/records/clients/${clientId}/`),
  createSoapNote: (clientId, data) => client.post(`/records/clients/${clientId}/soap/`, data),
  updateSoapNote: (noteId, data) => client.patch(`/records/soap/${noteId}/`, data),
  deleteSoapNote: (noteId) => client.delete(`/records/soap/${noteId}/`),
  getClientByBooking: (reference) => client.get(`/records/by-booking/${reference}/`),
  getIntakePdf: (intakeId) =>
    client.get(`/records/intake/${intakeId}/pdf/`, { responseType: 'blob' }),

  // Staff-only text translation (EN <-> 中文 for client records)
  translate: (texts, target = 'zh-CN') => client.post('/translate/', { texts, target }),
  
  // Admin - Create Booking (for call-in customers)
  adminCreateBooking: (data) => client.post('/bookings/admin/create-booking/', data),
  
  // Admin - CRM
  sendCrmEmail: (recipients, subject, message) =>
    client.post('/bookings/admin/crm/send-email/', { recipients, subject, message }),

  // SMS (TextBee) — settings are admin-only; campaigns/logs also frontdesk
  getSmsSettings: () => client.get('/sms/settings/'),
  updateSmsSettings: (data) => client.put('/sms/settings/', data),
  getSmsStatus: (checkDevice) =>
    client.get('/sms/status/', { params: checkDevice ? { check_device: 1 } : {} }),
  sendSmsTest: (phone, message) => client.post('/sms/test/', { phone, ...(message ? { message } : {}) }),
  startSmsCampaign: (recipients, message) => client.post('/sms/campaign/', { recipients, message }),
  getSmsCampaignStatus: (id) => client.get(`/sms/campaign/${id}/`),
  getSmsLogs: (category) => client.get('/sms/logs/', { params: category ? { category } : {} }),
  getSmsOptOuts: () => client.get('/sms/opt-outs/'),
  addSmsOptOut: (phone, reason) => client.post('/sms/opt-outs/', { phone, reason }),
  removeSmsOptOut: (phone) => client.delete('/sms/opt-outs/', { data: { phone } }),
  
  // Admin - Bookkeeping / Financials
  // params: { year, month, day, therapist_id }
  getBookkeeping: (params) => client.get('/bookings/admin/bookkeeping/', { params }),
  
  // Admin - Complete booking with payment
  completeBooking: (id, paymentAmount, paymentMethod) =>
    client.post(`/bookings/admin/bookings/${id}/complete/`, {
      payment_amount: paymentAmount,
      payment_method: paymentMethod,
    }),

  // Accounting / Daily Journal
  getJournal: (params) => client.get('/accounting/journal/', { params }),
  createExpense: (formData) =>
    client.post('/accounting/journal/expense/', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  createOwnerDraw: (data) => client.post('/accounting/journal/owner-draw/', data),
  deleteJournalEntry: (id) => client.delete(`/accounting/journal/${id}/`),
  getAssets: () => client.get('/accounting/assets/'),
  createAsset: (data) => client.post('/accounting/assets/', data),
  getLiabilities: () => client.get('/accounting/liabilities/'),
  createLiability: (data) => client.post('/accounting/liabilities/', data),
  getBalanceSheet: () => client.get('/accounting/balance/'),
}

export default client

