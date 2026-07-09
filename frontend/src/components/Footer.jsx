import { Link } from 'react-router-dom'
import { STORE } from '../config/store'
import { FaPhone, FaMapMarkerAlt, FaClock, FaFacebook } from 'react-icons/fa'

function Footer() {
  return (
    <footer className="bg-zen-navy text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-12">
          {/* Brand */}
          <div className="col-span-1 md:col-span-2">
            <div className="flex items-center gap-3 mb-4">
              <img src="/images/logo.png?v=20260706" alt={`${STORE.name} ${STORE.city}`} className="h-12 w-12 object-contain" />
              <h3 className="text-2xl font-display font-bold">{STORE.name}</h3>
            </div>
            <p className="text-white/70 mb-6 max-w-md">
              {STORE.tagline}. Feel better fast with targeted 
              massage therapy focused on real results: less pain, looser muscles, better mobility, 
              and deep relaxation.
            </p>
            <p className="text-sm text-zen-teal mb-6">
              {`Serving ${STORE.city} since ${STORE.since}`}
            </p>
            {/* Social Media Icons */}
            <div className="flex items-center gap-4">
              <a 
                href={STORE.facebook} 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-white/70 hover:text-[#1877F2] transition-colors"
                aria-label="Visit us on Facebook"
              >
                <FaFacebook className="w-6 h-6" />
              </a>
              <a 
                href="https://www.yelp.com/biz/james-massage-yuba-city" 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-white/70 hover:text-[#D32323] transition-colors"
                aria-label="Visit us on Yelp"
              >
                <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
                  <path d="M12 2l2.4 7.2h7.6l-6 4.8 2.4 7.2L12 16.8l-6 4.8 2.4-7.2-6-4.8h7.6L12 2z"/>
                </svg>
              </a>
            </div>
          </div>
          
          {/* Quick Links */}
          <div>
            <h4 className="text-lg font-semibold mb-4">Quick Links</h4>
            <ul className="space-y-3">
              <li><Link to="/" className="text-white/70 hover:text-zen-teal transition-colors">Home</Link></li>
              <li><Link to="/booking" className="text-white/70 hover:text-zen-teal transition-colors">Book Session</Link></li>
              <li><Link to="/contact" className="text-white/70 hover:text-zen-teal transition-colors">Contact</Link></li>
              <li><Link to="/admin/login" className="text-white/70 hover:text-zen-teal transition-colors">Admin</Link></li>
            </ul>
          </div>
          
          {/* Contact */}
          <div>
            <h4 className="text-lg font-semibold mb-4">Contact</h4>
            <ul className="space-y-3">
              <li className="flex items-start space-x-3">
                <FaMapMarkerAlt className="text-zen-teal mt-1 flex-shrink-0" />
                <span className="text-white/70">{STORE.addressLine1}<br />{STORE.addressLine2}</span>
              </li>
              <li className="flex items-center space-x-3">
                <FaPhone className="text-zen-teal flex-shrink-0" />
                <a href={STORE.phoneHref} className="text-white/70 hover:text-zen-teal">{STORE.phone}</a>
              </li>
              <li className="flex items-center space-x-3">
                <FaClock className="text-zen-teal flex-shrink-0" />
                <span className="text-white/70">Mon - Sun: 10am - 8pm</span>
              </li>
            </ul>
          </div>
        </div>
        
        {/* Bottom */}
        <div className="mt-12 pt-8 border-t border-white/10 text-center text-white/50 text-sm">
          <p>&copy; {new Date().getFullYear()} {STORE.name}. All rights reserved.</p>
        </div>
      </div>
    </footer>
  )
}

export default Footer
