// Shared role-aware navigation for the staff portal.
// Admin sees everything; therapist sees Schedule + Client Records;
// marketer sees Schedule + CRM. Includes the employee-only EN/中文 switch.
import { Link } from 'react-router-dom'
import {
  FaCalendarAlt, FaClock, FaCalendarWeek, FaBan, FaEnvelope,
  FaUserFriends, FaChartLine, FaNotesMedical, FaGlobe
} from 'react-icons/fa'
import { useAuthStore, rolePermissions } from '../store/authStore'
import { useT } from '../i18n'

const NAV_ITEMS = [
  { key: 'dashboard', to: '/admin', icon: FaCalendarAlt, label: 'Dashboard' },
  { key: 'bookings', to: '/admin/bookings', icon: FaClock, label: 'Bookings' },
  { key: 'schedule', to: '/admin/schedule', icon: FaCalendarWeek, label: 'Schedule' },
  { key: 'therapists', to: '/admin/therapists', icon: FaUserFriends, label: 'Therapists and Frontdesk' },
  { key: 'records', to: '/admin/records', icon: FaNotesMedical, label: 'Client Records' },
  { key: 'blockedSlots', to: '/admin/blocked-slots', icon: FaBan, label: 'Blocked Slots' },
  { key: 'crm', to: '/admin/crm', icon: FaEnvelope, label: 'CRM / Email' },
  { key: 'financials', to: '/admin/financials', icon: FaChartLine, label: 'Financials' },
]

export function LangSwitcher({ className = '' }) {
  const { lang, toggle } = useT()
  return (
    <button
      onClick={toggle}
      className={`flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors text-sm ${className}`}
      title="Switch language / 切换语言"
    >
      <FaGlobe />
      {lang === 'en' ? '中文' : 'English'}
    </button>
  )
}

function AdminNav({ current, onNavigate }) {
  const { user } = useAuthStore()
  const { tr } = useT()
  const perms = rolePermissions(user)

  return (
    <nav className="space-y-2">
      {NAV_ITEMS.filter((item) => perms[item.key]).map(({ key, to, icon: Icon, label }) => (
        <Link
          key={key}
          to={to}
          onClick={onNavigate}
          className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-colors ${
            current === key
              ? 'bg-white/10 text-white'
              : 'hover:bg-white/10 text-white/70 hover:text-white'
          }`}
        >
          <Icon />
          {tr(label)}
        </Link>
      ))}
      <div className="pt-3">
        <LangSwitcher />
      </div>
    </nav>
  )
}

export default AdminNav
