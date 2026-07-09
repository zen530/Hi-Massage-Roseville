import { create } from 'zustand'

export const useBookingStore = create((set) => ({
  selectedService: null,
  selectedDate: null,
  selectedTime: null,
  selectedTherapist: null,
  customerInfo: null,
  bookingReference: null,

  setService: (service) => set({ selectedService: service }),
  setDate: (date) => set({ selectedDate: date }),
  setTime: (time) => set({ selectedTime: time }),
  setTherapist: (therapist) => set({ selectedTherapist: therapist }),
  setCustomerInfo: (info) => set({ customerInfo: info }),
  setBookingReference: (ref) => set({ bookingReference: ref }),

  reset: () => set({
    selectedService: null,
    selectedDate: null,
    selectedTime: null,
    selectedTherapist: null,
    customerInfo: null,
    bookingReference: null,
  }),
}))


