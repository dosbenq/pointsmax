import '@testing-library/jest-dom'

// Never send analytics from tests.
process.env.NEXT_PUBLIC_POSTHOG_KEY = 'off'
