import { passwordPolicyWarnings } from '../../src/config'

/** Says at startup, in every environment, when the password policy is weaker than NIST SP 800-63B allows or a value was ignored. */
export default defineNitroPlugin(() => {
  for (const warning of passwordPolicyWarnings(useRuntimeConfig().public.auth)) console.warn(`[authn] ${warning}`)
})
