import { useParams, Link } from 'react-router-dom'
import { STORE } from '../config/store'
import { motion } from 'framer-motion'
import { FaCheckCircle, FaCalendar, FaClock, FaEnvelope } from 'react-icons/fa'
import { useBookingStore } from '../store/bookingStore'

function BookingConfirmation() {
  const { reference } = useParams()
  const { selectedService, selectedDate, selectedTime } = useBookingStore()
  
  return (
    <div className="pt-20 min-h-screen bg-zen-cream">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="card text-center"
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: 'spring' }}
            className="w-20 h-20 mx-auto mb-6 rounded-full bg-green-100 flex items-center justify-center"
          >
            <FaCheckCircle className="text-green-500 text-4xl" />
          </motion.div>
          
          <h1 className="text-3xl font-display font-bold text-zen-navy mb-4">
            Booking Confirmed!
          </h1>
          
          <p className="text-zen-navy/70 mb-8">
            Thank you for booking with {STORE.name}. We look forward to seeing you!
          </p>
          
          <div className="bg-zen-sage/10 rounded-xl p-6 mb-8">
            <div className="text-sm text-zen-navy/60 mb-2">Booking Reference</div>
            <div className="text-2xl font-bold text-zen-teal font-mono">{reference}</div>
          </div>
          
          <div className="space-y-4 text-left mb-8">
            <div className="flex items-center gap-4 p-4 bg-zen-cream rounded-xl">
              <div className="w-12 h-12 rounded-xl gradient-teal flex items-center justify-center">
                <FaCalendar className="text-white" />
              </div>
              <div>
                <div className="text-sm text-zen-navy/60">Date & Time</div>
                <div className="font-semibold text-zen-navy">
                  {selectedDate} at {selectedTime?.display || 'Scheduled time'}
                </div>
              </div>
            </div>
            
            <div className="flex items-center gap-4 p-4 bg-zen-cream rounded-xl">
              <div className="w-12 h-12 rounded-xl gradient-sage flex items-center justify-center">
                <FaClock className="text-zen-navy" />
              </div>
              <div>
                <div className="text-sm text-zen-navy/60">Service</div>
                <div className="font-semibold text-zen-navy">
                  {selectedService?.name || 'Massage Session'} - ${selectedService?.price || ''}
                </div>
              </div>
            </div>
            
            <div className="flex items-center gap-4 p-4 bg-zen-cream rounded-xl">
              <div className="w-12 h-12 rounded-xl bg-zen-navy flex items-center justify-center">
                <FaEnvelope className="text-white" />
              </div>
              <div>
                <div className="text-sm text-zen-navy/60">Confirmation</div>
                <div className="font-semibold text-zen-navy">
                  A confirmation email has been sent
                </div>
              </div>
            </div>
          </div>
          
          <div className="p-4 border border-zen-teal/30 rounded-xl bg-zen-teal/5 mb-8">
            <p className="text-sm text-zen-navy/70">
              <strong className="text-zen-navy">Reminder:</strong> Please arrive 5-10 minutes early for your appointment. 
              If you need to reschedule, please contact us at least 24 hours in advance.
            </p>
          </div>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link to="/" className="btn-secondary">
              Back to Home
            </Link>
            <Link to="/contact" className="btn-primary">
              Contact Us
            </Link>
          </div>
        </motion.div>
      </div>
    </div>
  )
}

export default BookingConfirmation


