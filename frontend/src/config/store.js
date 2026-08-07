// ============================================================================
// STORE CONFIGURATION — single source of truth for branding & business info.
// ============================================================================

export const STORE = {
  // Identity
  name: 'Hi Massage',
  tagline: 'Swedish & Deep Tissue Massage in Roseville',
  city: 'Roseville',
  since: 2025,

  // Contact
  phone: '(916) 879-3032',
  phoneHref: 'tel:9168793032',
  phoneDigits: '9168793032',
  email: 'himassageroseville@gmail.com',

  // Address
  addressLine1: '1611 Lead Hill Blvd #100',
  addressLine2: 'Roseville, CA 95661',
  addressFull: '1611 Lead Hill Blvd #100, Roseville, CA 95661',

  // Web
  domain: 'himassagespa.com',
  siteUrl: 'https://himassagespa.com',
  bookingUrl: 'https://himassagespa.com/booking',
  facebook: '',

  // Maps
  mapsLink: 'https://maps.google.com/?q=1611+Lead+Hill+Blvd+%23100+Roseville+CA+95661',
  mapsEmbed: 'https://maps.google.com/maps?q=1611+Lead+Hill+Blvd+%23100,+Roseville,+CA+95661&hl=en&z=16&output=embed',

  // Hours (display strings; backend enforces actual booking hours)
  hoursShort: 'Monday - Sunday: 10am - 9pm',
  hoursDays: 'Mon-Sun',
  hoursRange: '10AM-9PM',

  // Timezone label used on clocks
  timezoneLabel: 'PT',
  timezone: 'America/Los_Angeles',
}

/** Booking menu layout — categories must match backend Service.category values. */
export const SERVICE_MENU = [
  {
    title: 'Massage Services',
    categories: ['Swedish Massage', 'Deep Tissue'],
    subtitle: 'Classic relaxation and deep therapeutic work',
  },
  {
    title: 'Prenatal Massage',
    categories: ['Prenatal Massage'],
    subtitle: 'Gentle care for expecting mothers',
  },
  {
    title: 'Full Body',
    categories: ['Detox & Destress'],
    subtitle: 'Detox & destress',
  },
  {
    title: 'Couple Massage',
    categories: ['Couple Massage'],
    subtitle: 'Relax together — pricing is for two people',
  },
  {
    title: 'Add On',
    categories: ['Add On'],
    subtitle: 'Enhance any massage session',
  },
  {
    title: 'Skin Care',
    categories: ['Skin Care'],
    subtitle: 'Facials and advanced skin treatments',
  },
]

/** Group API services into menu sections for booking and admin dropdowns. */
export function groupServicesByMenu(services = []) {
  const byCategory = services.reduce((acc, service) => {
    const key = service.category || service.name
    if (!acc[key]) acc[key] = []
    acc[key].push(service)
    return acc
  }, {})

  return SERVICE_MENU.map((section) => ({
    ...section,
    groups: section.categories
      .map((category) => ({
        category,
        items: (byCategory[category] || []).sort(
          (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.duration - b.duration
        ),
      }))
      .filter((group) => group.items.length > 0),
  })).filter((section) => section.groups.length > 0)
}

/** Homepage pricing tables (static display; live booking uses API). */
export const SERVICE_CATALOG = [
  {
    title: 'Swedish Massage',
    items: [
      { duration: 30, price: 50 },
      { duration: 60, price: 70 },
      { duration: 90, price: 110 },
    ],
  },
  {
    title: 'Deep Tissue',
    items: [
      { duration: 30, price: 50 },
      { duration: 60, price: 80 },
      { duration: 90, price: 120 },
    ],
  },
  {
    title: 'Prenatal Massage',
    items: [
      { duration: 60, price: 90 },
      { duration: 90, price: 130 },
    ],
  },
  {
    title: 'Full Body Detox & Destress',
    items: [{ duration: 90, price: 120 }],
  },
  {
    title: 'Couple Massage',
    items: [
      { duration: 60, price: 130, note: 'for 2' },
      { duration: 90, price: 190, note: 'for 2' },
    ],
  },
  {
    title: 'Add On',
    items: [
      { name: 'Hot Stone', price: 15 },
      { name: 'CBD Oil', price: 15 },
      { name: 'Essential Oil', price: 15 },
    ],
  },
  {
    title: 'Skin Care',
    items: [
      { name: 'Signature HydraFacial', price: 80 },
      { name: 'Chemical Peel with Extraction Cleaning Facial', price: 80 },
      { name: 'Deluxe HydraFacial with LED Treatment', price: 100 },
      { name: 'Anti-Aging Facial with LED Treatment', price: 100 },
    ],
  },
]

// Legacy fallback — prefer api.getServices() everywhere.
export const SERVICES = []
