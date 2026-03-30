import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { CalendarDays, Loader2, Lock, UserRoundPlus } from 'lucide-react'

import { Button } from '../../../components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../components/ui/dialog'
import { Input } from '../../../components/ui/input'
import { ChildProfileApiError } from '../services/parentService'
import type { ManagedChildProfile, SaveChildProfilePayload } from '../types/parent'

type ChildProfileDialogProps = {
  open: boolean
  mode: 'create' | 'edit'
  childProfile: ManagedChildProfile | null
  onOpenChange: (open: boolean) => void
  onSubmit: (payload: Partial<SaveChildProfilePayload>) => Promise<void>
}

const emptyForm: SaveChildProfilePayload = {
  blader_name: '',
  first_name: '',
  last_name: '',
  gender: 'do_not_specify',
  birthday: '',
}

const today = new Date().toISOString().slice(0, 10)
const fieldOrder: Array<keyof SaveChildProfilePayload> = [
  'blader_name',
  'first_name',
  'last_name',
  'gender',
  'birthday',
]
const fieldIds: Record<keyof SaveChildProfilePayload, string> = {
  blader_name: 'child-profile-blader-name',
  first_name: 'child-profile-first-name',
  last_name: 'child-profile-last-name',
  gender: 'child-profile-gender',
  birthday: 'child-profile-birthday',
}

function createBaselineForm(childProfile: ManagedChildProfile | null): SaveChildProfilePayload {
  if (!childProfile) {
    return emptyForm
  }

  return {
    blader_name: childProfile.blader_name,
    first_name: childProfile.first_name,
    last_name: childProfile.last_name,
    gender: childProfile.gender,
    birthday: childProfile.birthday,
  }
}

function formsMatch(left: SaveChildProfilePayload, right: SaveChildProfilePayload): boolean {
  return fieldOrder.every((field) => left[field] === right[field])
}

export function ChildProfileDialog({
  open,
  mode,
  childProfile,
  onOpenChange,
  onSubmit,
}: ChildProfileDialogProps) {
  const isCreateMode = mode === 'create'
  const baselineForm = useMemo(() => createBaselineForm(childProfile), [childProfile])
  const [form, setForm] = useState<SaveChildProfilePayload>(emptyForm)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof SaveChildProfilePayload, string>>>({})

  useEffect(() => {
    if (!open) {
      return
    }

    setForm(baselineForm)
    setErrorMessage(null)
    setIsSubmitting(false)
    setFieldErrors({})
  }, [baselineForm, open])

  const title = isCreateMode ? 'Create Child Profile' : 'Edit Child Profile'
  const description = useMemo(() => {
    if (isCreateMode) {
      return 'Create a managed child profile. Child profiles do not have their own email or login.'
    }

    return 'Update this managed child profile. The parent account remains separate from the child record.'
  }, [isCreateMode])

  function updateField<K extends keyof SaveChildProfilePayload>(field: K, value: SaveChildProfilePayload[K]) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }))

    setFieldErrors((current) => {
      if (!current[field]) {
        return current
      }

      return {
        ...current,
        [field]: undefined,
      }
    })
  }

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      onOpenChange(true)
      return
    }

    if (!isSubmitting && !formsMatch(form, baselineForm)) {
      const shouldDiscard = window.confirm('Discard the unsaved child profile changes?')
      if (!shouldDiscard) {
        return
      }
    }

    onOpenChange(false)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const trimmedForm = {
      blader_name: form.blader_name.trim(),
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim(),
      gender: form.gender,
      birthday: form.birthday,
    }
    const payload: Partial<SaveChildProfilePayload> = isCreateMode
      ? trimmedForm
      : {
          first_name: trimmedForm.first_name,
          last_name: trimmedForm.last_name,
          gender: trimmedForm.gender,
          birthday: trimmedForm.birthday,
        }

    setIsSubmitting(true)
    setErrorMessage(null)
    setFieldErrors({})

    try {
      await onSubmit(payload)
    } catch (error) {
      if (error instanceof ChildProfileApiError) {
        const nextFieldErrors: Partial<Record<keyof SaveChildProfilePayload, string>> = {}

        for (const field of fieldOrder) {
          const [firstMessage] = error.fieldErrors[field] ?? []
          if (firstMessage) {
            nextFieldErrors[field] = firstMessage
          }
        }

        setFieldErrors(nextFieldErrors)
        setErrorMessage(error.message)

        const firstInvalidField = fieldOrder.find((field) => nextFieldErrors[field])
        if (firstInvalidField) {
          requestAnimationFrame(() => {
            document.getElementById(fieldIds[firstInvalidField])?.focus()
          })
        }
      } else {
        setErrorMessage(error instanceof Error ? error.message : 'Unable to save child profile.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="max-h-[min(92vh,48rem)] overflow-y-auto border-white/12 bg-[#0a0d10] p-0 text-white shadow-[0_24px_80px_rgba(0,0,0,0.5)] [overscroll-behavior:contain] sm:max-w-xl"
      >
        <form onSubmit={handleSubmit}>
          <DialogHeader className="border-b border-white/10 bg-[radial-gradient(circle_at_top_left,rgba(100,198,194,0.18),transparent_55%),linear-gradient(180deg,rgba(255,255,255,0.04),rgba(255,255,255,0.01))] px-5 py-4 sm:px-6">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2">
                <DialogTitle className="font-display text-base uppercase tracking-[0.16em] text-white">
                  {title}
                </DialogTitle>
                <DialogDescription className="max-w-md text-sm text-white/65">
                  {description}
                </DialogDescription>
              </div>
              <div className="hidden rounded-full border border-bleyd-accent/30 bg-bleyd-accent/10 p-2 text-bleyd-accent sm:block">
                <UserRoundPlus className="size-4" aria-hidden="true" />
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-4 px-5 py-5 sm:px-6">
            {errorMessage ? (
              <div
                aria-live="polite"
                className="rounded-md border border-amber-400/30 bg-amber-300/8 px-3 py-2 text-sm text-amber-100"
              >
                {errorMessage}
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <label htmlFor="child-profile-blader-name" className="text-xs uppercase tracking-[0.14em] text-white/65">
                  Blader Name
                </label>
                <Input
                  id="child-profile-blader-name"
                  name="blader_name"
                  value={form.blader_name}
                  onChange={isCreateMode ? (event) => updateField('blader_name', event.target.value) : undefined}
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required={isCreateMode}
                  maxLength={255}
                  readOnly={!isCreateMode}
                  aria-readonly={!isCreateMode}
                  aria-invalid={Boolean(fieldErrors.blader_name)}
                  className={`border-white/12 text-white ${isCreateMode ? 'bg-white/[0.03]' : 'cursor-default bg-black/35'}`}
                />
                {isCreateMode ? (
                  <p className="text-xs text-white/42">
                    Example: <span className="font-medium text-white/62">child-blader-name</span>. This must be unique across both full accounts and child profiles.
                  </p>
                ) : (
                  <div className="flex items-center gap-1.5 text-xs text-white/42">
                    <Lock className="size-3.5 text-white/35" aria-hidden="true" />
                    <span>Blader names are permanent and cannot be changed.</span>
                  </div>
                )}
                {fieldErrors.blader_name ? (
                  <p className="text-xs text-amber-200" aria-live="polite">{fieldErrors.blader_name}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="child-profile-first-name" className="text-xs uppercase tracking-[0.14em] text-white/65">
                  First Name
                </label>
                <Input
                  id="child-profile-first-name"
                  name="first_name"
                  value={form.first_name}
                  onChange={(event) => updateField('first_name', event.target.value)}
                  autoComplete="given-name"
                  required
                  maxLength={100}
                  aria-invalid={Boolean(fieldErrors.first_name)}
                  className="border-white/12 bg-white/[0.03] text-white"
                />
                {fieldErrors.first_name ? (
                  <p className="text-xs text-amber-200" aria-live="polite">{fieldErrors.first_name}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="child-profile-last-name" className="text-xs uppercase tracking-[0.14em] text-white/65">
                  Last Name
                </label>
                <Input
                  id="child-profile-last-name"
                  name="last_name"
                  value={form.last_name}
                  onChange={(event) => updateField('last_name', event.target.value)}
                  autoComplete="family-name"
                  required
                  maxLength={100}
                  aria-invalid={Boolean(fieldErrors.last_name)}
                  className="border-white/12 bg-white/[0.03] text-white"
                />
                {fieldErrors.last_name ? (
                  <p className="text-xs text-amber-200" aria-live="polite">{fieldErrors.last_name}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="child-profile-gender" className="text-xs uppercase tracking-[0.14em] text-white/65">
                  Gender
                </label>
                <select
                  id="child-profile-gender"
                  name="gender"
                  value={form.gender}
                  onChange={(event) => updateField('gender', event.target.value as SaveChildProfilePayload['gender'])}
                  required
                  aria-invalid={Boolean(fieldErrors.gender)}
                  className="h-10 w-full rounded-md border border-white/12 bg-white/[0.03] px-3 text-sm text-white outline-none transition focus-visible:border-bleyd-accent/70 focus-visible:ring-2 focus-visible:ring-bleyd-accent/30"
                >
                  <option value="male" className="bg-[#0a0d10] text-white">
                    Male
                  </option>
                  <option value="female" className="bg-[#0a0d10] text-white">
                    Female
                  </option>
                  <option value="do_not_specify" className="bg-[#0a0d10] text-white">
                    Prefer not to say
                  </option>
                </select>
                {fieldErrors.gender ? (
                  <p className="text-xs text-amber-200" aria-live="polite">{fieldErrors.gender}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="child-profile-birthday" className="text-xs uppercase tracking-[0.14em] text-white/65">
                  Birthday
                </label>
                <div className="relative">
                  <Input
                    id="child-profile-birthday"
                    name="birthday"
                    type="date"
                    value={form.birthday}
                    onChange={(event) => updateField('birthday', event.target.value)}
                    required
                    max={today}
                    autoComplete="bday"
                    aria-invalid={Boolean(fieldErrors.birthday)}
                    className="border-white/12 bg-white/[0.03] pr-10 text-white"
                  />
                  <CalendarDays className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-white/45" aria-hidden="true" />
                </div>
                {fieldErrors.birthday ? (
                  <p className="text-xs text-amber-200" aria-live="polite">{fieldErrors.birthday}</p>
                ) : null}
              </div>
            </div>
          </div>

          <DialogFooter className="border-t border-white/10 bg-black/20 px-5 py-4 sm:px-6">
            <Button
              type="button"
              variant="muted"
              onClick={() => handleOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Saving…
                </>
              ) : mode === 'create' ? (
                'Create Child Profile'
              ) : (
                'Save Changes'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
