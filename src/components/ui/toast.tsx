import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import {
  CheckCircle2,
  CircleAlert,
  TriangleAlert,
  X,
} from 'lucide-react'
import { Toast as ToastPrimitive } from 'radix-ui'

import { cn } from '@/lib/utils'

type ToastVariant = NonNullable<VariantProps<typeof toastVariants>['variant']>

type ToastOptions = {
  id?: string
  title: string
  description?: string
  variant?: ToastVariant
  duration?: number
}

type ToastRecord = Required<Pick<ToastOptions, 'id' | 'title' | 'variant' | 'duration'>> & {
  description?: string
  open: boolean
}

type ToastDismissDetail = {
  id?: string
}

const TOAST_LIMIT = 4
const TOAST_REMOVE_DELAY_MS = 250
const TOAST_EVENT_NAME = 'bleyd:toast'
const TOAST_DISMISS_EVENT_NAME = 'bleyd:toast:dismiss'

const toastVariants = cva(
  'group pointer-events-auto relative flex w-full items-start gap-3 overflow-hidden rounded-md border px-4 py-3 pr-10 shadow-[0_18px_48px_rgba(0,0,0,0.35)] backdrop-blur-sm transition-all data-[state=open]:animate-in data-[state=closed]:animate-out data-[swipe=move]:translate-x-(--radix-toast-swipe-move-x) data-[swipe=cancel]:translate-x-0 data-[swipe=end]:animate-out data-[state=open]:slide-in-from-bottom-3 data-[state=closed]:fade-out-80 data-[state=closed]:slide-out-to-right-full',
  {
    variants: {
      variant: {
        default: 'border-white/12 bg-[#131718]/95 text-white',
        success: 'border-emerald-400/30 bg-emerald-500/12 text-emerald-50',
        warning: 'border-amber-400/28 bg-amber-500/12 text-amber-50',
        destructive: 'border-red-400/30 bg-red-500/14 text-red-50',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
)

let toastCount = 0

export function dismissToast(id?: string) {
  if (typeof window === 'undefined') {
    return
  }

  window.dispatchEvent(
    new CustomEvent<ToastDismissDetail>(TOAST_DISMISS_EVENT_NAME, {
      detail: { id },
    }),
  )
}

export function toast({
  id,
  title,
  description,
  duration = 4000,
  variant = 'default',
}: ToastOptions) {
  const resolvedId = id ?? `toast-${Date.now()}-${toastCount++}`

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<ToastRecord>(TOAST_EVENT_NAME, {
        detail: {
          id: resolvedId,
          title,
          description,
          duration,
          variant,
          open: true,
        },
      }),
    )
  }

  return {
    id: resolvedId,
    dismiss: () => dismissToast(resolvedId),
  }
}

function ToastIcon({ variant }: { variant: ToastVariant }) {
  switch (variant) {
    case 'success':
      return <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-200" aria-hidden="true" />
    case 'warning':
      return <TriangleAlert className="mt-0.5 size-5 shrink-0 text-amber-200" aria-hidden="true" />
    case 'destructive':
      return <CircleAlert className="mt-0.5 size-5 shrink-0 text-red-200" aria-hidden="true" />
    default:
      return <CircleAlert className="mt-0.5 size-5 shrink-0 text-bleyd-accent" aria-hidden="true" />
  }
}

export function Toaster() {
  const [toasts, setToasts] = React.useState<ToastRecord[]>([])
  const timeoutMapRef = React.useRef(new Map<string, number>())

  const scheduleRemoval = React.useCallback((id: string) => {
    if (timeoutMapRef.current.has(id)) {
      return
    }

    const timeout = window.setTimeout(() => {
      timeoutMapRef.current.delete(id)
      setToasts((current) => current.filter((toast) => toast.id !== id))
    }, TOAST_REMOVE_DELAY_MS)

    timeoutMapRef.current.set(id, timeout)
  }, [])

  const dismiss = React.useCallback((id?: string) => {
    setToasts((current) => {
      if (!id) {
        current.forEach((toast) => scheduleRemoval(toast.id))
        return current.map((toast) => ({ ...toast, open: false }))
      }

      scheduleRemoval(id)
      return current.map((toast) =>
        toast.id === id
          ? { ...toast, open: false }
          : toast,
      )
    })
  }, [scheduleRemoval])

  React.useEffect(() => {
    function handleToast(event: Event) {
      const detail = (event as CustomEvent<ToastRecord>).detail
      if (!detail) {
        return
      }

      setToasts((current) => [
        detail,
        ...current.filter((toast) => toast.id !== detail.id),
      ].slice(0, TOAST_LIMIT))
    }

    function handleDismiss(event: Event) {
      const detail = (event as CustomEvent<ToastDismissDetail>).detail
      dismiss(detail?.id)
    }

    window.addEventListener(TOAST_EVENT_NAME, handleToast)
    window.addEventListener(TOAST_DISMISS_EVENT_NAME, handleDismiss)

    return () => {
      window.removeEventListener(TOAST_EVENT_NAME, handleToast)
      window.removeEventListener(TOAST_DISMISS_EVENT_NAME, handleDismiss)
      timeoutMapRef.current.forEach((timeout) => window.clearTimeout(timeout))
      timeoutMapRef.current.clear()
    }
  }, [dismiss])

  return (
    <ToastPrimitive.Provider swipeDirection="right">
      {toasts.map(({ id, title, description, duration, open, variant }) => (
        <ToastPrimitive.Root
          key={id}
          open={open}
          duration={duration}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) {
              dismiss(id)
            }
          }}
          className={cn(toastVariants({ variant }))}
        >
          <ToastIcon variant={variant} />
          <div className="grid gap-1">
            <ToastPrimitive.Title className="text-sm font-semibold tracking-[0.01em] text-current">
              {title}
            </ToastPrimitive.Title>
            {description ? (
              <ToastPrimitive.Description className="text-sm leading-5 text-current/80">
                {description}
              </ToastPrimitive.Description>
            ) : null}
          </div>
          <ToastPrimitive.Close className="absolute right-2 top-2 inline-flex size-7 items-center justify-center rounded-sm text-current/60 transition hover:bg-white/8 hover:text-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20">
            <X className="size-4" aria-hidden="true" />
            <span className="sr-only">Close notification</span>
          </ToastPrimitive.Close>
        </ToastPrimitive.Root>
      ))}
      <ToastPrimitive.Viewport className="fixed bottom-0 right-0 z-[120] flex max-h-screen w-full flex-col-reverse gap-2 p-4 outline-none sm:max-w-[420px]" />
    </ToastPrimitive.Provider>
  )
}
