import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const useAuthStore = create(
  persist(
    (set) => ({
      token: null,
      user: null,
      isAuthenticated: false,
      
      login: (token, user) => set({ 
        token, 
        user, 
        isAuthenticated: true 
      }),
      
      logout: () => set({
        token: null,
        user: null,
        isAuthenticated: false
      }),
    }),
    {
      name: 'zen-massage-auth',
    }
  )
)

// Role helpers. Admin keeps every capability; therapist and marketer are
// restricted staff roles introduced with multi-therapist support.
export const isAdminUser = (user) => !!(user?.is_admin || user?.is_superuser)
export const isTherapistUser = (user) => !isAdminUser(user) && user?.role === 'therapist'
export const isMarketerUser = (user) => !isAdminUser(user) && user?.role === 'marketer'

// What each role can see in the staff portal
export const rolePermissions = (user) => {
  const admin = isAdminUser(user)
  const therapist = isTherapistUser(user)
  const marketer = isMarketerUser(user)
  return {
    admin,
    therapist,
    marketer,
    dashboard: admin,
    bookings: admin || marketer,
    schedule: admin || therapist || marketer,
    blockedSlots: admin,
    crm: admin || marketer,
    therapists: admin,
    financials: admin,
    records: admin || therapist,
    manageBookings: admin || marketer, // modify / complete / cancel / add
  }
}

// Landing route after staff login, by role
export const staffHomePath = (user) => {
  if (isAdminUser(user)) return '/admin'
  if (isTherapistUser(user)) return '/admin/schedule'
  if (isMarketerUser(user)) return '/admin/schedule'
  return '/admin-login'
}


