import { Link } from 'react-router-dom'
import { STORE, SERVICE_CATALOG } from '../config/store'
import { motion } from 'framer-motion'
import { FaClock, FaPhone, FaMapMarkerAlt, FaArrowRight } from 'react-icons/fa'

const GALLERY = [
  { src: '/images/massage-room-1.png', alt: 'Hi Massage treatment room' },
  { src: '/images/massage-room-2.png', alt: 'Hi Massage private suite' },
  { src: '/images/lobby.png', alt: 'Hi Massage lobby' },
  { src: '/images/frontdesk.png', alt: 'Hi Massage front desk' },
]

const FEATURES = [
  { title: 'Swedish Massage', desc: 'Long, flowing strokes for circulation, calm, and full-body relaxation' },
  { title: 'Deep Tissue Massage', desc: 'Focused pressure to release chronic tension and stubborn knots' },
  { title: 'Customized Sessions', desc: 'Every visit tailored to your pressure preference and focus areas' },
]

const HIGHLIGHTS = [
  'Swedish & Deep Tissue massage',
  'Private treatment rooms',
  'Open 7 days · 10am – 9pm',
]

function Home() {
  return (
    <div className="pt-20">
      {/* ── HERO ── warm-to-cool gradient, peach CTA only */}
      <section className="section-hero min-h-[88vh] flex items-center">
        <div className="absolute top-16 right-0 w-72 h-72 rounded-full blur-3xl pointer-events-none" style={{ background: 'rgba(19, 135, 192, 0.08)' }} />
        <div className="absolute bottom-10 left-0 w-80 h-80 rounded-full blur-3xl pointer-events-none" style={{ background: 'rgba(244, 82, 13, 0.1)' }} />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            <motion.div
              initial={{ opacity: 0, x: -40 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.7 }}
            >
              <span className="section-eyebrow mb-5">
                Roseville&apos;s Neighborhood Spa
              </span>

              <h1 className="text-5xl md:text-6xl lg:text-7xl font-display font-bold text-zen-navy leading-[1.1] mb-6">
                Relax. Restore.
                <span className="block text-zen-teal mt-1">Feel Your Best.</span>
              </h1>

              <p className="text-lg md:text-xl text-zen-navy/70 mb-6 leading-relaxed">
                At {STORE.name}, every session is customized to you — gentle Swedish strokes
                or focused deep tissue work to melt stress and ease sore muscles.
              </p>

              <p className="flex items-start gap-2 text-zen-navy/60 mb-8">
                <FaMapMarkerAlt className="text-zen-teal mt-1 flex-shrink-0" />
                {STORE.addressFull}
              </p>

              <div className="flex flex-wrap gap-4 mb-8">
                <Link to="/booking" className="btn-accent">Book Your Session</Link>
                <a href={STORE.phoneHref} className="btn-secondary flex items-center gap-2">
                  <FaPhone /> {STORE.phone}
                </a>
              </div>

              <ul className="hero-highlights">
                {HIGHLIGHTS.map((item) => (
                  <li key={item}>
                    <span className="hero-bullet" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.7, delay: 0.15 }}
              className="relative hidden lg:block"
            >
              <div className="absolute -inset-3 rounded-3xl bg-zen-teal/10 blur-sm" />
              <img
                src="/images/hero.png"
                alt={`${STORE.name} spa in Roseville`}
                className="relative rounded-3xl shadow-xl w-full object-cover ring-1 ring-zen-sand"
              />
              <div className="absolute -bottom-5 -left-5 info-card flex items-center gap-4 !p-5">
                <div className="icon-circle !w-11 !h-11 !rounded-full">
                  <FaClock className="text-lg" />
                </div>
                <div>
                  <p className="font-semibold text-zen-navy text-sm">Open Daily</p>
                  <p className="text-xs text-zen-navy/60">{STORE.hoursShort}</p>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ── ABOUT ── white, blue accents throughout */}
      <section className="py-20 lg:py-28 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-14 lg:gap-20 items-center">
            <motion.div
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
            >
              <span className="section-eyebrow mb-4">About {STORE.name}</span>
              <h2 className="section-title mb-5">Your Roseville Wellness Destination</h2>
              <p className="text-lg text-zen-navy/70 mb-8 leading-relaxed">
                {STORE.name} is a welcoming massage spa on Lead Hill Blvd. Step into our clean,
                quiet space and let our skilled therapists help you unwind — whether you need
                a full-body reset or targeted work on shoulders, back, and hips.
              </p>

              <div className="space-y-3 mb-8">
                {FEATURES.map((f, i) => (
                  <div key={f.title} className="feature-card">
                    <div className="icon-circle-sm">{i + 1}</div>
                    <div>
                      <h4 className="font-semibold text-zen-navy">{f.title}</h4>
                      <p className="text-zen-navy/60 text-sm mt-0.5">{f.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              <p className="text-zen-navy/65 italic border-l-4 border-zen-teal pl-4">
                From your first greeting at our front desk to the moment you leave,
                {STORE.name} is built around comfort, professionalism, and results you can feel.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
            >
              <img
                src="/images/massage-room-3.png"
                alt={`${STORE.name} treatment room`}
                className="rounded-2xl shadow-lg w-full object-cover ring-1 ring-zen-sand"
              />
              <div className="info-card mt-5 border-l-4 border-l-zen-teal">
                <h4 className="font-semibold text-zen-navy mb-1.5">A Calm Space Just for You</h4>
                <p className="text-zen-navy/65 text-sm leading-relaxed">
                  Private treatment rooms, a comfortable lobby, and a friendly team at {STORE.addressLine1}.
                </p>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ── SERVICES ── menu-style pricing (not clickable cards) + strong book CTA */}
      <section className="py-20 lg:py-28 section-warm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-10"
          >
            <span className="section-eyebrow mb-4">Services &amp; Pricing</span>
            <h2 className="section-title mb-3">Our Menu</h2>
            <p className="section-subtitle mb-4">
              Transparent pricing — no surprises at checkout
            </p>
            <p className="text-sm text-zen-navy/55 max-w-md mx-auto">
              This is our price list for reference. Use the buttons below to book online.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="service-menu max-w-4xl mx-auto"
          >
            {SERVICE_CATALOG.map((group, index) => (
              <div
                key={group.title}
                className={`service-menu-row ${index === 0 ? 'service-menu-row-first' : ''}`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 mb-4">
                  <h3 className="text-lg sm:text-xl font-display font-semibold text-zen-navy">
                    {group.title}
                  </h3>
                  <Link to="/booking" className="service-book-link">
                    Book this <FaArrowRight className="text-xs" />
                  </Link>
                </div>
                <ul className="space-y-2.5">
                  {group.items.map((item) => (
                    <li
                      key={`${group.title}-${item.name || item.duration}`}
                      className="price-row"
                    >
                      <span className="price-label">
                        {item.name || `${item.duration} minutes`}
                        {item.note ? ` (${item.note})` : ''}
                      </span>
                      <span className="price-dots" aria-hidden="true" />
                      <span className="price-amount">${item.price}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="booking-cta-banner mt-12 max-w-4xl mx-auto"
          >
            <div className="relative z-10">
              <p className="text-white/80 text-sm font-semibold uppercase tracking-wider mb-2">
                Ready when you are
              </p>
              <h3 className="text-2xl sm:text-3xl font-display font-bold text-white mb-3">
                Book Your Session Today
              </h3>
              <p className="text-white/85 mb-7 max-w-lg mx-auto">
                Pick your service, choose a therapist &amp; time — online booking takes under 2 minutes.
              </p>
              <div className="flex flex-wrap justify-center gap-4">
                <Link to="/booking" className="btn-accent !px-12 !py-4 !text-lg !shadow-xl">
                  Book Online Now
                </Link>
                <a
                  href={STORE.phoneHref}
                  className="inline-flex items-center gap-2 px-10 py-4 bg-white/15 text-white font-semibold rounded-full border-2 border-white/40 hover:bg-white/25 transition-all text-lg backdrop-blur-sm"
                >
                  <FaPhone className="text-sm" /> {STORE.phone}
                </a>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── GALLERY ── white, clean grid */}
      <section className="py-20 lg:py-28 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-14"
          >
            <span className="section-eyebrow mb-4">Our Space</span>
            <h2 className="section-title mb-3">See {STORE.name}</h2>
            <p className="section-subtitle">
              Clean treatment rooms and a welcoming lobby in Roseville
            </p>
          </motion.div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {GALLERY.map((img, index) => (
              <motion.div
                key={img.src}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.07 }}
              >
                <img src={img.src} alt={img.alt} className="gallery-img" />
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── LOCATION ── cool blue tint, all blue icon circles */}
      <section className="py-20 lg:py-28 section-cool">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            <motion.div
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
            >
              <span className="section-eyebrow mb-4">Location</span>
              <h2 className="section-title mb-5">Visit Us in {STORE.city}</h2>
              <p className="text-lg text-zen-navy/70 mb-8">
                Conveniently located at <strong className="text-zen-navy">{STORE.addressLine1}</strong> with
                easy parking and a private setting for every session.
              </p>

              <div className="space-y-4 mb-8">
                {[
                  { icon: <FaMapMarkerAlt />, label: 'Address', value: STORE.addressFull },
                  { icon: <FaPhone />, label: 'Call or Text', value: STORE.phone, href: STORE.phoneHref },
                  { icon: <FaClock />, label: 'Hours', value: STORE.hoursShort },
                ].map((item) => (
                  <div key={item.label} className="feature-card !py-4">
                    <div className="icon-circle !w-11 !h-11">{item.icon}</div>
                    <div>
                      <p className="font-semibold text-zen-navy text-sm">{item.label}</p>
                      {item.href ? (
                        <a href={item.href} className="text-zen-teal hover:underline font-medium">
                          {item.value}
                        </a>
                      ) : (
                        <p className="text-zen-navy/65 text-sm">{item.value}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <a
                href={STORE.mapsLink}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary inline-flex items-center gap-2"
              >
                Get Directions →
              </a>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="rounded-2xl overflow-hidden shadow-lg ring-1 ring-zen-sand"
            >
              <iframe
                title={`${STORE.name} location map`}
                src={STORE.mapsEmbed}
                width="100%"
                height="400"
                style={{ border: 0 }}
                allowFullScreen=""
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </motion.div>
          </div>
        </div>
      </section>

      {/* ── CTA ── navy gradient, peach book + white call */}
      <section className="py-20 lg:py-28 gradient-navy relative overflow-hidden">
        <div className="absolute inset-0 bg-zen-teal/10 pointer-events-none" />
        <div className="relative max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-4xl md:text-5xl font-display font-bold text-white mb-5">
              Ready to Relax at {STORE.name}?
            </h2>
            <p className="text-lg text-white/75 mb-10 leading-relaxed">
              Book online or call {STORE.phone}. We look forward to welcoming you to our Roseville spa.
            </p>
            <div className="flex flex-wrap justify-center gap-4">
              <Link to="/booking" className="btn-accent !px-10 !py-4 text-lg">
                Book Online Now
              </Link>
              <a
                href={STORE.phoneHref}
                className="inline-block px-10 py-4 bg-white text-zen-navy font-semibold rounded-full hover:bg-zen-cream transition-all shadow-md text-lg"
              >
                Call {STORE.phone}
              </a>
            </div>
            <p className="text-white/50 mt-8 text-sm flex items-center justify-center gap-2">
              <FaMapMarkerAlt className="text-zen-red" />
              {STORE.addressFull}
            </p>
          </motion.div>
        </div>
      </section>
    </div>
  )
}

export default Home
