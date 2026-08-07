import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { STORE } from '../config/store'
import { motion, AnimatePresence } from 'framer-motion'
import { HiMenu, HiX } from 'react-icons/hi'
import { PSTClockCompact } from './PSTClock'

function Navbar() {
  const [isOpen, setIsOpen] = useState(false)
  const location = useLocation()
  
  const navLinks = [
    { path: '/', label: 'Home' },
    { path: '/booking', label: 'Book Now' },
    { path: '/contact', label: 'Contact' },
  ]
  
  const isActive = (path) => location.pathname === path
  
  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-zen-cream/95 backdrop-blur-md shadow-sm border-b border-zen-sand/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-20">
          {/* Logo */}
          <Link to="/" className="flex items-center space-x-3">
            <img 
              src="/images/logo.png?v=20260709b" 
              alt={`${STORE.name} ${STORE.city}`} 
              className="h-14 w-auto max-w-[180px] object-contain"
            />
            <div className="hidden sm:block">
              <h1 className="text-xl font-display font-bold text-zen-navy">{STORE.name}</h1>
              <p className="text-xs text-zen-navy/60">{STORE.city}</p>
            </div>
          </Link>
          
          {/* Desktop Nav */}
          <div className="hidden md:flex items-center space-x-8">
            {/* Real-time PST Clock */}
            <PSTClockCompact />
            
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className={`font-medium transition-colors ${
                  isActive(link.path) 
                    ? 'text-zen-teal' 
                    : 'text-zen-navy hover:text-zen-teal'
                }`}
              >
                {link.label}
              </Link>
            ))}
            <Link to="/booking" className="btn-accent py-3 px-6 text-sm">
              Book Session
            </Link>
          </div>
          
          {/* Mobile menu button */}
          <button
            className="md:hidden p-2 text-zen-navy"
            onClick={() => setIsOpen(!isOpen)}
          >
            {isOpen ? <HiX size={24} /> : <HiMenu size={24} />}
          </button>
        </div>
      </div>
      
      {/* Mobile Nav */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden bg-white border-t"
          >
            <div className="px-4 py-4 space-y-3">
              {/* Mobile PST Clock */}
              <div className="pb-2 border-b border-zen-sand mb-2">
                <PSTClockCompact className="text-sm" />
              </div>
              
              {navLinks.map((link) => (
                <Link
                  key={link.path}
                  to={link.path}
                  onClick={() => setIsOpen(false)}
                  className={`block py-2 font-medium ${
                    isActive(link.path) 
                      ? 'text-zen-teal' 
                      : 'text-zen-navy'
                  }`}
                >
                  {link.label}
                </Link>
              ))}
              <Link 
                to="/booking" 
                onClick={() => setIsOpen(false)}
                className="btn-accent block text-center py-3"
              >
                Book Session
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  )
}

export default Navbar

