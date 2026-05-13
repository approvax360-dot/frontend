/**
 * Public self-service signup + org creation (marketing CTAs, /signup routes).
 * Must match backend: set VITE_PUBLIC_SIGNUP_ENABLED=true only when
 * ALLOW_OPEN_PUBLIC_REGISTRATION=true on the API.
 *
 * Default: disabled — CTAs and routes should send users to /contact.
 */
export const isPublicSignupEnabled = (): boolean =>
  import.meta.env.VITE_PUBLIC_SIGNUP_ENABLED === 'true';

export const publicSignupPath = (): '/signup' | '/contact' =>
  isPublicSignupEnabled() ? '/signup' : '/contact';

export const publicOrganizationSignupPath = (): '/signup/organization' | '/contact' =>
  isPublicSignupEnabled() ? '/signup/organization' : '/contact';
