import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { api } from '../api/client'

const PRESSURE_OPTIONS = [
  { value: 'light', label: 'Light', description: 'Gentle, relaxing strokes' },
  { value: 'medium', label: 'Medium', description: 'Balanced pressure' },
  { value: 'firm', label: 'Firm', description: 'Deep but comfortable' },
  { value: 'deep', label: 'Deep', description: 'Maximum pressure' },
]

const FOCUS_AREAS = [
  { key: 'focus_head', label: 'Head', side: 'left' },
  { key: 'focus_neck', label: 'Neck', side: 'right' },
  { key: 'focus_shoulders', label: 'Shoulders', side: 'left' },
  { key: 'focus_back', label: 'Back', side: 'right' },
  { key: 'focus_arms_hands', label: 'Arms & Hands', side: 'left' },
  { key: 'focus_gluteal', label: 'Gluteal Region', side: 'right' },
  { key: 'focus_legs', label: 'Legs', side: 'left' },
  { key: 'focus_feet', label: 'Feet', side: 'right' },
]

const TECHNIQUES = [
  { key: 'technique_swedish', label: 'Swedish' },
  { key: 'technique_deep_tissue', label: 'Deep Tissue' },
  { key: 'technique_relaxing', label: 'Relaxing' },
  { key: 'technique_acupressure', label: 'Acupressure' },
  { key: 'technique_reflexology', label: 'Reflexology' },
]

function Questionnaire() {
  const { reference } = useParams()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [step, setStep] = useState(1)
  
  const [preferences, setPreferences] = useState({
    pressure: 'medium',
    focus_head: false,
    focus_neck: true,
    focus_shoulders: true,
    focus_back: true,
    focus_arms_hands: false,
    focus_legs: false,
    focus_feet: false,
    focus_gluteal: false,
    technique_swedish: false,
    technique_deep_tissue: false,
    technique_relaxing: true,
    technique_acupressure: false,
    technique_reflexology: false,
    general_preferences: '',
    health_conditions: '',
  })
  
  const togglePreference = (key) => {
    setPreferences(prev => ({ ...prev, [key]: !prev[key] }))
  }
  
  const handleSubmit = async () => {
    setLoading(true)
    try {
      await api.updatePreferences(reference, preferences)
      toast.success('Preferences saved!')
      navigate(`/booking/confirmation/${reference}`)
    } catch (error) {
      console.error('Error saving preferences:', error)
      toast.error('Failed to save preferences')
    } finally {
      setLoading(false)
    }
  }
  
  return (
    <div className="pt-20 min-h-screen bg-zen-cream">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Progress */}
        <div className="flex items-center justify-center mb-8">
          <div className="flex items-center space-x-4 text-sm">
            <span className={`px-4 py-2 rounded-full ${step >= 1 ? 'bg-zen-teal text-white' : 'bg-zen-sand text-zen-navy/50'}`}>
              1. Pressure
            </span>
            <div className="w-8 h-0.5 bg-zen-sand" />
            <span className={`px-4 py-2 rounded-full ${step >= 2 ? 'bg-zen-teal text-white' : 'bg-zen-sand text-zen-navy/50'}`}>
              2. Focus Areas
            </span>
            <div className="w-8 h-0.5 bg-zen-sand" />
            <span className={`px-4 py-2 rounded-full ${step >= 3 ? 'bg-zen-teal text-white' : 'bg-zen-sand text-zen-navy/50'}`}>
              3. Techniques
            </span>
          </div>
        </div>
        
        <div className="card">
          {/* Step 1: Pressure */}
          {step === 1 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <div className="text-center mb-8">
                <h2 className="text-3xl font-display font-bold text-zen-navy mb-2">
                  Preferred Pressure
                </h2>
                <p className="text-zen-navy/70">
                  Select your desired massage pressure level
                </p>
              </div>
              
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                {PRESSURE_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    onClick={() => setPreferences(prev => ({ ...prev, pressure: option.value }))}
                    className={`p-6 rounded-xl border-2 transition-all ${
                      preferences.pressure === option.value
                        ? 'border-zen-teal bg-zen-teal/10'
                        : 'border-zen-sand hover:border-zen-teal/50'
                    }`}
                  >
                    <div className={`w-12 h-12 mx-auto mb-3 rounded-full flex items-center justify-center ${
                      preferences.pressure === option.value
                        ? 'bg-zen-teal text-white'
                        : 'bg-zen-sand text-zen-navy'
                    }`}>
                      <span className="text-xl font-bold">
                        {option.value === 'light' && '○'}
                        {option.value === 'medium' && '◐'}
                        {option.value === 'firm' && '◑'}
                        {option.value === 'deep' && '●'}
                      </span>
                    </div>
                    <h4 className="font-semibold text-zen-navy mb-1">{option.label}</h4>
                    <p className="text-sm text-zen-navy/60">{option.description}</p>
                  </button>
                ))}
              </div>
              
              <div className="flex justify-end">
                <button
                  onClick={() => setStep(2)}
                  className="btn-primary"
                >
                  Continue
                </button>
              </div>
            </motion.div>
          )}
          
          {/* Step 2: Focus Areas */}
          {step === 2 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <div className="text-center mb-8">
                <h2 className="text-3xl font-display font-bold text-zen-navy mb-2">
                  Areas of Focus
                </h2>
                <p className="text-zen-navy/70">
                  Select the areas you'd like us to focus on during your session
                </p>
              </div>
              
              <div className="flex flex-col md:flex-row items-center gap-8 mb-8">
                {/* Left side buttons */}
                <div className="flex flex-col gap-3 md:w-1/4">
                  {FOCUS_AREAS.filter(a => a.side === 'left').map((area) => (
                    <button
                      key={area.key}
                      onClick={() => togglePreference(area.key)}
                      className={`py-3 px-6 rounded-full font-medium transition-all ${
                        preferences[area.key]
                          ? 'bg-zen-teal text-white'
                          : 'bg-zen-sage/20 text-zen-navy hover:bg-zen-sage/40'
                      }`}
                    >
                      {area.label}
                    </button>
                  ))}
                </div>
                
                {/* Body diagram */}
                <div className="md:w-2/4 flex justify-center gap-8">
                  <div className="text-center">
                    <svg viewBox="0 0 100 200" className="w-24 h-48 mx-auto">
                      {/* Front body silhouette */}
                      <ellipse cx="50" cy="20" rx="15" ry="18" fill={preferences.focus_head ? '#4A9B9B' : '#9DB5A0'} />
                      <rect x="42" y="38" width="16" height="12" fill={preferences.focus_neck ? '#4A9B9B' : '#9DB5A0'} />
                      <ellipse cx="50" cy="70" rx="25" ry="30" fill={preferences.focus_shoulders || preferences.focus_back ? '#4A9B9B' : '#9DB5A0'} />
                      <rect x="15" y="55" width="12" height="50" rx="6" fill={preferences.focus_arms_hands ? '#4A9B9B' : '#9DB5A0'} />
                      <rect x="73" y="55" width="12" height="50" rx="6" fill={preferences.focus_arms_hands ? '#4A9B9B' : '#9DB5A0'} />
                      <rect x="35" y="100" width="14" height="60" rx="5" fill={preferences.focus_legs ? '#4A9B9B' : '#9DB5A0'} />
                      <rect x="51" y="100" width="14" height="60" rx="5" fill={preferences.focus_legs ? '#4A9B9B' : '#9DB5A0'} />
                      <ellipse cx="42" cy="170" rx="8" ry="6" fill={preferences.focus_feet ? '#4A9B9B' : '#9DB5A0'} />
                      <ellipse cx="58" cy="170" rx="8" ry="6" fill={preferences.focus_feet ? '#4A9B9B' : '#9DB5A0'} />
                    </svg>
                    <p className="text-sm text-zen-navy/60 mt-2">Front</p>
                  </div>
                  <div className="text-center">
                    <svg viewBox="0 0 100 200" className="w-24 h-48 mx-auto">
                      {/* Back body silhouette */}
                      <ellipse cx="50" cy="20" rx="15" ry="18" fill={preferences.focus_head ? '#4A9B9B' : '#9DB5A0'} />
                      <rect x="42" y="38" width="16" height="12" fill={preferences.focus_neck ? '#4A9B9B' : '#9DB5A0'} />
                      <ellipse cx="50" cy="70" rx="25" ry="30" fill={preferences.focus_back ? '#4A9B9B' : '#9DB5A0'} />
                      <rect x="15" y="55" width="12" height="50" rx="6" fill={preferences.focus_arms_hands ? '#4A9B9B' : '#9DB5A0'} />
                      <rect x="73" y="55" width="12" height="50" rx="6" fill={preferences.focus_arms_hands ? '#4A9B9B' : '#9DB5A0'} />
                      <ellipse cx="50" cy="95" rx="18" ry="10" fill={preferences.focus_gluteal ? '#4A9B9B' : '#9DB5A0'} />
                      <rect x="35" y="100" width="14" height="60" rx="5" fill={preferences.focus_legs ? '#4A9B9B' : '#9DB5A0'} />
                      <rect x="51" y="100" width="14" height="60" rx="5" fill={preferences.focus_legs ? '#4A9B9B' : '#9DB5A0'} />
                      <ellipse cx="42" cy="170" rx="8" ry="6" fill={preferences.focus_feet ? '#4A9B9B' : '#9DB5A0'} />
                      <ellipse cx="58" cy="170" rx="8" ry="6" fill={preferences.focus_feet ? '#4A9B9B' : '#9DB5A0'} />
                    </svg>
                    <p className="text-sm text-zen-navy/60 mt-2">Back</p>
                  </div>
                </div>
                
                {/* Right side buttons */}
                <div className="flex flex-col gap-3 md:w-1/4">
                  {FOCUS_AREAS.filter(a => a.side === 'right').map((area) => (
                    <button
                      key={area.key}
                      onClick={() => togglePreference(area.key)}
                      className={`py-3 px-6 rounded-full font-medium transition-all ${
                        preferences[area.key]
                          ? 'bg-zen-teal text-white'
                          : 'bg-zen-sage/20 text-zen-navy hover:bg-zen-sage/40'
                      }`}
                    >
                      {area.label}
                    </button>
                  ))}
                </div>
              </div>
              
              <div className="flex justify-between">
                <button
                  onClick={() => setStep(1)}
                  className="btn-secondary"
                >
                  Back
                </button>
                <button
                  onClick={() => setStep(3)}
                  className="btn-primary"
                >
                  Continue
                </button>
              </div>
            </motion.div>
          )}
          
          {/* Step 3: Techniques & Notes */}
          {step === 3 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <div className="text-center mb-8">
                <h2 className="text-3xl font-display font-bold text-zen-navy mb-2">
                  Massage Techniques
                </h2>
                <p className="text-zen-navy/70">
                  Select any techniques you prefer (optional)
                </p>
              </div>
              
              <div className="flex flex-wrap justify-center gap-3 mb-8">
                {TECHNIQUES.map((tech) => (
                  <button
                    key={tech.key}
                    onClick={() => togglePreference(tech.key)}
                    className={`py-3 px-6 rounded-full border-2 font-medium transition-all ${
                      preferences[tech.key]
                        ? 'border-zen-teal bg-zen-teal text-white'
                        : 'border-zen-sand text-zen-navy hover:border-zen-teal'
                    }`}
                  >
                    {tech.label}
                  </button>
                ))}
              </div>
              
              <div className="space-y-6 mb-8">
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">
                    General Preferences (optional)
                  </label>
                  <textarea
                    value={preferences.general_preferences}
                    onChange={(e) => setPreferences(prev => ({ ...prev, general_preferences: e.target.value }))}
                    className="input-field h-24 resize-none"
                    placeholder="Any specific requests or preferences for your session..."
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-zen-navy mb-2">
                    Health Conditions or Concerns (optional)
                  </label>
                  <textarea
                    value={preferences.health_conditions}
                    onChange={(e) => setPreferences(prev => ({ ...prev, health_conditions: e.target.value }))}
                    className="input-field h-24 resize-none"
                    placeholder="Any injuries, allergies, or health conditions we should know about..."
                  />
                </div>
              </div>
              
              <div className="flex justify-between">
                <button
                  onClick={() => setStep(2)}
                  className="btn-secondary"
                >
                  Back
                </button>
                <button
                  onClick={handleSubmit}
                  disabled={loading}
                  className="btn-primary flex items-center gap-2"
                >
                  {loading ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Saving...
                    </>
                  ) : (
                    'Complete Booking'
                  )}
                </button>
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  )
}

export default Questionnaire


