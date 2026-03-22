import { useCallback, useState } from 'react'

import { refreshAuthProfile } from '../services/authService'
import { useAppDispatch } from '../../../store/hooks'
import {
  selectActiveProfile,
  syncProfileSuccess,
  type AuthState,
} from '../../../store/slices/authSlice'

type ProfileSwitchFeedback = {
  tone: 'warning'
  message: string
}

export function useActiveProfileSwitcher(authSession: AuthState) {
  const dispatch = useAppDispatch()
  const [isProfileSwitching, setIsProfileSwitching] = useState(false)
  const [profileSwitchFeedback, setProfileSwitchFeedback] = useState<ProfileSwitchFeedback | null>(null)

  const handleSelectProfile = useCallback(async (profileId: number) => {
    if (
      !authSession.isAuthenticated ||
      !authSession.token ||
      isProfileSwitching ||
      authSession.userId === profileId
    ) {
      return
    }

    const previousProfileId = authSession.userId

    setProfileSwitchFeedback(null)
    setIsProfileSwitching(true)
    dispatch(selectActiveProfile({ profileId }))

    try {
      const refreshedProfile = await refreshAuthProfile()
      dispatch(
        syncProfileSuccess({
          account: refreshedProfile.account,
          activeProfile: refreshedProfile.active_profile,
          profiles: refreshedProfile.profiles,
          user: refreshedProfile.user,
        }),
      )
    } catch (error) {
      if (typeof previousProfileId === 'number' && previousProfileId > 0) {
        dispatch(selectActiveProfile({ profileId: previousProfileId }))
      }

      setProfileSwitchFeedback({
        tone: 'warning',
        message: error instanceof Error ? error.message : 'Unable to switch profile right now.',
      })
    } finally {
      setIsProfileSwitching(false)
    }
  }, [authSession, dispatch, isProfileSwitching])

  const clearProfileSwitchFeedback = useCallback(() => {
    setProfileSwitchFeedback(null)
  }, [])

  return {
    isProfileSwitching,
    profileSwitchFeedback,
    clearProfileSwitchFeedback,
    handleSelectProfile,
  }
}
