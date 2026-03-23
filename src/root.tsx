import type { ReactNode } from 'react'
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
} from 'react-router'

import { queryClient } from './lib/query-client'
import { store } from './store'
import './styles/global.css'

export function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/png" href="/favicon.png" />
        <title>Bleyd</title>
        <Meta />
        <Links />
      </head>
      <body>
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
        <Outlet />
      </QueryClientProvider>
    </Provider>
  )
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

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl items-center justify-center px-6 py-12 text-white">
      <section className="w-full rounded-lg border border-white/15 bg-black/40 p-6">
        <h1 className="text-xl font-semibold">{title}</h1>
        <p className="mt-3 text-sm text-white/75">{message}</p>
      </section>
    </main>
  )
}
