import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { format, addDays, startOfWeek, isSameDay } from 'date-fns'
import { FaClock, FaChevronLeft, FaChevronRight, FaCheck } from 'react-icons/fa'
import toast from 'react-hot-toast'
import { api } from '../api/client'
import { useBookingStore } from '../store/bookingStore'
import { groupServicesByMenu, STORE } from '../config/store'

// Helper function to get current PST date
const getPSTDate = () => {
  const now = new Date()
  const pstString = now.toLocaleString('en-US', { timeZone: 'America/Los_Angeles' })
  return new Date(pstString)
}

// Helper to check if a date is today in PST
const isTodayPST = (date) => {
  const pstNow = getPSTDate()
  return date.getFullYear() === pstNow.getFullYear() &&
         date.getMonth() === pstNow.getMonth() &&
         date.getDate() === pstNow.getDate()
}

// Helper to check if a date is in the past in PST
const isPastPST = (date) => {
  const pstNow = getPSTDate()
  // Set time to start of day for comparison
  const dateStart = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const todayStart = new Date(pstNow.getFullYear(), pstNow.getMonth(), pstNow.getDate())
  return dateStart < todayStart
}

const formatPrice = (price) => {
  const value = Number(price)
  return Number.isFinite(value) ? value.toFixed(value % 1 === 0 ? 0 : 2) : price
}

const isCoupleService = (service) => service.category === 'Couple Massage'
const isAddOn = (service) => service.category === 'Add On'
const isSkinCare = (service) => service.category === 'Skin Care'

function Booking() {
  const navigate = useNavigate()
  const { setService, setDate, setTime, setTherapist, setBookingReference } = useBookingStore()

  const [step, setStep] = useState(1)
  const [selectedService, setSelectedService] = useState(null)
  const [currentWeekStart, setCurrentWeekStart] = useState(startOfWeek(getPSTDate(), { weekStartsOn: 0 }))
  const [selectedDate, setSelectedDate] = useState(null)
  const [availableSlots, setAvailableSlots] = useState([])
  // Per-therapist slot groups (shown when the studio has 2+ therapists)
  const [therapistSlots, setTherapistSlots] = useState([])
  const [selectedSlot, setSelectedSlot] = useState(null)
  const [selectedTherapist, setSelectedTherapist] = useState(null)
  const [loading, setLoading] = useState(false)
  const [servicesLoading, setServicesLoading] = useState(true)
  const [services, setServices] = useState([])
  const serviceSections = useMemo(() => groupServicesByMenu(services), [services])
  const [customerInfo, setCustomerInfo] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
  })
  
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(currentWeekStart, i))
  
  useEffect(() => {
    api.getServices()
      .then((response) => setServices(response.data || []))
      .catch(() => toast.error('Could not load services. Please refresh the page.'))
      .finally(() => setServicesLoading(false))
  }, [])

  // Business hours - Open 7 days a week (Mon-Sun, 10am-9pm PST)
  const isOpenDay = (date) => {
    return true // All 7 days are open
  }
  
  const fetchSlots = async (date) => {
    if (!selectedService || !date) return
    
    setLoading(true)
    try {
      const dateStr = format(date, 'yyyy-MM-dd')
      const response = await api.checkAvailability(dateStr, selectedService.id)
      setAvailableSlots(response.data.slots || [])
      setTherapistSlots(response.data.therapists || [])
    } catch (error) {
      console.error('Error fetching slots:', error)
      setAvailableSlots([])
      setTherapistSlots([])
    } finally {
      setLoading(false)
    }
  }
  
  useEffect(() => {
    if (selectedDate && selectedService) {
      fetchSlots(selectedDate)
    }
  }, [selectedDate, selectedService])
  
  const handleServiceSelect = (service) => {
    setSelectedService(service)
    setService(service)
    setStep(2)
  }
  
  const handleDateSelect = (date) => {
    // Check if date is past using PST timezone
    if (!isOpenDay(date) || (isPastPST(date) && !isTodayPST(date))) return
    setSelectedDate(date)
    setSelectedSlot(null)
    setSelectedTherapist(null)
    setDate(format(date, 'yyyy-MM-dd'))
  }

  const handleSlotSelect = (slot, therapist = null) => {
    setSelectedSlot(slot)
    setSelectedTherapist(therapist)
    setTime(slot)
    setTherapist(therapist)
    setStep(3)
  }
  
  const handleSubmit = async (e) => {
    e.preventDefault()
    
    if (!customerInfo.first_name || !customerInfo.email || !customerInfo.phone) {
      toast.error('Please fill in all required fields')
      return
    }
    
    setLoading(true)
    try {
      // Calculate end time based on service duration
      const [hours, minutes] = selectedSlot.start.split(':').map(Number)
      const startMinutes = hours * 60 + minutes
      const endMinutes = startMinutes + selectedService.duration
      const endHours = Math.floor(endMinutes / 60)
      const endMins = endMinutes % 60
      const endTime = `${String(endHours).padStart(2, '0')}:${String(endMins).padStart(2, '0')}`
      
      const bookingData = {
        service_id: selectedService.id,
        date: format(selectedDate, 'yyyy-MM-dd'),
        start_time: selectedSlot.start,
        end_time: endTime,
        guest_first_name: customerInfo.first_name,
        guest_last_name: customerInfo.last_name,
        guest_email: customerInfo.email,
        guest_phone: customerInfo.phone,
      }
      if (selectedTherapist?.id) {
        bookingData.therapist_id = selectedTherapist.id
      }

      const response = await api.createBooking(bookingData)
      const reference = response.data.reference
      setBookingReference(reference)
      
      toast.success('Booking created successfully!')
      navigate(`/booking/questionnaire/${reference}`)
    } catch (error) {
      console.error('Booking error:', error)
      toast.error(error.response?.data?.error || 'Failed to create booking')
    } finally {
      setLoading(false)
    }
  }
  
  return (
    <div className="pt-20 min-h-screen bg-zen-cream">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Progress Steps */}
        <div className="flex items-center justify-center mb-12">
          {[
            { num: 1, label: 'Choose Session' },
            { num: 2, label: 'Select Time' },
            { num: 3, label: 'Your Details' },
          ].map((s, index) => (
            <div key={s.num} className="flex items-center">
              <div className={`flex items-center justify-center w-10 h-10 rounded-full font-semibold transition-all ${
                step >= s.num 
                  ? 'bg-zen-teal text-white' 
                  : 'bg-zen-sand text-zen-navy/50'
              }`}>
                {step > s.num ? <FaCheck /> : s.num}
              </div>
              <span className={`ml-2 hidden sm:block font-medium ${
                step >= s.num ? 'text-zen-navy' : 'text-zen-navy/50'
              }`}>
                {s.label}
              </span>
              {index < 2 && (
                <div className={`w-12 sm:w-24 h-1 mx-4 rounded ${
                  step > s.num ? 'bg-zen-teal' : 'bg-zen-sand'
                }`} />
              )}
            </div>
          ))}
        </div>
        
        <AnimatePresence mode="wait">
          {/* Step 1: Service Selection */}
          {step === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              <div className="text-center mb-10">
                <h1 className="text-4xl font-display font-bold text-zen-navy mb-4">
                  Choose Your Session
                </h1>
                <p className="text-zen-navy/70 max-w-2xl mx-auto">
                  Browse massage, couples, add-ons, and skin care — then pick the duration that fits your visit.
                </p>
              </div>

              {servicesLoading ? (
                <div className="flex justify-center py-16">
                  <div className="w-10 h-10 border-4 border-zen-teal border-t-transparent rounded-full animate-spin" />
                </div>
              ) : serviceSections.length === 0 ? (
                <p className="text-center text-zen-navy/60 py-12">
                  Services are unavailable right now. Please call {STORE.phone} to book.
                </p>
              ) : (
                <div className="space-y-10 max-w-4xl mx-auto">
                  {serviceSections.map((section) => (
                    <section key={section.title} className="card !p-6 sm:!p-8">
                      <div className="mb-6 pb-4 border-b border-zen-sand/80">
                        <h2 className="text-2xl font-display font-semibold text-zen-navy">
                          {section.title}
                        </h2>
                        <p className="text-sm text-zen-navy/60 mt-1">{section.subtitle}</p>
                      </div>

                      <div className="space-y-6">
                        {section.groups.map((group) => (
                          <div key={group.category}>
                            {section.categories.length > 1 && (
                              <h3 className="text-sm font-semibold uppercase tracking-wide text-zen-teal mb-3">
                                {group.category}
                              </h3>
                            )}

                            {isAddOn(group.items[0]) ? (
                              <div className="grid sm:grid-cols-3 gap-3">
                                {group.items.map((service) => (
                                  <motion.button
                                    key={service.id}
                                    type="button"
                                    whileHover={{ scale: 1.02 }}
                                    whileTap={{ scale: 0.98 }}
                                    onClick={() => handleServiceSelect(service)}
                                    className="rounded-xl border border-zen-sand bg-white px-4 py-4 text-left hover:border-zen-teal/40 hover:shadow-md transition-all"
                                  >
                                    <p className="font-semibold text-zen-navy">{service.name}</p>
                                    <p className="text-2xl font-bold text-zen-teal mt-2">
                                      ${formatPrice(service.price)}
                                    </p>
                                  </motion.button>
                                ))}
                              </div>
                            ) : isSkinCare(group.items[0]) ? (
                              <div className="space-y-3">
                                {group.items.map((service) => (
                                  <motion.button
                                    key={service.id}
                                    type="button"
                                    whileHover={{ scale: 1.01 }}
                                    whileTap={{ scale: 0.99 }}
                                    onClick={() => handleServiceSelect(service)}
                                    className="w-full rounded-xl border border-zen-sand bg-white px-5 py-4 text-left hover:border-zen-teal/40 hover:shadow-md transition-all flex items-center justify-between gap-4"
                                  >
                                    <div>
                                      <p className="font-semibold text-zen-navy">{service.name}</p>
                                      <p className="text-sm text-zen-navy/55 mt-1">
                                        {service.duration} minutes
                                      </p>
                                    </div>
                                    <span className="text-2xl font-bold text-zen-teal shrink-0">
                                      ${formatPrice(service.price)}
                                    </span>
                                  </motion.button>
                                ))}
                              </div>
                            ) : (
                              <div className="grid sm:grid-cols-3 gap-3">
                                {group.items.map((service) => (
                                  <motion.button
                                    key={service.id}
                                    type="button"
                                    whileHover={{ scale: 1.02 }}
                                    whileTap={{ scale: 0.98 }}
                                    onClick={() => handleServiceSelect(service)}
                                    className="rounded-xl border border-zen-sand bg-white p-4 text-left hover:border-zen-teal/40 hover:shadow-md transition-all relative"
                                  >
                                    {isCoupleService(service) && (
                                      <span className="absolute top-3 right-3 text-[10px] font-semibold uppercase tracking-wide px-2 py-1 rounded-full bg-zen-peach/20 text-zen-navy">
                                        for 2
                                      </span>
                                    )}
                                    <div className="w-12 h-12 rounded-xl gradient-teal flex items-center justify-center mb-3">
                                      <span className="text-white text-lg font-bold">{service.duration}</span>
                                    </div>
                                    <p className="text-xs text-zen-navy/55 uppercase tracking-wide">minutes</p>
                                    <p className="text-2xl font-bold text-zen-teal mt-2">
                                      ${formatPrice(service.price)}
                                    </p>
                                    {!isCoupleService(service) && service.description && (
                                      <p className="text-xs text-zen-navy/50 mt-2 line-clamp-2">
                                        {service.description}
                                      </p>
                                    )}
                                  </motion.button>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              )}
            </motion.div>
          )}
          
          {/* Step 2: Date & Time Selection */}
          {step === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              <div className="text-center mb-10">
                <h1 className="text-4xl font-display font-bold text-zen-navy mb-4">
                  Select Date & Time
                </h1>
                <p className="text-zen-navy/70">
                  {selectedService?.category && selectedService.category !== selectedService?.name
                    ? `${selectedService.category} · `
                    : ''}
                  {selectedService?.duration} min — ${formatPrice(selectedService?.price)}
                  {isCoupleService(selectedService) ? ' for 2' : ''}
                </p>
              </div>
              
              <div className="card max-w-3xl mx-auto">
                {/* Week Navigation */}
                <div className="flex items-center justify-between mb-6">
                  <button
                    onClick={() => setCurrentWeekStart(addDays(currentWeekStart, -7))}
                    className="p-2 rounded-lg hover:bg-zen-sand transition-colors"
                  >
                    <FaChevronLeft className="text-zen-navy" />
                  </button>
                  <h3 className="font-semibold text-zen-navy">
                    {format(currentWeekStart, 'MMMM yyyy')}
                  </h3>
                  <button
                    onClick={() => setCurrentWeekStart(addDays(currentWeekStart, 7))}
                    className="p-2 rounded-lg hover:bg-zen-sand transition-colors"
                  >
                    <FaChevronRight className="text-zen-navy" />
                  </button>
                </div>
                
                {/* Calendar Days */}
                <div className="grid grid-cols-7 gap-2 mb-8">
                  {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                    <div key={day} className="text-center text-sm font-medium text-zen-navy/50 py-2">
                      {day}
                    </div>
                  ))}
                  {weekDays.map((date) => {
                    const isOpen = isOpenDay(date)
                    const isSelected = selectedDate && isSameDay(date, selectedDate)
                    const isPastDate = isPastPST(date) && !isTodayPST(date)
                    
                    return (
                      <button
                        key={date.toISOString()}
                        onClick={() => handleDateSelect(date)}
                        disabled={!isOpen || isPastDate}
                        className={`py-4 rounded-xl font-medium transition-all ${
                          isSelected
                            ? 'bg-zen-teal text-white'
                            : isOpen && !isPastDate
                            ? 'bg-zen-sage/20 text-zen-navy hover:bg-zen-sage/40'
                            : 'bg-zen-sand/50 text-zen-navy/30 cursor-not-allowed'
                        }`}
                      >
                        <div className="text-lg">{format(date, 'd')}</div>
                        {isTodayPST(date) && (
                          <div className="text-xs">Today</div>
                        )}
                      </button>
                    )
                  })}
                </div>
                
                {/* Time Slots */}
                {selectedDate && (
                  <div>
                    <h4 className="font-semibold text-zen-navy mb-4">
                      Available Times for {format(selectedDate, 'EEEE, MMMM d')}
                    </h4>

                    {loading ? (
                      <div className="flex justify-center py-8">
                        <div className="w-8 h-8 border-4 border-zen-teal border-t-transparent rounded-full animate-spin" />
                      </div>
                    ) : therapistSlots.length > 1 ? (
                      /* Multiple therapists: pick a therapist and their time */
                      <div className="space-y-6">
                        {therapistSlots.map((therapist) => (
                          <div key={therapist.id} className="border border-zen-sand rounded-2xl p-4">
                            <div className="flex items-center gap-3 mb-3">
                              <div
                                className="w-11 h-11 rounded-full flex items-center justify-center text-white font-semibold"
                                style={{ backgroundColor: therapist.color || '#00539C' }}
                              >
                                {therapist.photo_url ? (
                                  <img
                                    src={therapist.photo_url}
                                    alt={therapist.name}
                                    className="w-11 h-11 rounded-full object-cover"
                                  />
                                ) : (
                                  therapist.name?.[0]?.toUpperCase()
                                )}
                              </div>
                              <div>
                                <p className="font-semibold text-zen-navy">{therapist.name}</p>
                                <p className="text-xs text-zen-navy/50">{therapist.title || 'Massage Therapist'}</p>
                              </div>
                            </div>
                            {therapist.slots.length > 0 ? (
                              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
                                {therapist.slots.map((slot) => (
                                  <button
                                    key={`${therapist.id}-${slot.start}`}
                                    onClick={() => handleSlotSelect(slot, therapist)}
                                    className={`py-3 px-4 rounded-xl font-medium transition-all ${
                                      selectedSlot?.start === slot.start && selectedTherapist?.id === therapist.id
                                        ? 'bg-zen-teal text-white'
                                        : 'bg-zen-sage/20 text-zen-navy hover:bg-zen-sage/40'
                                    }`}
                                  >
                                    {slot.display}
                                  </button>
                                ))}
                              </div>
                            ) : (
                              <p className="text-sm text-zen-navy/50 py-2">
                                Fully booked this day
                              </p>
                            )}
                          </div>
                        ))}
                        {therapistSlots.every((t) => t.slots.length === 0) && (
                          <p className="text-center text-zen-navy/60 py-4">
                            No available slots for this date. Please select another day.
                          </p>
                        )}
                      </div>
                    ) : availableSlots.length > 0 ? (
                      /* Single therapist: keep the original flat time grid */
                      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
                        {availableSlots.map((slot) => (
                          <button
                            key={slot.start}
                            onClick={() => handleSlotSelect(slot, therapistSlots[0] || null)}
                            className={`py-3 px-4 rounded-xl font-medium transition-all ${
                              selectedSlot?.start === slot.start
                                ? 'bg-zen-teal text-white'
                                : 'bg-zen-sage/20 text-zen-navy hover:bg-zen-sage/40'
                            }`}
                          >
                            {slot.display}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="text-center text-zen-navy/60 py-8">
                        No available slots for this date. Please select another day.
                      </p>
                    )}
                  </div>
                )}
                
                <div className="flex justify-between mt-8 pt-6 border-t border-zen-sand">
                  <button
                    onClick={() => setStep(1)}
                    className="btn-secondary py-3 px-6"
                  >
                    Back
                  </button>
                </div>
              </div>
            </motion.div>
          )}
          
          {/* Step 3: Customer Information */}
          {step === 3 && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              <div className="text-center mb-10">
                <h1 className="text-4xl font-display font-bold text-zen-navy mb-4">
                  Your Information
                </h1>
                <p className="text-zen-navy/70">
                  {selectedService?.name}
                  {selectedService?.duration ? ` · ${selectedService.duration} min` : ''}
                  {' on '}
                  {selectedDate && format(selectedDate, 'MMMM d')}
                  {' at '}
                  {selectedSlot?.display}
                  {selectedTherapist ? ` with ${selectedTherapist.name}` : ''}
                </p>
              </div>
              
              <form onSubmit={handleSubmit} className="card max-w-xl mx-auto">
                <div className="space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-zen-navy mb-2">
                        First Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={customerInfo.first_name}
                        onChange={(e) => setCustomerInfo({...customerInfo, first_name: e.target.value})}
                        className="input-field"
                        placeholder="John"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-zen-navy mb-2">
                        Last Name
                      </label>
                      <input
                        type="text"
                        value={customerInfo.last_name}
                        onChange={(e) => setCustomerInfo({...customerInfo, last_name: e.target.value})}
                        className="input-field"
                        placeholder="Doe"
                      />
                    </div>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-zen-navy mb-2">
                      Email *
                    </label>
                    <input
                      type="email"
                      required
                      value={customerInfo.email}
                      onChange={(e) => setCustomerInfo({...customerInfo, email: e.target.value})}
                      className="input-field"
                      placeholder="john@example.com"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-zen-navy mb-2">
                      Phone *
                    </label>
                    <input
                      type="tel"
                      required
                      value={customerInfo.phone}
                      onChange={(e) => setCustomerInfo({...customerInfo, phone: e.target.value})}
                      className="input-field"
                      placeholder="(916) 879-3032"
                    />
                    <p className="text-xs text-zen-navy/50 mt-1">For appointment confirmation</p>
                  </div>
                </div>
                
                {/* Booking Summary */}
                <div className="mt-8 p-6 bg-zen-sage/10 rounded-xl">
                  <h4 className="font-semibold text-zen-navy mb-4">Booking Summary</h4>
                  <div className="space-y-2 text-zen-navy/70">
                    <div className="flex justify-between">
                      <span>Service</span>
                      <span className="font-medium text-zen-navy">{selectedService?.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Date</span>
                      <span className="font-medium text-zen-navy">
                        {selectedDate && format(selectedDate, 'EEEE, MMMM d, yyyy')}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Time</span>
                      <span className="font-medium text-zen-navy">{selectedSlot?.display}</span>
                    </div>
                    {selectedTherapist && (
                      <div className="flex justify-between">
                        <span>Therapist</span>
                        <span className="font-medium text-zen-navy">{selectedTherapist.name}</span>
                      </div>
                    )}
                    <div className="flex justify-between pt-3 border-t border-zen-sage/30">
                      <span className="font-semibold text-zen-navy">Total</span>
                      <span className="font-bold text-zen-teal text-xl">
                        ${formatPrice(selectedService?.price)}
                        {isCoupleService(selectedService) ? ' for 2' : ''}
                      </span>
                    </div>
                  </div>
                </div>
                
                <div className="flex justify-between mt-8 pt-6 border-t border-zen-sand">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="btn-secondary py-3 px-6"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="btn-accent py-3 px-8 flex items-center gap-2"
                  >
                    {loading ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Processing...
                      </>
                    ) : (
                      'Continue to Preferences'
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

export default Booking

