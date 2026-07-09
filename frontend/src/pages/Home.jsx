import { Link } from 'react-router-dom'
import { STORE } from '../config/store'
import { motion } from 'framer-motion'
import { FaClock, FaHandsHelping, FaLeaf, FaStar, FaPhone, FaMapMarkerAlt } from 'react-icons/fa'

function Home() {
  return (
    <div className="pt-20">
      {/* Hero Section */}
      <section className="relative min-h-[90vh] flex items-center overflow-hidden">
        {/* Background */}
        <div className="absolute inset-0 gradient-sage opacity-30" />
        <div className="absolute inset-0 bg-[url('/images/zen-pattern.svg')] opacity-5" />
        
        {/* Floating shapes */}
        <div className="absolute top-20 right-10 w-64 h-64 rounded-full bg-zen-teal/10 blur-3xl animate-float" />
        <div className="absolute bottom-20 left-10 w-96 h-96 rounded-full bg-zen-sage/20 blur-3xl animate-float" style={{ animationDelay: '2s' }} />
        
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, x: -50 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8 }}
            >
              <span className="block max-w-2xl px-4 py-3 rounded-2xl bg-zen-teal/10 text-zen-teal font-medium text-sm sm:text-base leading-snug mb-6">
                I have a few openings available this week. You can book a session on this site or text me at {STORE.phone}.
              </span>
              <h1 className="text-5xl md:text-6xl lg:text-7xl font-display font-bold text-zen-navy leading-tight mb-6">
                Deep Tissue &
                <span className="block text-zen-teal">Pain Relief</span>
              </h1>
              <p className="text-xl text-zen-navy/70 mb-4">
                Feel better fast with targeted massage therapy focused on real results: 
                less pain, looser muscles, better mobility, and deep relaxation.
              </p>
              <p className="text-lg text-zen-navy/60 mb-8">
                📍 {STORE.addressLine1}, {STORE.city}
              </p>
              <div className="flex flex-wrap gap-4">
                <Link to="/booking" className="btn-primary">
                  Book Your Session
                </Link>
                <a href={STORE.phoneHref} className="btn-secondary flex items-center gap-2">
                  <FaPhone /> {STORE.phone}
                </a>
              </div>
              
              {/* Stats */}
              <div className="flex gap-8 mt-12">
                <div>
                  <p className="text-3xl font-bold text-zen-teal">5+</p>
                  <p className="text-sm text-zen-navy/60">Years Experience</p>
                </div>
                <div>
                  <p className="text-3xl font-bold text-zen-teal">20+</p>
                  <p className="text-sm text-zen-navy/60">Years at Location</p>
                </div>
                <div>
                  <p className="text-3xl font-bold text-zen-teal">⭐</p>
                  <p className="text-sm text-zen-navy/60">Trusted Care</p>
                </div>
              </div>
            </motion.div>
            
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="relative hidden lg:block"
            >
              <div className="relative">
                <div className="absolute inset-0 rounded-3xl gradient-teal opacity-20 blur-2xl transform rotate-6" />
                <img
                  src="/images/room1.png"
                  alt={`${STORE.name} therapy room`}
                  className="relative rounded-3xl shadow-2xl w-full object-cover"
                />
                
                {/* Floating card */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.6 }}
                  className="absolute -bottom-6 -left-6 bg-white rounded-2xl shadow-xl p-6"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full gradient-teal flex items-center justify-center">
                      <FaClock className="text-white text-xl" />
                    </div>
                    <div>
                      <p className="font-semibold text-zen-navy">Open Hours</p>
                      <p className="text-sm text-zen-navy/60">Mon - Sun: 10am - 8pm</p>
                    </div>
                  </div>
                </motion.div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>
      
      {/* About Hi Massage Section */}
      <section className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <motion.div
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
            >
              <span className="inline-block px-4 py-2 rounded-full bg-zen-sage/20 text-zen-sage-dark font-medium text-sm mb-4">
                About {STORE.name}
              </span>
              <h2 className="section-title mb-6">Relaxation & Relief in Roseville</h2>
              <p className="text-lg text-zen-navy/70 mb-6">
                {STORE.name} offers professional Swedish and deep tissue massage in a calm,
                private studio on Lead Hill Blvd. Our therapists customize each session to help
                you release tension, improve circulation, and feel refreshed.
              </p>
              
              <div className="space-y-4 mb-8">
                <div className="flex items-start gap-4 p-4 bg-zen-cream rounded-xl">
                  <div className="w-10 h-10 rounded-lg gradient-teal flex items-center justify-center flex-shrink-0">
                    <span className="text-white font-bold">1</span>
                  </div>
                  <div>
                    <h4 className="font-semibold text-zen-navy">Trigger Point Therapy</h4>
                    <p className="text-zen-navy/60 text-sm">Release knots and stubborn tight spots</p>
                  </div>
                </div>
                <div className="flex items-start gap-4 p-4 bg-zen-cream rounded-xl">
                  <div className="w-10 h-10 rounded-lg gradient-sage flex items-center justify-center flex-shrink-0">
                    <span className="text-zen-navy font-bold">2</span>
                  </div>
                  <div>
                    <h4 className="font-semibold text-zen-navy">Swedish Massage</h4>
                    <p className="text-zen-navy/60 text-sm">Circulation, relaxation, full-body reset</p>
                  </div>
                </div>
                <div className="flex items-start gap-4 p-4 bg-zen-cream rounded-xl">
                  <div className="w-10 h-10 rounded-lg bg-zen-navy flex items-center justify-center flex-shrink-0">
                    <span className="text-white font-bold">3</span>
                  </div>
                  <div>
                    <h4 className="font-semibold text-zen-navy">Fast Pain Relief</h4>
                    <p className="text-zen-navy/60 text-sm">Neck, shoulders, back, hips, and overworked muscles</p>
                  </div>
                </div>
              </div>
              
              <p className="text-zen-navy/70 italic">
                Whether you're dealing with neck and shoulder tension, low-back tightness, headaches
                from muscle stress, or everyday fatigue, we tailor each session to what your body
                needs — so you leave feeling lighter, looser, and refreshed.
              </p>
            </motion.div>
            
            <motion.div
              initial={{ opacity: 0, x: 30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="relative"
            >
              <img
                src="/images/lotion.png"
                alt="SacredEarth massage lotion"
                className="rounded-2xl shadow-lg w-full"
              />
              <div className="mt-6 p-6 bg-zen-sage/10 rounded-2xl">
                <h4 className="font-semibold text-zen-navy mb-2">Premium Products & Comfort</h4>
                <p className="text-zen-navy/70 text-sm">
                  We use high-quality SacredEarth® massage lotion—professional-grade, skin-friendly, 
                  and designed for smooth, comfortable glide without feeling heavy or greasy.
                </p>
              </div>
            </motion.div>
          </div>
        </div>
      </section>
      
      {/* Services Section */}
      <section className="py-24 bg-zen-cream">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <span className="inline-block px-4 py-2 rounded-full bg-zen-teal/10 text-zen-teal font-medium text-sm mb-4">
              Services & Pricing
            </span>
            <h2 className="section-title">Choose Your Session</h2>
            <p className="section-subtitle">
              Simple, transparent pricing for your wellness journey
            </p>
          </motion.div>
          
          <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            {/* 60 Min */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="card relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-32 h-32 gradient-sage opacity-20 rounded-full transform translate-x-16 -translate-y-16" />
              <div className="relative">
                <h3 className="text-2xl font-display font-semibold text-zen-navy mb-2">60 Minute Session</h3>
                <p className="text-zen-navy/60 mb-6">Perfect for focusing on specific areas of tension</p>
                <div className="flex items-baseline gap-2 mb-6">
                  <span className="text-5xl font-bold text-zen-teal">$70</span>
                  <span className="text-zen-navy/60">/ session</span>
                </div>
                <ul className="space-y-3 mb-8">
                  <li className="flex items-center gap-3">
                    <svg className="w-5 h-5 text-zen-teal" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    <span className="text-zen-navy/70">Personalized treatment</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <svg className="w-5 h-5 text-zen-teal" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    <span className="text-zen-navy/70">Focus area selection</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <svg className="w-5 h-5 text-zen-teal" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    <span className="text-zen-navy/70">Pressure customization</span>
                  </li>
                </ul>
                <Link to="/booking" className="btn-secondary w-full text-center block">
                  Book 60 Min
                </Link>
              </div>
            </motion.div>
            
            {/* 90 Min */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="card relative overflow-hidden border-2 border-zen-teal"
            >
              <div className="absolute top-4 right-4 px-3 py-1 bg-zen-teal text-white text-xs font-semibold rounded-full">
                BEST VALUE
              </div>
              <div className="absolute top-0 right-0 w-32 h-32 gradient-teal opacity-20 rounded-full transform translate-x-16 -translate-y-16" />
              <div className="relative">
                <h3 className="text-2xl font-display font-semibold text-zen-navy mb-2">90 Minute Session</h3>
                <p className="text-zen-navy/60 mb-6">Full body relaxation with comprehensive coverage</p>
                <div className="flex items-baseline gap-2 mb-6">
                  <span className="text-5xl font-bold text-zen-teal">$100</span>
                  <span className="text-zen-navy/60">/ session</span>
                </div>
                <ul className="space-y-3 mb-8">
                  <li className="flex items-center gap-3">
                    <svg className="w-5 h-5 text-zen-teal" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    <span className="text-zen-navy/70">Extended treatment time</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <svg className="w-5 h-5 text-zen-teal" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    <span className="text-zen-navy/70">Full body coverage</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <svg className="w-5 h-5 text-zen-teal" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    <span className="text-zen-navy/70">Multiple techniques</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <svg className="w-5 h-5 text-zen-teal" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    <span className="text-zen-navy/70">Deeper relaxation</span>
                  </li>
                </ul>
                <Link to="/booking" className="btn-primary w-full text-center block">
                  Book 90 Min
                </Link>
              </div>
            </motion.div>
          </div>
          
          {/* Couples massage note */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="mt-12 text-center"
          >
            <div className="inline-block bg-white rounded-2xl shadow-lg p-6">
              <p className="text-zen-navy font-medium">
                💑 <strong>Couples Massage Available</strong> — Perfect for birthdays, anniversaries, 
                date day, or simply relaxing together.
              </p>
              <p className="text-zen-navy/60 text-sm mt-2">Call/text {STORE.phone} to inquire</p>
            </div>
          </motion.div>
        </div>
      </section>
      
      {/* Environment Section */}
      <section className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <span className="inline-block px-4 py-2 rounded-full bg-zen-sage/20 text-zen-sage-dark font-medium text-sm mb-4">
              Our Space
            </span>
            <h2 className="section-title">Clean, Relaxing, Private Setting</h2>
            <p className="section-subtitle">
              Your session is provided in a comfortable environment with a private restroom
            </p>
          </motion.div>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { src: '/images/setting-room.png', alt: 'Massage treatment room' },
              { src: '/images/setting-waiting.png', alt: 'Private treatment and waiting area' },
              { src: '/images/setting-building.png', alt: `${STORE.name} building exterior` },
              { src: '/images/setting-restroom.png', alt: 'Private restroom' },
            ].map((img, index) => (
              <motion.div
                key={img.src}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
              >
                <img
                  src={img.src}
                  alt={img.alt}
                  className="rounded-2xl shadow-lg w-full h-64 object-cover hover:scale-105 transition-transform duration-300"
                />
              </motion.div>
            ))}
          </div>
        </div>
      </section>
      
      {/* Location Section */}
      <section className="py-24 bg-zen-cream">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
            >
              <span className="inline-block px-4 py-2 rounded-full bg-zen-navy/10 text-zen-navy font-medium text-sm mb-4">
                Location
              </span>
              <h2 className="section-title mb-6">Find Us in {STORE.city}</h2>
              <p className="text-lg text-zen-navy/70 mb-6">
                {STORE.name} is now located at <strong>{STORE.addressLine1}</strong> in {STORE.city} — 
                a clean, relaxing, private studio with easy parking.
              </p>
              
              <div className="space-y-4 mb-8">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl gradient-teal flex items-center justify-center flex-shrink-0">
                    <FaMapMarkerAlt className="text-white text-xl" />
                  </div>
                  <div>
                    <p className="font-semibold text-zen-navy">Address</p>
                    <p className="text-zen-navy/70">{STORE.addressFull}</p>
                                      </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl gradient-sage flex items-center justify-center flex-shrink-0">
                    <FaPhone className="text-zen-navy text-xl" />
                  </div>
                  <div>
                    <p className="font-semibold text-zen-navy">Call or Text</p>
                    <a href={STORE.phoneHref} className="text-zen-teal hover:underline text-lg font-medium">
                      {STORE.phone}
                    </a>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-zen-navy flex items-center justify-center flex-shrink-0">
                    <FaClock className="text-white text-xl" />
                  </div>
                  <div>
                    <p className="font-semibold text-zen-navy">Hours</p>
                    <p className="text-zen-navy/70">Monday - Sunday: 10am - 8pm</p>
                  </div>
                </div>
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
              className="w-full min-w-0"
            >
              <div className="overflow-hidden rounded-2xl bg-slate-100/60 shadow-lg ring-1 ring-black/5">
                <img
                  width={1024}
                  height={520}
                  src="/images/map.png?v=20260706"
                  alt={`Map showing ${STORE.name} at ${STORE.addressFull}`}
                  className="mx-auto block h-auto w-full max-h-[min(20rem,52vh)] object-contain object-center sm:max-h-[min(24rem,45vh)] md:max-h-[26rem] lg:max-h-none"
                  sizes="(max-width: 1023px) 100vw, 50vw"
                  loading="lazy"
                  decoding="async"
                />
              </div>
            </motion.div>
          </div>
        </div>
      </section>
      
      {/* CTA Section */}
      <section className="py-24 gradient-navy relative overflow-hidden">
        <div className="absolute inset-0 bg-[url('/images/zen-pattern.svg')] opacity-5" />
        <div className="absolute top-0 left-1/4 w-96 h-96 rounded-full bg-zen-teal/20 blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-64 h-64 rounded-full bg-zen-sage/20 blur-3xl" />
        
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <div className="mx-auto max-w-2xl px-6 py-3 rounded-2xl bg-yellow-400/20 text-yellow-300 font-medium text-sm sm:text-base leading-relaxed mb-6">
              I have a few openings available this week. You can book a session on this site or text me at {STORE.phone}.
            </div>
            <h2 className="text-4xl md:text-5xl font-display font-bold text-white mb-6">
              Ready to Feel Better?
            </h2>
            <p className="text-xl text-white/80 mb-10 max-w-2xl mx-auto">
              Book your massage session today. Less pain, looser muscles, better mobility, 
              and deep relaxation await you.
            </p>
            <div className="flex flex-wrap justify-center gap-4">
              <Link to="/booking" className="inline-block px-10 py-5 bg-zen-teal text-white font-semibold rounded-full hover:bg-zen-teal-light transition-all duration-300 shadow-lg hover:shadow-xl hover:-translate-y-1 text-lg">
                Book Online Now
              </Link>
              <a href={STORE.phoneHref} className="inline-block px-10 py-5 bg-white text-zen-navy font-semibold rounded-full hover:bg-zen-cream transition-all duration-300 shadow-lg text-lg">
                Call {STORE.phone}
              </a>
            </div>
            <p className="text-white/60 mt-6 text-sm">
              📍 {STORE.addressFull}
            </p>
          </motion.div>
        </div>
      </section>
    </div>
  )
}

export default Home
