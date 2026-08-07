import { useState, useEffect } from 'react'
import { STORE } from '../../config/store'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { FaCalendarAlt, FaClock, FaUsers, FaBan, FaSignOutAlt, FaEnvelope, FaCalendarCheck, FaBars, FaTimes } from 'react-icons/fa'
import { api } from '../../api/client'
import { useAuthStore, rolePermissions } from '../../store/authStore'
import AdminNav from '../../components/AdminNav'
import { useT } from '../../i18n'

function AdminDashboard() {
  const navigate = useNavigate()
  const { user, isAuthenticated, logout } = useAuthStore()
  const { tr } = useT()
  const perms = rolePermissions(user)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [stats, setStats] = useState({
    today_bookings: 0,
    pending_bookings: 0,
    this_week_bookings: 0,
    upcoming_bookings: 0,
  })
  const [recentBookings, setRecentBookings] = useState([])
  const [loading, setLoading] = useState(true)
  
  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/admin/login')
      return
    }
    fetchData()
  }, [isAuthenticated, navigate])
  
  const fetchData = async () => {
    try {
      const [statsRes, bookingsRes] = await Promise.all([
        api.getDashboardStats(),
        api.getBookings({ limit: 5 })
      ])
      setStats(statsRes.data)
      setRecentBookings(bookingsRes.data.results || bookingsRes.data || [])
    } catch (error) {
      console.error('Error fetching dashboard data:', error)
    } finally {
      setLoading(false)
    }
  }
  
  const handleLogout = () => {
    logout()
    navigate('/admin/login')
  }
  
  if (!isAuthenticated) {
    return null
  }
  
  // Therapists and marketers land on the schedule instead of the dashboard
  if (!perms.dashboard) {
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
                    <p className="text-xs text-white/60">{tr('Admin Panel')}</p>
                  </div>
                </Link>
              </div>
              
              <AdminNav current="dashboard" onNavigate={() => setMobileMenuOpen(false)} />
              
              <div className="absolute bottom-6 left-6 right-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-full bg-zen-teal flex items-center justify-center">
                    {user?.first_name?.[0] || user?.email?.[0]?.toUpperCase() || 'A'}
                  </div>
                  <div>
                    <p className="font-medium text-sm">{user?.first_name || 'Admin'}</p>
                    <p className="text-xs text-white/60">{user?.email}</p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setMobileMenuOpen(false)
                    handleLogout()
                  }}
                  className="flex items-center gap-2 text-white/60 hover:text-white transition-colors text-sm"
                >
                  <FaSignOutAlt />
                  {tr('Sign Out')}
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
              <p className="text-xs text-white/60">{tr('Admin Panel')}</p>
            </div>
          </Link>
        </div>
        
        <AdminNav current="dashboard" onNavigate={() => setMobileMenuOpen(false)} />
        
        <div className="absolute bottom-6 left-6 right-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-full bg-zen-teal flex items-center justify-center">
              {user?.first_name?.[0] || user?.email?.[0]?.toUpperCase() || 'A'}
            </div>
            <div>
              <p className="font-medium text-sm">{user?.first_name || 'Admin'}</p>
              <p className="text-xs text-white/60">{user?.email}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 text-white/60 hover:text-white transition-colors text-sm"
          >
            <FaSignOutAlt />
            {tr('Sign Out')}
          </button>
        </div>
      </aside>
      
      {/* Main Content */}
      <main className="lg:ml-64 p-4 sm:p-6 lg:p-8">
        <div className="max-w-6xl">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-6 sm:mb-8 gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-display font-bold text-zen-navy">{tr('Dashboard')}</h1>
              <p className="text-sm sm:text-base text-zen-navy/60">{tr('Welcome back')}, {user?.first_name || 'Admin'}</p>
            </div>
            <Link to="/admin/bookings" className="btn-primary text-sm sm:text-base px-4 py-2">
              {tr('View All Bookings')}
            </Link>
          </div>
          
          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            {[
              { label: tr("Today's Bookings"), value: stats.today_bookings, icon: FaCalendarAlt, color: 'teal' },
              { label: tr('Pending'), value: stats.pending_bookings, icon: FaClock, color: 'yellow' },
              { label: tr('This Week'), value: stats.this_week_bookings, icon: FaCalendarAlt, color: 'sage' },
              { label: tr('Upcoming'), value: stats.upcoming_bookings, icon: FaUsers, color: 'navy' },
            ].map((stat, index) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                className="card"
              >
                <div className={`w-12 h-12 rounded-xl mb-4 flex items-center justify-center ${
                  stat.color === 'teal' ? 'gradient-teal' :
                  stat.color === 'sage' ? 'gradient-sage' :
                  stat.color === 'navy' ? 'gradient-navy' :
                  'bg-yellow-100'
                }`}>
                  <stat.icon className={`text-xl ${
                    stat.color === 'yellow' ? 'text-yellow-600' : 'text-white'
                  }`} />
                </div>
                <p className="text-zen-navy/60 text-sm mb-1">{stat.label}</p>
                <p className="text-3xl font-bold text-zen-navy">{stat.value}</p>
              </motion.div>
            ))}
          </div>
          
          {/* Recent Bookings */}
          <div className="card">
            <div className="flex items-center justify-between mb-4 sm:mb-6">
              <h2 className="text-lg sm:text-xl font-display font-semibold text-zen-navy">{tr('Recent Bookings')}</h2>
              <Link to="/admin/bookings" className="text-zen-teal hover:underline text-xs sm:text-sm">
                {tr('View All')} →
              </Link>
            </div>
            
            {loading ? (
              <div className="flex justify-center py-8 sm:py-12">
                <div className="w-8 h-8 border-4 border-zen-teal border-t-transparent rounded-full animate-spin" />
              </div>
            ) : recentBookings.length > 0 ? (
              <div className="overflow-x-auto -mx-4 sm:mx-0">
                <table className="w-full min-w-[600px]">
                  <thead>
                    <tr className="border-b border-zen-sand">
                      <th className="text-left py-2 sm:py-3 px-2 sm:px-4 text-xs sm:text-sm text-zen-navy/60 font-medium">Reference</th>
                      <th className="text-left py-2 sm:py-3 px-2 sm:px-4 text-xs sm:text-sm text-zen-navy/60 font-medium">Customer</th>
                      <th className="text-left py-2 sm:py-3 px-2 sm:px-4 text-xs sm:text-sm text-zen-navy/60 font-medium">Service</th>
                      <th className="text-left py-2 sm:py-3 px-2 sm:px-4 text-xs sm:text-sm text-zen-navy/60 font-medium">Date</th>
                      <th className="text-left py-2 sm:py-3 px-2 sm:px-4 text-xs sm:text-sm text-zen-navy/60 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentBookings.map((booking) => (
                      <tr key={booking.id} className="border-b border-zen-sand/50 hover:bg-zen-cream/50">
                        <td className="py-3 sm:py-4 px-2 sm:px-4 font-mono text-xs sm:text-sm text-zen-teal">{booking.reference}</td>
                        <td className="py-3 sm:py-4 px-2 sm:px-4 text-xs sm:text-base text-zen-navy">{booking.customer_name}</td>
                        <td className="py-3 sm:py-4 px-2 sm:px-4 text-xs sm:text-base text-zen-navy">{booking.service?.name}</td>
                        <td className="py-3 sm:py-4 px-2 sm:px-4 text-xs sm:text-base text-zen-navy/70">{booking.date} {booking.start_time}</td>
                        <td className="py-3 sm:py-4 px-2 sm:px-4">
                          <span className={`px-2 sm:px-3 py-1 rounded-full text-xs font-medium ${
                            booking.status === 'confirmed' ? 'bg-green-100 text-green-700' :
                            booking.status === 'pending' ? 'bg-yellow-100 text-yellow-700' :
                            booking.status === 'cancelled' ? 'bg-red-100 text-red-700' :
                            'bg-gray-100 text-gray-700'
                          }`}>
                            {booking.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-center text-zen-navy/60 py-8 sm:py-12 text-sm sm:text-base">No bookings yet</p>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}

export default AdminDashboard

