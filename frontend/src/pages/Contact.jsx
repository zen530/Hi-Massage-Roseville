import { motion } from 'framer-motion'
import { STORE } from '../config/store'
import { FaMapMarkerAlt, FaPhone, FaClock } from 'react-icons/fa'

function Contact() {
  return (
    <div className="pt-20 min-h-screen bg-zen-cream">
      {/* Hero */}
      <section className="py-16 gradient-navy relative overflow-hidden">
        <div className="absolute inset-0 bg-[url('/images/zen-pattern.svg')] opacity-5" />
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <h1 className="text-4xl md:text-5xl font-display font-bold text-white mb-4">
              Contact {STORE.name}
            </h1>
            <p className="text-xl text-white/80">
              Ready to feel better? Reach out to schedule your appointment.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Contact Info */}
      <section className="py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl font-display font-bold text-zen-navy mb-3">
              Get in Touch
            </h2>
            <p className="text-zen-navy/60 max-w-2xl mx-auto">
              Call, text, or book online. We are happy to help you find a time that works.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-6 mb-12">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 }}
              className="card flex flex-col items-center text-center"
            >
              <div className="w-14 h-14 rounded-xl gradient-teal flex items-center justify-center mb-4">
                <FaPhone className="text-white text-2xl" />
              </div>
              <h3 className="text-lg font-semibold text-zen-navy mb-2">Call or Text</h3>
              <a
                href={STORE.phoneHref}
                className="text-2xl font-bold text-zen-teal hover:underline"
              >
                {STORE.phone}
              </a>
              <p className="text-zen-navy/60 text-sm mt-2">
                Best way to reach {STORE.name} for appointments
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="card flex flex-col items-center text-center"
            >
              <div className="w-14 h-14 rounded-xl gradient-sage flex items-center justify-center mb-4">
                <FaMapMarkerAlt className="text-zen-navy text-2xl" />
              </div>
              <h3 className="text-lg font-semibold text-zen-navy mb-2">Location</h3>
              <p className="text-lg font-medium text-zen-navy">{STORE.addressLine1}</p>
              <p className="text-zen-navy/80">{STORE.addressLine2}</p>
              <a
                href={STORE.mapsLink}
                target="_blank"
                rel="noopener noreferrer"
                className="text-zen-teal hover:underline text-sm mt-3 inline-block"
              >
                Get Directions →
              </a>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
              className="card"
            >
              <div className="flex flex-col items-center text-center mb-4">
                <div className="w-14 h-14 rounded-xl bg-zen-navy flex items-center justify-center mb-4">
                  <FaClock className="text-white text-2xl" />
                </div>
                <h3 className="text-lg font-semibold text-zen-navy">Hours</h3>
              </div>
              <div className="space-y-2 text-sm">
                {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((day) => (
                  <div key={day} className="flex justify-between items-center py-1.5 border-b border-gray-100 last:border-0">
                    <span className="text-zen-navy font-medium">{day}</span>
                    <span className="text-zen-teal font-medium">10:00 AM - 8:00 PM</span>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>

          <div className="grid lg:grid-cols-2 gap-8 mb-12">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 }}
              className="card"
            >
              <h3 className="text-xl font-semibold text-zen-navy mb-3">About Our Location</h3>
              <p className="text-zen-navy/70">
                {STORE.name} is located at <strong>{STORE.addressLine1}</strong> in {STORE.city},
                with easy parking and a comfortable, quiet space.
              </p>
              <p className="text-zen-navy/70 mt-3">
                Your session is provided in a clean, relaxing, private setting with a private restroom.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.25 }}
              className="card gradient-teal text-white flex flex-col justify-center"
            >
              <h3 className="text-xl font-semibold mb-3">Ready to Book?</h3>
              <p className="text-white/90 mb-6">
                Schedule your massage session today and experience the relief you deserve.
              </p>
              <div className="flex flex-wrap gap-3">
                <a
                  href="/booking"
                  className="px-6 py-3 bg-white text-zen-teal font-semibold rounded-full hover:bg-zen-cream transition-colors"
                >
                  Book Online
                </a>
                <a
                  href={STORE.phoneHref}
                  className="px-6 py-3 bg-white/20 text-white font-semibold rounded-full hover:bg-white/30 transition-colors"
                >
                  Call Now
                </a>
              </div>
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="rounded-2xl overflow-hidden shadow-lg bg-white"
          >
            <iframe
              title={`${STORE.name} Location`}
              src={STORE.mapsEmbed}
              width="100%"
              height="360"
              style={{ border: 0 }}
              allowFullScreen=""
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </motion.div>
        </div>
      </section>

      {/* Promo Banner */}
      <section className="py-12 bg-yellow-50 border-y border-yellow-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
          >
            <p className="text-lg text-yellow-800 leading-relaxed">
              I have a few openings available this week. You can book a session on this site or text me at {STORE.phone}.
            </p>
          </motion.div>
        </div>
      </section>
    </div>
  )
}

export default Contact
