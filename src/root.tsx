/* eslint-disable react-refresh/only-export-components */
import { useEffect, type ReactNode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { Provider } from 'react-redux'
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useRouteError,
  useLocation,
} from 'react-router'

import {
  fetchAuthSession,
  type AuthSessionResponse,
} from './features/auth/services/authService'
import { clearLegacyStoredAuthSession } from './features/auth/utils/authSessionStorage'
import { Toaster } from './components/ui/toast'
import { queryClient } from './lib/query-client'
import { routePaths } from './routes/route-paths'
import { store } from './store'
import {
  bootstrapGuest,
  bootstrapStarted,
  signInSuccess,
} from './store/slices/authSlice'
import './styles/global.css'

const BLEYD_SCROLLBAR_THEME = 'bleyd'
const BLEYD_META_DESCRIPTION =
  'Bleyd is the tournament and duel platform for bladers, organizers, and communities.'
let authBootstrapRequest: Promise<AuthSessionResponse> | null = null

export function meta() {
  return [
    { title: 'Bleyd' },
    { name: 'description', content: BLEYD_META_DESCRIPTION },
    { name: 'application-name', content: 'Bleyd' },
    { name: 'apple-mobile-web-app-title', content: 'Bleyd' },
    { property: 'og:site_name', content: 'Bleyd' },
    { property: 'og:title', content: 'Bleyd' },
    { property: 'og:description', content: BLEYD_META_DESCRIPTION },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
    { name: 'twitter:title', content: 'Bleyd' },
    { name: 'twitter:description', content: BLEYD_META_DESCRIPTION },
  ]
}

function isAbortError(error: unknown) {
  return error instanceof DOMException
    ? error.name === 'AbortError'
    : error instanceof Error && error.name === 'AbortError'
}

function ensureAuthBootstrapRequest() {
  if (authBootstrapRequest) {
    return authBootstrapRequest
  }

  clearLegacyStoredAuthSession()
  authBootstrapRequest = fetchAuthSession().finally(() => {
    authBootstrapRequest = null
  })

  return authBootstrapRequest
}

export function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark" data-scrollbar-theme={BLEYD_SCROLLBAR_THEME}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#050708" />
        <link rel="icon" type="image/png" href="/favicon.png" />
        <Meta />
        <Links />
      </head>
      <body data-scrollbar-theme={BLEYD_SCROLLBAR_THEME}>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  )
}

export default function App() {
  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <AuthSessionBootstrap />
        <Outlet />
        <Toaster />
      </QueryClientProvider>
    </Provider>
  )
}

function AuthSessionBootstrap() {
  const location = useLocation()

  useEffect(() => {
    if (location.pathname === routePaths.home) {
      return
    }

    if (store.getState().auth.isBootstrapped) {
      return
    }

    store.dispatch(bootstrapStarted())

    let isActive = true

    void ensureAuthBootstrapRequest()
      .then((session) => {
        if (!isActive) {
          return
        }

        if (!session.authenticated || !session.account || !session.active_profile || !session.user) {
          store.dispatch(bootstrapGuest())
          return
        }

        store.dispatch(
          signInSuccess({
            account: session.account,
            activeProfile: session.active_profile,
            profiles: session.profiles,
            user: session.user,
          }),
        )
      })
      .catch((error: unknown) => {
        if (!isActive) {
          return
        }

        if (isAbortError(error)) {
          return
        }

        store.dispatch(bootstrapGuest())
      })

    return () => {
      isActive = false
    }
  }, [location.pathname])

  return null
}

export function ErrorBoundary() {
  const error = useRouteError()

  let title = 'Application Error'
  let message = 'Something went wrong while loading this page.'

  if (isRouteErrorResponse(error)) {
    title = `${error.status} ${error.statusText}`
    message =
      typeof error.data === 'string'
        ? error.data
        : 'The requested page could not be loaded.'
  } else if (error instanceof Error && error.message.trim()) {
    message = error.message
  }

//  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl items-center justify-center px-6 py-12 text-white">
      <section className="w-full rounded-lg border border-white/15 bg-black/40 p-6">
        <h1 className="text-xl font-semibold">{title}</h1>
        <p className="mt-3 text-sm text-white/75">{message}</p>
      </section>
    </main>
  )
}
