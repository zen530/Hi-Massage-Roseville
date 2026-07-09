/** Payment method buttons for booking completion (Cash, Card, Venmo, Zelle). */
const METHODS = [
  { value: 'cash', label: 'Cash', icon: '💵' },
  { value: 'card', label: 'Card', icon: '💳' },
  { value: 'venmo', label: 'Venmo', icon: '📱' },
  { value: 'zelle', label: 'Zelle', icon: '🏦' },
]

export default function PaymentMethodPicker({ value, onChange, required = true }) {
  return (
    <div>
      <label className="block text-sm font-medium text-zen-navy mb-2">
        Payment Method {required && '*'}
      </label>
      <div className="grid grid-cols-2 gap-2">
        {METHODS.map((m) => (
          <button
            key={m.value}
            type="button"
            onClick={() => onChange(m.value)}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border-2 text-sm font-medium transition-all ${
              value === m.value
                ? 'border-zen-teal bg-zen-teal/10 text-zen-navy ring-1 ring-zen-teal'
                : 'border-zen-sand bg-white text-zen-navy/70 hover:border-zen-teal/40'
            }`}
          >
            <span>{m.icon}</span>
            {m.label}
          </button>
        ))}
      </div>
    </div>
  )
}

export { METHODS as BOOKING_PAYMENT_METHODS }
