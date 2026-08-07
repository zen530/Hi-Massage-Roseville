import { Routes, Route } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import Layout from './components/Layout'
import Home from './pages/Home'
import Booking from './pages/Booking'
import BookingConfirmation from './pages/BookingConfirmation'
import Questionnaire from './pages/Questionnaire'
import Contact from './pages/Contact'
import Intake from './pages/Intake'
import AdminLogin from './pages/admin/AdminLogin'
import AdminDashboard from './pages/admin/AdminDashboard'
import AdminBookings from './pages/admin/AdminBookings'
import AdminBlockedSlots from './pages/admin/AdminBlockedSlots'
import AdminSchedule from './pages/admin/AdminSchedule'
import AdminCRM from './pages/admin/AdminCRM'
import AdminTherapists from './pages/admin/AdminTherapists'
import AdminFinancials from './pages/admin/AdminFinancials'
import AdminRecords from './pages/admin/AdminRecords'
import { LangDocument } from './i18n'

function App() {
  return (
    <>
      <LangDocument />
      <Toaster 
        position="top-right"
        toastOptions={{
          style: {
            background: '#003D75',
            color: '#fff',
            borderRadius: '12px',
          },
          success: {
            iconTheme: {
              primary: '#00539C',
              secondary: '#fff',
            },
          },
        }}
      />
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="booking" element={<Booking />} />
          <Route path="booking/confirmation/:reference" element={<BookingConfirmation />} />
          <Route path="booking/questionnaire/:reference" element={<Questionnaire />} />
          <Route path="contact" element={<Contact />} />
          <Route path="intake" element={<Intake />} />
        </Route>
        <Route path="/admin-login" element={<AdminLogin />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/admin/bookings" element={<AdminBookings />} />
        <Route path="/admin/blocked-slots" element={<AdminBlockedSlots />} />
        <Route path="/admin/schedule" element={<AdminSchedule />} />
        <Route path="/admin/crm" element={<AdminCRM />} />
        <Route path="/admin/therapists" element={<AdminTherapists />} />
        <Route path="/admin/financials" element={<AdminFinancials />} />
        <Route path="/admin/records" element={<AdminRecords />} />
      </Routes>
    </>
  )
}

export default App

