// Shared staff portal layout: brand header, role-aware navigation
import { STORE } from '../config/store'
// (AdminNav), EN/中文 switch, home + sign out. Renders a fixed sidebar on
// desktop and a hamburger drawer on mobile so every staff page — admin,
// therapist or marketer — always has a way back to the menu.
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { FaBars, FaTimes, FaSignOutAlt, FaHome } from 'react-icons/fa'
import { useAuthStore, rolePermissions, staffHomePath } from '../store/authStore'
import AdminNav from './AdminNav'
import { useT } from '../i18n'

function SidebarContent({ current, onNavigate }) {
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()
  const { tr } = useT()
  const perms = rolePermissions(user)

  const handleLogout = () => {
    onNavigate?.()
    logout()
    navigate('/admin-login')
  }

  return (
    <div className="flex flex-col h-full">
      <div className="mb-8">
        <Link to={staffHomePath(user)} className="block" onClick={onNavigate}>
          <h1 className="font-display font-bold text-lg">{STORE.name}</h1>
          <p className="text-xs text-white/60">
            {perms.admin ? tr('Admin Panel') : tr('Staff Panel')}
          </p>
        </Link>
        {user?.first_name && (
          <p className="text-xs text-white/40 mt-1">{user.first_name}</p>
        )}
      </div>

      <Link
        to={staffHomePath(user)}
        onClick={onNavigate}
        className="flex items-center gap-3 px-4 py-3 mb-2 rounded-xl bg-white/5 hover:bg-white/15 text-white/80 hover:text-white transition-colors"
      >
        <FaHome /> {tr('Home')}
      </Link>

      <div className="flex-1 overflow-y-auto">
        <AdminNav current={current} onNavigate={onNavigate} />
      </div>

      <button
        onClick={handleLogout}
        className="flex items-center gap-3 px-4 py-3 mt-4 rounded-xl text-white/60 hover:text-white hover:bg-white/10 transition-colors text-sm"
      >
        <FaSignOutAlt /> {tr('Sign Out')}
      </button>
    </div>
  )
}

function StaffShell({ current, children }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const { lang } = useT()

  return (
    <div className={`pt-20 lg:pt-8 min-h-screen bg-zen-cream lg:pl-64 staff-portal lang-${lang}`}>
      {/* Mobile hamburger */}
      <button
        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        className="lg:hidden fixed top-4 left-4 z-50 p-2 bg-zen-navy text-white rounded-lg shadow-lg"
        aria-label="Home"
      >
        {mobileMenuOpen ? <FaTimes size={20} /> : <FaBars size={20} />}
      </button>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden fixed inset-0 bg-black/50 z-40"
            />
            <motion.aside
              initial={{ x: -256 }} animate={{ x: 0 }} exit={{ x: -256 }}
              transition={{ type: 'tween', duration: 0.3 }}
              className="lg:hidden fixed left-0 top-0 bottom-0 w-64 bg-zen-navy text-white p-6 z-50 overflow-y-auto"
            >
              <SidebarContent current={current} onNavigate={() => setMobileMenuOpen(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Desktop sidebar */}
      <aside className="hidden lg:block fixed left-0 top-0 bottom-0 w-64 bg-zen-navy text-white p-6 overflow-y-auto z-30">
        <SidebarContent current={current} />
      </aside>

      {children}
    </div>
  )
}

export default StaffShell
