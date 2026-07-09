// In-store client intake / consultation form.
import { STORE } from '../config/store'
// Designed for an iPad handed to the client: big touch targets,
// picture-based selections instead of typing, and a finger-drawn
// signature. Submission is public; viewing records is staff-only.
import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { FaChevronLeft, FaChevronRight, FaCheck, FaRedo, FaSpinner } from 'react-icons/fa'
import toast from 'react-hot-toast'
import { api } from '../api/client'

const VISIT_REASONS = [
  { id: 'Pain relief', emoji: '🤕', label: 'Pain Relief' },
  { id: 'Relaxation', emoji: '😌', label: 'Relaxation' },
  { id: 'Stress relief', emoji: '😮‍💨', label: 'Stress Relief' },
  { id: 'Injury recovery', emoji: '🩹', label: 'Injury Recovery' },
  { id: 'Better sleep', emoji: '😴', label: 'Better Sleep' },
  { id: 'Sports recovery', emoji: '🏃', label: 'Sports Recovery' },
  { id: 'Headaches', emoji: '🤯', label: 'Headaches' },
  { id: 'General wellness', emoji: '🌿', label: 'General Wellness' },
]

const BODY_AREAS = [
  { id: 'Head', emoji: '🧠', label: 'Head' },
  { id: 'Neck', emoji: '🦒', label: 'Neck' },
  { id: 'Shoulders', emoji: '🤷', label: 'Shoulders' },
  { id: 'Upper back', emoji: '🔝', label: 'Upper Back' },
  { id: 'Lower back', emoji: '⬇️', label: 'Lower Back' },
  { id: 'Arms & Hands', emoji: '💪', label: 'Arms & Hands' },
  { id: 'Hips', emoji: '🍑', label: 'Hips' },
  { id: 'Legs', emoji: '🦵', label: 'Legs' },
  { id: 'Feet', emoji: '🦶', label: 'Feet' },
]

const CONDITIONS = [
  { id: 'High blood pressure', emoji: '❤️', label: 'High Blood Pressure' },
  { id: 'Diabetes', emoji: '🩸', label: 'Diabetes' },
  { id: 'Arthritis', emoji: '🦴', label: 'Arthritis' },
  { id: 'Recent surgery', emoji: '🏥', label: 'Recent Surgery' },
  { id: 'Skin conditions', emoji: '🧴', label: 'Skin Conditions' },
  { id: 'Varicose veins', emoji: '🫀', label: 'Varicose Veins' },
  { id: 'Osteoporosis', emoji: '🦴', label: 'Osteoporosis' },
  { id: 'None', emoji: '✅', label: 'None of These' },
]

const PRESSURES = [
  { id: 'light', emoji: '🪶', label: 'Light' },
  { id: 'medium', emoji: '👌', label: 'Medium' },
  { id: 'firm', emoji: '💪', label: 'Firm' },
  { id: 'deep', emoji: '🏋️', label: 'Deep Tissue' },
]

const EXPERIENCE = [
  { id: 'First time', emoji: '🌱', label: 'First Time' },
  { id: 'Occasionally', emoji: '🌤️', label: 'Occasionally' },
  { id: 'Regularly', emoji: '⭐', label: 'Regularly' },
]

const CONSENT_TEXT =
  'I confirm the information provided is accurate and complete. I consent to receive ' +
  'massage therapy and understand it is not a substitute for medical diagnosis or treatment. ' +
  'I will inform my therapist of any discomfort during the session, and I understand I may ' +
  'stop the session at any time.'

function SelectGrid({ options, value, onChange, multi = true, cols = 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4' }) {
  const selected = multi ? value : [value]
  const toggle = (id) => {
    if (!multi) { onChange(id); return }
    if (id === 'None') { onChange(value.includes('None') ? [] : ['None']); return }
    const next = value.includes(id) ? value.filter((v) => v !== id) : [...value.filter((v) => v !== 'None'), id]
    onChange(next)
  }
  return (
    <div className={`grid ${cols} gap-3`}>
      {options.map((opt) => (
        <button
          key={opt.id}
          type="button"
          onClick={() => toggle(opt.id)}
          className={`p-4 rounded-2xl text-center transition-all border-2 min-h-[92px] ${
            selected.includes(opt.id)
              ? 'border-zen-teal bg-zen-teal/10 shadow-md scale-[1.02]'
              : 'border-zen-sand bg-white hover:border-zen-sage'
          }`}
        >
          <div className="text-3xl mb-1">{opt.emoji}</div>
          <div className="text-sm font-medium text-zen-navy">{opt.label}</div>
          {selected.includes(opt.id) && (
            <FaCheck className="mx-auto mt-1 text-zen-teal" />
          )}
        </button>
      ))}
    </div>
  )
}

function SignaturePad({ onChange }) {
  const canvasRef = useRef(null)
  const drawing = useRef(false)
  const [hasInk, setHasInk] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    const ratio = window.devicePixelRatio || 1
    canvas.width = canvas.offsetWidth * ratio
    canvas.height = canvas.offsetHeight * ratio
    const ctx = canvas.getContext('2d')
    ctx.scale(ratio, ratio)
    ctx.lineWidth = 2.5
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#1E3A5F'
  }, [])

  const getPos = (e) => {
    const rect = canvasRef.current.getBoundingClientRect()
    const point = e.touches ? e.touches[0] : e
    return { x: point.clientX - rect.left, y: point.clientY - rect.top }
  }

  const start = (e) => {
    e.preventDefault()
    drawing.current = true
    const ctx = canvasRef.current.getContext('2d')
    const { x, y } = getPos(e)
    ctx.beginPath()
    ctx.moveTo(x, y)
  }

  const move = (e) => {
    if (!drawing.current) return
    e.preventDefault()
    const ctx = canvasRef.current.getContext('2d')
    const { x, y } = getPos(e)
    ctx.lineTo(x, y)
    ctx.stroke()
    if (!hasInk) setHasInk(true)
  }

  const end = () => {
    if (!drawing.current) return
    drawing.current = false
    onChange(canvasRef.current.toDataURL('image/png'))
  }

  const clear = () => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    setHasInk(false)
    onChange('')
  }

  return (
    <div>
      <div className="border-2 border-dashed border-zen-sand rounded-2xl bg-white relative">
        <canvas
          ref={canvasRef}
          className="w-full h-44 touch-none rounded-2xl"
          onMouseDown={start} onMouseMove={move} onMouseUp={end} onMouseLeave={end}
          onTouchStart={start} onTouchMove={move} onTouchEnd={end}
        />
        {!hasInk && (
          <p className="absolute inset-0 flex items-center justify-center text-zen-navy/30 pointer-events-none">
            Sign here with your finger
          </p>
        )}
      </div>
      <button type="button" onClick={clear}
        className="mt-2 flex items-center gap-2 text-sm text-zen-teal hover:underline">
        <FaRedo className="w-3 h-3" /> Clear signature
      </button>
    </div>
  )
}

function Intake() {
  const [step, setStep] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)
  const [therapists, setTherapists] = useState([])
  const [info, setInfo] = useState({ first_name: '', last_name: '', email: '', phone: '', therapist_id: '' })
  const [answers, setAnswers] = useState({
    visit_reasons: [],
    pain_areas: [],
    pain_level: 0,
    conditions: [],
    medications: '',
    allergies: '',
    pregnancy: 'No',
    recent_injury: '',
    massage_experience: '',
    pressure: 'medium',
    focus_areas: [],
    avoid_areas: [],
    notes: '',
  })
  const [consent, setConsent] = useState(false)
  const [signature, setSignature] = useState('')

  useEffect(() => {
    api.getTherapists()
      .then((r) => setTherapists(r.data.results || r.data))
      .catch(() => {})
  }, [])

  const steps = ['About You', 'Your Visit', 'Health History', 'Preferences', 'Consent & Signature']

  const canNext = () => {
    if (step === 0) return info.first_name.trim() && (info.phone.trim() || info.email.trim())
    if (step === 4) return consent && signature
    return true
  }

  const set = (key, value) => setAnswers((a) => ({ ...a, [key]: value }))

  const handleSubmit = async () => {
    setSubmitting(true)
    try {
      await api.submitIntake({
        ...info,
        consent_agreed: consent,
        signature,
        signed_name: `${info.first_name} ${info.last_name}`.trim(),
        data: { ...answers, consent_text: CONSENT_TEXT },
      })
      setDone(true)
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to submit. Please ask our staff for help.')
    } finally {
      setSubmitting(false)
    }
  }

  if (done) {
    return (
      <div className="pt-20 min-h-screen bg-zen-cream flex items-center justify-center px-4">
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
          className="card max-w-md w-full text-center py-12">
          <div className="w-20 h-20 rounded-full gradient-teal flex items-center justify-center mx-auto mb-6">
            <FaCheck className="text-white text-3xl" />
          </div>
          <h1 className="text-2xl font-display font-bold text-zen-navy mb-3">Thank You!</h1>
          <p className="text-zen-navy/60 mb-8">
            Your intake form has been saved. Please hand the device back to our staff.
          </p>
          <button onClick={() => window.location.reload()} className="btn-primary py-3 px-8">
            Start New Form
          </button>
        </motion.div>
      </div>
    )
  }

  return (
    <div className="pt-20 min-h-screen bg-zen-cream">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
        <div className="text-center mb-8">
          <h1 className="text-3xl sm:text-4xl font-display font-bold text-zen-navy mb-2">
            Welcome to {STORE.name}
          </h1>
          <p className="text-zen-navy/60">Client Intake & Consultation</p>
        </div>

        {/* Progress */}
        <div className="flex items-center justify-center gap-2 mb-8">
          {steps.map((label, i) => (
            <div key={label} className={`h-2 rounded-full transition-all ${
              i <= step ? 'bg-zen-teal w-10' : 'bg-zen-sand w-6'
            }`} />
          ))}
        </div>
        <p className="text-center text-sm font-medium text-zen-teal mb-6">
          Step {step + 1} of {steps.length}: {steps[step]}
        </p>

        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
            className="card"
          >
            {step === 0 && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-zen-navy mb-2">First Name *</label>
                    <input type="text" value={info.first_name}
                      onChange={(e) => setInfo({ ...info, first_name: e.target.value })}
                      className="input-field w-full text-lg py-4" placeholder="First name" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-zen-navy mb-2">Last Name</label>
                    <input type="text" value={info.last_name}
                      onChange={(e) => setInfo({ ...info, last_name: e.target.value })}
                      className="input-field w-full text-lg py-4" placeholder="Last name" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">Phone * </label>
                  <input type="tel" value={info.phone}
                    onChange={(e) => setInfo({ ...info, phone: e.target.value })}
                    className="input-field w-full text-lg py-4" placeholder="(530) 555-0123" />
                  <p className="text-xs text-zen-navy/40 mt-1">We use this to match your records on future visits</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">Email (optional)</label>
                  <input type="email" value={info.email}
                    onChange={(e) => setInfo({ ...info, email: e.target.value })}
                    className="input-field w-full text-lg py-4" placeholder="you@example.com" />
                </div>
                {therapists.length > 1 && (
                  <div>
                    <label className="block text-sm font-medium text-zen-navy mb-2">Today's Therapist</label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {therapists.map((t) => (
                        <button key={t.id} type="button"
                          onClick={() => setInfo({ ...info, therapist_id: info.therapist_id === t.id ? '' : t.id })}
                          className={`p-3 rounded-2xl border-2 transition-all ${
                            info.therapist_id === t.id ? 'border-zen-teal bg-zen-teal/10' : 'border-zen-sand bg-white'
                          }`}>
                          <div className="w-10 h-10 rounded-full mx-auto mb-1 flex items-center justify-center text-white font-semibold"
                            style={{ backgroundColor: t.color || '#4A9B9B' }}>
                            {t.name?.[0]}
                          </div>
                          <p className="text-sm font-medium text-zen-navy">{t.name}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {step === 1 && (
              <div className="space-y-8">
                <div>
                  <h3 className="font-semibold text-zen-navy mb-4 text-lg">What brings you in today? (tap all that apply)</h3>
                  <SelectGrid options={VISIT_REASONS} value={answers.visit_reasons}
                    onChange={(v) => set('visit_reasons', v)} />
                </div>
                <div>
                  <h3 className="font-semibold text-zen-navy mb-4 text-lg">Where do you feel pain or discomfort?</h3>
                  <SelectGrid options={BODY_AREAS} value={answers.pain_areas}
                    onChange={(v) => set('pain_areas', v)} cols="grid-cols-3" />
                </div>
                <div>
                  <h3 className="font-semibold text-zen-navy mb-4 text-lg">
                    Pain level right now: <span className="text-zen-teal text-2xl font-bold">{answers.pain_level}</span>/10
                  </h3>
                  <input type="range" min="0" max="10" value={answers.pain_level}
                    onChange={(e) => set('pain_level', parseInt(e.target.value))}
                    className="w-full h-3 accent-zen-teal" />
                  <div className="flex justify-between text-sm text-zen-navy/50 mt-1">
                    <span>😊 No pain</span><span>😣 Severe</span>
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-8">
                <div>
                  <h3 className="font-semibold text-zen-navy mb-4 text-lg">Do any of these apply to you?</h3>
                  <SelectGrid options={CONDITIONS} value={answers.conditions}
                    onChange={(v) => set('conditions', v)} />
                </div>
                <div>
                  <h3 className="font-semibold text-zen-navy mb-4 text-lg">Have you had massage before?</h3>
                  <SelectGrid options={EXPERIENCE} value={answers.massage_experience} multi={false}
                    onChange={(v) => set('massage_experience', v)} cols="grid-cols-3" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-zen-navy mb-2">Medications (if any)</label>
                    <input type="text" value={answers.medications}
                      onChange={(e) => set('medications', e.target.value)}
                      className="input-field w-full py-4" placeholder="Optional" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-zen-navy mb-2">Allergies / skin sensitivities</label>
                    <input type="text" value={answers.allergies}
                      onChange={(e) => set('allergies', e.target.value)}
                      className="input-field w-full py-4" placeholder="Optional" />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-zen-navy mb-2">Pregnant?</label>
                    <div className="flex gap-3">
                      {['No', 'Yes'].map((v) => (
                        <button key={v} type="button" onClick={() => set('pregnancy', v)}
                          className={`flex-1 py-4 rounded-2xl border-2 font-medium transition-all ${
                            answers.pregnancy === v ? 'border-zen-teal bg-zen-teal/10 text-zen-navy' : 'border-zen-sand bg-white text-zen-navy/60'
                          }`}>{v}</button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-zen-navy mb-2">Recent injury or surgery?</label>
                    <input type="text" value={answers.recent_injury}
                      onChange={(e) => set('recent_injury', e.target.value)}
                      className="input-field w-full py-4" placeholder="Optional — tell us briefly" />
                  </div>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-8">
                <div>
                  <h3 className="font-semibold text-zen-navy mb-4 text-lg">Preferred pressure</h3>
                  <SelectGrid options={PRESSURES} value={answers.pressure} multi={false}
                    onChange={(v) => set('pressure', v)} cols="grid-cols-2 sm:grid-cols-4" />
                </div>
                <div>
                  <h3 className="font-semibold text-zen-navy mb-4 text-lg">Areas to focus on</h3>
                  <SelectGrid options={BODY_AREAS} value={answers.focus_areas}
                    onChange={(v) => set('focus_areas', v)} cols="grid-cols-3" />
                </div>
                <div>
                  <h3 className="font-semibold text-zen-navy mb-4 text-lg">Areas to avoid</h3>
                  <SelectGrid options={BODY_AREAS} value={answers.avoid_areas}
                    onChange={(v) => set('avoid_areas', v)} cols="grid-cols-3" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">Anything else we should know?</label>
                  <textarea value={answers.notes} rows={2}
                    onChange={(e) => set('notes', e.target.value)}
                    className="input-field w-full" placeholder="Optional" />
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-6">
                <div className="p-5 bg-zen-sage/10 rounded-2xl text-sm text-zen-navy/70 leading-relaxed">
                  {CONSENT_TEXT}
                </div>
                <button type="button" onClick={() => setConsent(!consent)}
                  className={`w-full flex items-center gap-3 p-4 rounded-2xl border-2 transition-all ${
                    consent ? 'border-zen-teal bg-zen-teal/10' : 'border-zen-sand bg-white'
                  }`}>
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${
                    consent ? 'bg-zen-teal text-white' : 'border-2 border-zen-sand'
                  }`}>
                    {consent && <FaCheck className="text-sm" />}
                  </div>
                  <span className="font-medium text-zen-navy text-left">I have read and agree to the above</span>
                </button>
                <div>
                  <h3 className="font-semibold text-zen-navy mb-3">Signature *</h3>
                  <SignaturePad onChange={setSignature} />
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Navigation */}
        <div className="flex justify-between mt-6">
          <button
            onClick={() => setStep(Math.max(0, step - 1))}
            disabled={step === 0}
            className="btn-secondary py-4 px-8 flex items-center gap-2 disabled:opacity-40 text-lg"
          >
            <FaChevronLeft /> Back
          </button>
          {step < steps.length - 1 ? (
            <button
              onClick={() => canNext() ? setStep(step + 1) : toast.error(step === 0 ? 'Please enter your name and phone or email' : 'Please complete this step')}
              className="btn-primary py-4 px-8 flex items-center gap-2 text-lg"
            >
              Next <FaChevronRight />
            </button>
          ) : (
            <button
              onClick={() => canNext() ? handleSubmit() : toast.error('Please agree and sign to finish')}
              disabled={submitting}
              className="btn-primary py-4 px-8 flex items-center gap-2 text-lg"
            >
              {submitting ? <><FaSpinner className="animate-spin" /> Saving...</> : <>Finish <FaCheck /></>}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export default Intake
