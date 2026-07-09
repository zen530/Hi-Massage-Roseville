// ============================================================================
// STORE CONFIGURATION — single source of truth for branding & business info.
//
// Cloning this template for a new store? Edit THIS file, swap the images in
// frontend/public/images/ (keep the same filenames), update index.html meta
// tags, and set backend/.env. Nothing else in src/ needs touching.
// See docs/NEW_STORE_SETUP.md for the full checklist.
// ============================================================================

export const STORE = {
  // Identity
  name: 'Hi Massage',
  tagline: 'Swedish & Deep Tissue Massage in Roseville',
  city: 'Roseville',
  since: 2025,

  // Contact
  phone: '(279) 944-7365',
  phoneHref: 'tel:2799447365',
  phoneDigits: '2799447365',
  email: 'info@himassageroseville.com',

  // Address
  addressLine1: '1611 Lead Hill Blvd, Ste 100',
  addressLine2: 'Roseville, CA 95661',
  addressFull: '1611 Lead Hill Blvd, Ste 100, Roseville, CA 95661',

  // Web
  domain: 'himassageroseville.com',
  siteUrl: 'https://himassageroseville.com',
  bookingUrl: 'himassageroseville.com/booking',
  facebook: '',

  // Maps
  mapsLink: 'https://maps.google.com/?q=1611+Lead+Hill+Blvd+Ste+100+Roseville+CA+95661',
  mapsEmbed: 'https://maps.google.com/maps?q=1611+Lead+Hill+Blvd,+Ste+100,+Roseville,+CA+95661&hl=en&z=16&output=embed',

  // Hours (display strings; backend enforces actual booking hours)
  hoursShort: 'Monday - Sunday: 10am - 8pm',
  hoursDays: 'Mon-Sun',
  hoursRange: '10AM-8PM',

  // Timezone label used on clocks
  timezoneLabel: 'PT',
  timezone: 'America/Los_Angeles',
}

// Services shown in the booking flow and staff pages.
// Keep ids/durations in sync with the Service rows in the backend database
// (python manage.py update_pricing seeds/updates prices there).
export const SERVICES = [
  { id: 1, name: '60 Minute Session', duration: 60, price: 70, description: 'Perfect for targeting specific tension areas' },
  { id: 2, name: '90 Minute Session', duration: 90, price: 100, description: 'Full body relaxation with comprehensive coverage', popular: true },
]
