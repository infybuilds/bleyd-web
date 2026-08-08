import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, CalendarPlus2, CircleAlert, Globe2, Lock } from 'lucide-react'

import { Button } from '../components/ui/button'
import { AuthenticatedPageShell } from '../components/layouts/AuthenticatedPageShell'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../components/ui/dialog'
import { MainLayout } from '../components/layouts/MainLayout'
import {
  fetchCities,
  fetchProvinces,
  fetchRegions,
  type AuthLocationOption,
} from '../features/auth/services/authService'
import { apiAxios } from '../services/http/axiosClient'
import { routePaths } from '../routes/route-paths'
import { useAppSelector } from '../store/hooks'
import { resolveApiErrorMessage } from '../utils/resolve-api-error-message'

type CreateTournamentResponse = {
  data: {
    id: number | string
    slug?: string | null
  }
}

type BracketType = 'single_stage' | 'two_stage'
type FeeType = 'free' | 'paid'
type TournamentVisibility = 'public' | 'private'
type TournamentFormat = 'single_elimination' | 'double_elimination' | 'swiss' | 'round_robin'
type GroupStageFormat = 'swiss' | 'round_robin'
type SwissRankingRule =
  | 'match_wins'
  | 'standings_points'
  | 'game_set_wins'
  | 'game_set_win_percentage'
  | 'game_set_difference'
  | 'wins_vs_tied_participants'
  | 'median_buchholz'
type RoundRobinRankingRule = Exclude<SwissRankingRule, 'median_buchholz'>

const SWISS_RANKING_OPTIONS: Array<{ value: SwissRankingRule; label: string }> = [
  { value: 'standings_points', label: 'Standings points' },
  { value: 'match_wins', label: 'Match wins' },
  { value: 'game_set_wins', label: 'Game/Set wins' },
  { value: 'game_set_win_percentage', label: 'Game/Set win %' },
  { value: 'game_set_difference', label: 'Game/Set W/L difference' },
  { value: 'wins_vs_tied_participants', label: 'Wins vs tied participants' },
  { value: 'median_buchholz', label: 'Median-Buchholz system' },
]

const ROUND_ROBIN_RANKING_OPTIONS: Array<{ value: RoundRobinRankingRule; label: string }> = [
  { value: 'match_wins', label: 'Match wins' },
  { value: 'standings_points', label: 'Standings points' },
  { value: 'game_set_wins', label: 'Game/Set wins' },
  { value: 'game_set_win_percentage', label: 'Game/Set win %' },
  { value: 'game_set_difference', label: 'Game/Set W/L difference' },
  { value: 'wins_vs_tied_participants', label: 'Wins vs tied participants' },
]

function toSlug(raw: string) {
  const value = raw.trim()
  if (!value) {
    return ''
  }

  const noProtocol = value.replace(/^https?:\/\//i, '')
  const noDomain = noProtocol.replace(/^www\./i, '').replace(/^bleyd\.ph\/?/i, '')
  const noLeadingSlash = noDomain.replace(/^\/+/, '')
  const candidate = noLeadingSlash.split('/').filter(Boolean).pop() ?? noLeadingSlash

  return candidate
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

function appendFormField(
  formData: FormData,
  key: string,
  value: string | number | boolean | null | undefined,
) {
  if (value === undefined || value === null) {
    return
  }

  if (typeof value === 'boolean') {
    formData.append(key, value ? '1' : '0')
    return
  }

  formData.append(key, String(value))
}

export function CreateTournamentPage() {
  const navigate = useNavigate()
  const authSession = useAppSelector((state) => state.auth)
  const formRef = useRef<HTMLFormElement | null>(null)
  const [title, setTitle] = useState('')
  const [urlSegment, setUrlSegment] = useState('')
  const [description, setDescription] = useState('')
  const [bannerFile, setBannerFile] = useState<File | null>(null)
  const [visibility, setVisibility] = useState<TournamentVisibility>('public')
  const [feeType, setFeeType] = useState<FeeType>('free')
  const [registrationFeeAmount, setRegistrationFeeAmount] = useState('')
  const [hasParticipantCap, setHasParticipantCap] = useState(false)
  const [participantCap, setParticipantCap] = useState('')
  const [regionId, setRegionId] = useState('')
  const [provinceId, setProvinceId] = useState('')
  const [cityId, setCityId] = useState('')
  const [regionOptions, setRegionOptions] = useState<AuthLocationOption[]>([])
  const [provinceOptions, setProvinceOptions] = useState<AuthLocationOption[]>([])
  const [cityOptions, setCityOptions] = useState<AuthLocationOption[]>([])
  const [isLoadingRegions, setIsLoadingRegions] = useState(false)
  const [isLoadingProvinces, setIsLoadingProvinces] = useState(false)
  const [isLoadingCities, setIsLoadingCities] = useState(false)
  const [locationError, setLocationError] = useState<string | null>(null)
  const [startDate, setStartDate] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endDate, setEndDate] = useState('')
  const [endTime, setEndTime] = useState('')
  const [isTentative, setIsTentative] = useState(false)
  const [requireCheckIn, setRequireCheckIn] = useState(false)
  const [checkInDuration, setCheckInDuration] = useState('')
  const [checkInAdminOnly, setCheckInAdminOnly] = useState(true)
  const [autoAssignStations, setAutoAssignStations] = useState(false)
  const [bracketType, setBracketType] = useState<BracketType>('single_stage')
  const [finalStage, setFinalStage] = useState<TournamentFormat>('single_elimination')
  const [groupStageFormat, setGroupStageFormat] = useState<GroupStageFormat>('round_robin')
  const [hasPlacementMatches, setHasPlacementMatches] = useState(false)
  const [doubleStageGroupSize, setDoubleStageGroupSize] = useState('4')
  const [doubleStageAdvancePerGroup, setDoubleStageAdvancePerGroup] = useState('2')
  const [swissPointsMatchWin, setSwissPointsMatchWin] = useState('1')
  const [swissPointsMatchTie, setSwissPointsMatchTie] = useState('0.5')
  const [swissPointsGameWin, setSwissPointsGameWin] = useState('0')
  const [swissPointsGameTie, setSwissPointsGameTie] = useState('0')
  const [swissPointsBye, setSwissPointsBye] = useState('1')
  const [swissRankingMode, setSwissRankingMode] = useState<SwissRankingRule>('standings_points')
  const [swissTieBreak1, setSwissTieBreak1] = useState<SwissRankingRule>('game_set_wins')
  const [swissTieBreak2, setSwissTieBreak2] = useState<SwissRankingRule>('game_set_difference')
  const [swissTieBreak3, setSwissTieBreak3] = useState<SwissRankingRule>('median_buchholz')
  const [roundRobinRoundsPerOpponent, setRoundRobinRoundsPerOpponent] = useState<'1' | '2' | '3'>('1')
  const [roundRobinPointsMatchWin, setRoundRobinPointsMatchWin] = useState('1')
  const [roundRobinPointsMatchTie, setRoundRobinPointsMatchTie] = useState('0.5')
  const [roundRobinPointsGameWin, setRoundRobinPointsGameWin] = useState('0')
  const [roundRobinPointsGameTie, setRoundRobinPointsGameTie] = useState('0')
  const [roundRobinPointsBye, setRoundRobinPointsBye] = useState('1')
  const [roundRobinRankBy, setRoundRobinRankBy] = useState<RoundRobinRankingRule>('match_wins')
  const [roundRobinTieBreak1, setRoundRobinTieBreak1] = useState<RoundRobinRankingRule>('wins_vs_tied_participants')
  const [roundRobinTieBreak2, setRoundRobinTieBreak2] = useState<RoundRobinRankingRule>('game_set_wins')
  const [roundRobinTieBreak3, setRoundRobinTieBreak3] = useState<RoundRobinRankingRule>('standings_points')
  const [doubleElimSplitParticipants, setDoubleElimSplitParticipants] = useState(false)
  const [doubleElimGrandFinalsMode, setDoubleElimGrandFinalsMode] = useState<'reset' | 'single'>('reset')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isFeeConfirmationOpen, setIsFeeConfirmationOpen] = useState(false)
  const [hasAcknowledgedTournamentFee, setHasAcknowledgedTournamentFee] = useState(false)

  const normalizedSlug = useMemo(() => toSlug(urlSegment), [urlSegment])
  const slugPreview = normalizedSlug ? `bleyd.ph/${normalizedSlug}` : 'bleyd.ph/<slug>'
  const isTwoStage = bracketType === 'two_stage'
  const isSwissSettingsActive = finalStage === 'swiss' || (isTwoStage && groupStageFormat === 'swiss')
  const isRoundRobinSettingsActive = finalStage === 'round_robin'
    || (isTwoStage && groupStageFormat === 'round_robin')
  const canCreateTournament = authSession.capabilities.can_create_tournament
  const freeTournamentCreationsRemaining = Math.max(
    0,
    authSession.capabilities.free_tournament_creations_remaining ?? 0,
  )
  const tournamentCreationFeeBz = Math.max(
    0,
    authSession.capabilities.tournament_creation_fee_bz ?? 5,
  )
  const feeApplies = canCreateTournament && freeTournamentCreationsRemaining <= 0

  useEffect(() => {
    let ignore = false
    setIsLoadingRegions(true)
    setLocationError(null)

    void fetchRegions()
      .then((options) => {
        if (ignore) {
          return
        }

        setRegionOptions(options)
      })
      .catch((error) => {
        if (ignore) {
          return
        }

        setLocationError(resolveApiErrorMessage(error))
        setRegionOptions([])
      })
      .finally(() => {
        if (!ignore) {
          setIsLoadingRegions(false)
        }
      })

    return () => {
      ignore = true
    }
  }, [])

  useEffect(() => {
    const parsedRegionId = Number(regionId)
    if (!Number.isFinite(parsedRegionId) || parsedRegionId <= 0) {
      setProvinceOptions([])
      setCityOptions([])
      setProvinceId('')
      setCityId('')
      return
    }

    let ignore = false
    setIsLoadingProvinces(true)
    setLocationError(null)
    setProvinceId('')
    setCityId('')
    setCityOptions([])

    void fetchProvinces(parsedRegionId)
      .then((options) => {
        if (ignore) {
          return
        }

        setProvinceOptions(options)
      })
      .catch((error) => {
        if (ignore) {
          return
        }

        setLocationError(resolveApiErrorMessage(error))
        setProvinceOptions([])
      })
      .finally(() => {
        if (!ignore) {
          setIsLoadingProvinces(false)
        }
      })

    return () => {
      ignore = true
    }
  }, [regionId])

  useEffect(() => {
    const parsedProvinceId = Number(provinceId)
    if (!Number.isFinite(parsedProvinceId) || parsedProvinceId <= 0) {
      setCityOptions([])
      setCityId('')
      return
    }

    let ignore = false
    setIsLoadingCities(true)
    setLocationError(null)
    setCityId('')

    void fetchCities(parsedProvinceId)
      .then((options) => {
        if (ignore) {
          return
        }

        setCityOptions(options)
      })
      .catch((error) => {
        if (ignore) {
          return
        }

        setLocationError(resolveApiErrorMessage(error))
        setCityOptions([])
      })
      .finally(() => {
        if (!ignore) {
          setIsLoadingCities(false)
        }
      })

    return () => {
      ignore = true
    }
  }, [provinceId])

  useEffect(() => {
    if (
      bracketType === 'two_stage'
      && (finalStage === 'swiss' || finalStage === 'round_robin')
    ) {
      setFinalStage('single_elimination')
    }
  }, [bracketType, finalStage])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      setSubmitError('Tournament name is required.')
      return
    }

    // PRD-26: a banner image and a full region/province/city are required to create a tournament.
    if (!(bannerFile instanceof File)) {
      setSubmitError('A banner image is required to create a tournament.')
      return
    }
    if (!regionId || !provinceId || !cityId) {
      setSubmitError('Select a region, province, and city to create a tournament.')
      return
    }

    if (isSubmitting) {
      return
    }

    if (feeApplies && !hasAcknowledgedTournamentFee) {
      setIsFeeConfirmationOpen(true)
      return
    }

    setIsSubmitting(true)
    setSubmitError(null)

    try {
      const payload: {
        title: string
        slug?: string
        description?: string
        type_name: 'single_stage' | 'double_stage'
        format_name: TournamentFormat
        has_placement_matches: boolean
        auto_assign_stations: boolean
        visibility: TournamentVisibility
        max_players?: number
        starts_at?: string
        ends_at?: string
        region_id?: number
        province_id?: number
        city_id?: number
        swiss_points_match_win?: number
        swiss_points_match_tie?: number
        swiss_points_game_win?: number
        swiss_points_game_tie?: number
        swiss_points_bye?: number
        swiss_ranking_mode?: SwissRankingRule
        swiss_tie_break_1?: SwissRankingRule
        swiss_tie_break_2?: SwissRankingRule
        swiss_tie_break_3?: SwissRankingRule
        round_robin_rounds_per_opponent?: number
        round_robin_points_match_win?: number
        round_robin_points_match_tie?: number
        round_robin_points_game_win?: number
        round_robin_points_game_tie?: number
        round_robin_points_bye?: number
        round_robin_ranking_mode?: RoundRobinRankingRule
        round_robin_tie_break_1?: RoundRobinRankingRule
        round_robin_tie_break_2?: RoundRobinRankingRule
        round_robin_tie_break_3?: RoundRobinRankingRule
        double_elim_split_participants?: boolean
        double_elim_grand_finals_mode?: 'reset' | 'single'
        double_stage_group_size?: number
        double_stage_advance_per_group?: number
        double_stage_group_format_name?: GroupStageFormat
      } = {
        title: trimmedTitle,
        type_name: bracketType === 'two_stage' ? 'double_stage' : 'single_stage',
        format_name: finalStage,
        has_placement_matches: hasPlacementMatches,
        auto_assign_stations: autoAssignStations,
        visibility,
      }

      const trimmedDescription = description.trim()
      if (trimmedDescription) {
        payload.description = trimmedDescription
      }

      if (normalizedSlug) {
        payload.slug = normalizedSlug
      }

      if (hasParticipantCap) {
        const parsedMaxPlayers = Number.parseInt(participantCap, 10)
        if (Number.isFinite(parsedMaxPlayers) && parsedMaxPlayers > 0) {
          payload.max_players = parsedMaxPlayers
        }
      }

      const parsedRegionId = Number.parseInt(regionId, 10)
      const parsedProvinceId = Number.parseInt(provinceId, 10)
      const parsedCityId = Number.parseInt(cityId, 10)

      if (Number.isFinite(parsedRegionId) && parsedRegionId > 0) {
        payload.region_id = parsedRegionId
      }

      if (Number.isFinite(parsedProvinceId) && parsedProvinceId > 0) {
        payload.province_id = parsedProvinceId
      }

      if (Number.isFinite(parsedCityId) && parsedCityId > 0) {
        payload.city_id = parsedCityId
      }

      const isDoubleStage = payload.type_name === 'double_stage'
      const activeSwissSettings = payload.format_name === 'swiss' || (isDoubleStage && groupStageFormat === 'swiss')
      const activeRoundRobinSettings = payload.format_name === 'round_robin'
        || (isDoubleStage && groupStageFormat === 'round_robin')

      if (activeSwissSettings) {
        const matchWin = Number.parseFloat(swissPointsMatchWin)
        const matchTie = Number.parseFloat(swissPointsMatchTie)
        const gameWin = Number.parseFloat(swissPointsGameWin)
        const gameTie = Number.parseFloat(swissPointsGameTie)
        const bye = Number.parseFloat(swissPointsBye)
        const swissPoints = [matchWin, matchTie, gameWin, gameTie, bye]
        if (swissPoints.some((value) => !Number.isFinite(value) || value < 0)) {
          setSubmitError('Swiss scoring values must be valid numbers greater than or equal to zero.')
          setIsSubmitting(false)
          return
        }

        payload.swiss_points_match_win = matchWin
        payload.swiss_points_match_tie = matchTie
        payload.swiss_points_game_win = gameWin
        payload.swiss_points_game_tie = gameTie
        payload.swiss_points_bye = bye
        payload.swiss_ranking_mode = swissRankingMode
        payload.swiss_tie_break_1 = swissTieBreak1
        payload.swiss_tie_break_2 = swissTieBreak2
        payload.swiss_tie_break_3 = swissTieBreak3
      }

      if (activeRoundRobinSettings) {
        const roundsPerOpponent = Number.parseInt(roundRobinRoundsPerOpponent, 10)
        const matchWin = Number.parseFloat(roundRobinPointsMatchWin)
        const matchTie = Number.parseFloat(roundRobinPointsMatchTie)
        const gameWin = Number.parseFloat(roundRobinPointsGameWin)
        const gameTie = Number.parseFloat(roundRobinPointsGameTie)
        const bye = Number.parseFloat(roundRobinPointsBye)
        const roundRobinPoints = [matchWin, matchTie, gameWin, gameTie, bye]

        if (!Number.isFinite(roundsPerOpponent) || roundsPerOpponent < 1 || roundsPerOpponent > 3) {
          setSubmitError('Round robin rounds per opponent must be between 1 and 3.')
          setIsSubmitting(false)
          return
        }

        if (roundRobinPoints.some((value) => !Number.isFinite(value) || value < 0)) {
          setSubmitError('Round robin scoring values must be valid numbers greater than or equal to zero.')
          setIsSubmitting(false)
          return
        }

        payload.round_robin_rounds_per_opponent = roundsPerOpponent
        payload.round_robin_points_match_win = matchWin
        payload.round_robin_points_match_tie = matchTie
        payload.round_robin_points_game_win = gameWin
        payload.round_robin_points_game_tie = gameTie
        payload.round_robin_points_bye = bye
        payload.round_robin_ranking_mode = roundRobinRankBy
        payload.round_robin_tie_break_1 = roundRobinTieBreak1
        payload.round_robin_tie_break_2 = roundRobinTieBreak2
        payload.round_robin_tie_break_3 = roundRobinTieBreak3
      }

      if (payload.format_name === 'double_elimination') {
        payload.double_elim_split_participants = doubleElimSplitParticipants
        payload.double_elim_grand_finals_mode = doubleElimGrandFinalsMode
      }

      if (isDoubleStage) {
        const parsedGroupSize = Number.parseInt(doubleStageGroupSize, 10)
        const parsedAdvance = Number.parseInt(doubleStageAdvancePerGroup, 10)
        if (!Number.isFinite(parsedGroupSize) || parsedGroupSize < 2) {
          setSubmitError('Group size must be at least 2 for two-stage tournaments.')
          setIsSubmitting(false)
          return
        }

        if (!Number.isFinite(parsedAdvance) || parsedAdvance < 1 || parsedAdvance > parsedGroupSize) {
          setSubmitError('Advance per group must be between 1 and group size.')
          setIsSubmitting(false)
          return
        }

        payload.double_stage_group_size = parsedGroupSize
        payload.double_stage_advance_per_group = parsedAdvance
        payload.double_stage_group_format_name = groupStageFormat
      }

      const trimmedStartDate = startDate.trim()
      const trimmedStartTime = startTime.trim()
      let parsedStart: Date | null = null
      if (trimmedStartDate || trimmedStartTime) {
        if (!trimmedStartDate || !trimmedStartTime) {
          setSubmitError('Start date and time are both required.')
          setIsSubmitting(false)
          return
        }

        parsedStart = new Date(`${trimmedStartDate}T${trimmedStartTime}`)
        if (Number.isNaN(parsedStart.getTime())) {
          setSubmitError('Start date and time is invalid.')
          setIsSubmitting(false)
          return
        }

        payload.starts_at = parsedStart.toISOString()
      }

      const trimmedEndDate = endDate.trim()
      const trimmedEndTime = endTime.trim()
      if (trimmedEndDate || trimmedEndTime) {
        if (!trimmedEndDate || !trimmedEndTime) {
          setSubmitError('End date and time are both required.')
          setIsSubmitting(false)
          return
        }

        const parsedEnd = new Date(`${trimmedEndDate}T${trimmedEndTime}`)
        if (Number.isNaN(parsedEnd.getTime())) {
          setSubmitError('End date and time is invalid.')
          setIsSubmitting(false)
          return
        }

        if (parsedStart && parsedEnd.getTime() < parsedStart.getTime()) {
          setSubmitError('End date and time must be after the start date and time.')
          setIsSubmitting(false)
          return
        }

        payload.ends_at = parsedEnd.toISOString()
      }

      const formData = new FormData()
      appendFormField(formData, 'title', payload.title)
      appendFormField(formData, 'type_name', payload.type_name)
      appendFormField(formData, 'format_name', payload.format_name)
      appendFormField(formData, 'has_placement_matches', payload.has_placement_matches)
      appendFormField(formData, 'auto_assign_stations', payload.auto_assign_stations)
      appendFormField(formData, 'visibility', payload.visibility)
      appendFormField(formData, 'slug', payload.slug)
      appendFormField(formData, 'description', payload.description)
      appendFormField(formData, 'max_players', payload.max_players)
      appendFormField(formData, 'starts_at', payload.starts_at)
      appendFormField(formData, 'ends_at', payload.ends_at)
      appendFormField(formData, 'region_id', payload.region_id)
      appendFormField(formData, 'province_id', payload.province_id)
      appendFormField(formData, 'city_id', payload.city_id)
      appendFormField(formData, 'swiss_points_match_win', payload.swiss_points_match_win)
      appendFormField(formData, 'swiss_points_match_tie', payload.swiss_points_match_tie)
      appendFormField(formData, 'swiss_points_game_win', payload.swiss_points_game_win)
      appendFormField(formData, 'swiss_points_game_tie', payload.swiss_points_game_tie)
      appendFormField(formData, 'swiss_points_bye', payload.swiss_points_bye)
      appendFormField(formData, 'swiss_ranking_mode', payload.swiss_ranking_mode)
      appendFormField(formData, 'swiss_tie_break_1', payload.swiss_tie_break_1)
      appendFormField(formData, 'swiss_tie_break_2', payload.swiss_tie_break_2)
      appendFormField(formData, 'swiss_tie_break_3', payload.swiss_tie_break_3)
      appendFormField(formData, 'round_robin_rounds_per_opponent', payload.round_robin_rounds_per_opponent)
      appendFormField(formData, 'round_robin_points_match_win', payload.round_robin_points_match_win)
      appendFormField(formData, 'round_robin_points_match_tie', payload.round_robin_points_match_tie)
      appendFormField(formData, 'round_robin_points_game_win', payload.round_robin_points_game_win)
      appendFormField(formData, 'round_robin_points_game_tie', payload.round_robin_points_game_tie)
      appendFormField(formData, 'round_robin_points_bye', payload.round_robin_points_bye)
      appendFormField(formData, 'round_robin_ranking_mode', payload.round_robin_ranking_mode)
      appendFormField(formData, 'round_robin_tie_break_1', payload.round_robin_tie_break_1)
      appendFormField(formData, 'round_robin_tie_break_2', payload.round_robin_tie_break_2)
      appendFormField(formData, 'round_robin_tie_break_3', payload.round_robin_tie_break_3)
      appendFormField(formData, 'double_elim_split_participants', payload.double_elim_split_participants)
      appendFormField(formData, 'double_elim_grand_finals_mode', payload.double_elim_grand_finals_mode)
      appendFormField(formData, 'double_stage_group_size', payload.double_stage_group_size)
      appendFormField(formData, 'double_stage_advance_per_group', payload.double_stage_advance_per_group)
      appendFormField(formData, 'double_stage_group_format_name', payload.double_stage_group_format_name)

      if (bannerFile instanceof File) {
        formData.append('banner', bannerFile)
      }

      const response = await apiAxios.post<CreateTournamentResponse>('/tournaments', formData)
      const resource = response.data.data
      const idOrSlug = String(resource.slug || resource.id)

      const registrationPayload: {
        registration_type: 'open_signup'
        fee_type: FeeType
        fee_amount?: number
        require_payment: boolean
        require_check_in: boolean
        check_in_duration?: number
        check_in_admin_only: boolean
        is_tentative: boolean
        timezone: string
        registration_start_at?: string
      } = {
        registration_type: 'open_signup',
        fee_type: feeType,
        require_payment: feeType === 'paid',
        require_check_in: requireCheckIn,
        check_in_admin_only: requireCheckIn ? checkInAdminOnly : false,
        is_tentative: isTentative,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Manila',
      }

      if (feeType === 'paid') {
        const parsedFeeAmount = Number.parseFloat(registrationFeeAmount)
        if (!Number.isFinite(parsedFeeAmount) || parsedFeeAmount <= 0) {
          setSubmitError('Paid tournaments need a registration fee greater than zero.')
          setIsSubmitting(false)
          return
        }

        registrationPayload.fee_amount = parsedFeeAmount
      }

      if (requireCheckIn) {
        const parsedDuration = Number.parseInt(checkInDuration, 10)
        if (Number.isFinite(parsedDuration) && parsedDuration > 0) {
          registrationPayload.check_in_duration = parsedDuration
        }
      }

      if (payload.starts_at) {
        registrationPayload.registration_start_at = payload.starts_at
      }

      await apiAxios.patch(`/tournaments/${idOrSlug}/registrations`, registrationPayload)

      navigate(routePaths.tournamentDetail(idOrSlug), { replace: true })
    } catch (error) {
      setSubmitError(resolveApiErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  function handleConfirmTournamentFee() {
    setIsFeeConfirmationOpen(false)
    setHasAcknowledgedTournamentFee(true)
    formRef.current?.requestSubmit()
  }

  return (
    <MainLayout>
      <AuthenticatedPageShell>
        <section className="mt-3 rounded-xl border border-bleyd-accent/20 bg-black/45 p-3 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 text-bleyd-accent/90">
                <CalendarPlus2 className="size-4" aria-hidden="true" />
                <h1 className="font-display text-xl uppercase tracking-[0.1em] text-white sm:text-2xl">
                  Create a New Tournament
                </h1>
              </div>
              <Link
                to={routePaths.tournaments}
                className="inline-flex h-9 items-center justify-center gap-2 rounded-sm border border-white/12 bg-black/30 px-3 text-xs font-semibold uppercase tracking-[0.12em] text-white/80 transition hover:border-white/25 hover:text-white"
              >
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                Back to tournaments
              </Link>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {canCreateTournament ? (
                freeTournamentCreationsRemaining > 0 ? (
                  <div className="inline-flex items-center gap-2 rounded-sm border border-amber-400/35 bg-amber-300/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-amber-200">
                    <CircleAlert className="size-3.5 shrink-0" aria-hidden="true" />
                    {freeTournamentCreationsRemaining} free tournament
                    {freeTournamentCreationsRemaining === 1 ? '' : 's'} remaining
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-2 rounded-sm border border-amber-400/35 bg-amber-300/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-amber-200">
                    <CircleAlert className="size-3.5 shrink-0" aria-hidden="true" />
                    Tournament creation fee active: {tournamentCreationFeeBz} BZ per tournament
                  </div>
                )
              ) : null}
            </div>

            <form ref={formRef} onSubmit={handleSubmit} className="mt-5 grid gap-6 xl:grid-cols-[1.15fr_1fr]">
              <div className="space-y-4">
                <label className="block">
                  <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                    Tournament Name
                  </span>
                  <input
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="Enter tournament name"
                    className="h-10 w-full rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-3 text-sm text-white placeholder:text-white/36 outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                    maxLength={255}
                    required
                  />
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                    Tournament URL
                  </span>
                  <input
                    value={urlSegment}
                    onChange={(event) => setUrlSegment(event.target.value)}
                    placeholder="bleyd.ph/your-slug"
                    className="h-10 w-full rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-3 text-sm text-white placeholder:text-white/36 outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                    maxLength={120}
                  />
                  <p className="mt-1 text-[11px] text-white/50">{slugPreview}</p>
                </label>

                <div className="space-y-2 rounded-sm border border-white/10 bg-black/30 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                    Tournament Visibility
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {(['public', 'private'] as const).map((value) => {
                      const Icon = value === 'public' ? Globe2 : Lock

                      return (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setVisibility(value)}
                          aria-pressed={visibility === value}
                          className={`inline-flex h-10 items-center justify-center gap-2 rounded-sm border text-xs font-semibold uppercase tracking-[0.1em] transition ${
                            visibility === value
                              ? 'border-bleyd-accent/60 bg-bleyd-accent/15 text-bleyd-accent'
                              : 'border-white/12 bg-white/5 text-white/60 hover:text-white/85'
                          }`}
                        >
                          <Icon className="size-3.5" aria-hidden="true" />
                          {value}
                        </button>
                      )
                    })}
                  </div>
                  <p className="text-[11px] leading-5 text-white/50">
                    Private tournaments stay out of public lists and can only be opened by organizers, supervisors, and registered or invited bladers.
                  </p>
                </div>

                <label className="block">
                  <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                    Description
                  </span>
                  <textarea
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    placeholder="Add tournament details…"
                    rows={5}
                    className="w-full rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-3 py-2 text-sm text-white placeholder:text-white/36 outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                  />
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                    Tournament Banner <span className="text-bleyd-accent">*</span>
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(event) => {
                      const file = event.target.files?.[0] ?? null
                      setBannerFile(file)
                    }}
                    className="h-10 w-full rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-3 text-sm text-white placeholder:text-white/36 outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                  />
                  <p className="mt-1 text-[11px] text-white/50">
                    Required. PNG/JPG/WebP up to 5MB.
                  </p>
                  {bannerFile ? (
                    <p className="mt-1 text-[11px] text-white/60">{bannerFile.name}</p>
                  ) : null}
                </label>

                <div className="space-y-2 rounded-sm border border-white/10 bg-black/30 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                    Tournament Location <span className="text-bleyd-accent">*</span>
                  </p>
                  <div className="grid gap-2 lg:grid-cols-3">
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/75">
                        Region
                      </span>
                      <select
                        value={regionId}
                        onChange={(event) => setRegionId(event.target.value)}
                        disabled={isLoadingRegions}
                        className="h-9 w-full rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-2 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <option value="">
                          {isLoadingRegions ? 'Loading regions…' : 'Select region'}
                        </option>
                        {regionOptions.map((option) => (
                          <option key={option.id} value={String(option.id)}>
                            {option.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block">
                      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/75">
                        Province
                      </span>
                      <select
                        value={provinceId}
                        onChange={(event) => setProvinceId(event.target.value)}
                        disabled={!regionId || isLoadingProvinces}
                        className="h-9 w-full rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-2 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <option value="">
                          {isLoadingProvinces ? 'Loading provinces…' : 'Select province'}
                        </option>
                        {provinceOptions.map((option) => (
                          <option key={option.id} value={String(option.id)}>
                            {option.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block">
                      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/75">
                        City
                      </span>
                      <select
                        value={cityId}
                        onChange={(event) => setCityId(event.target.value)}
                        disabled={!provinceId || isLoadingCities}
                        className="h-9 w-full rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-2 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <option value="">
                          {isLoadingCities ? 'Loading cities…' : 'Select city'}
                        </option>
                        {cityOptions.map((option) => (
                          <option key={option.id} value={String(option.id)}>
                            {option.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  {locationError ? (
                    <p className="text-xs text-[#f2b36f]">{locationError}</p>
                  ) : null}
                </div>

                <div className="space-y-3 rounded-sm border border-white/10 bg-black/30 p-3">
                  <div>
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                      Registration Fee
                    </p>
                    <div className="inline-flex overflow-hidden rounded-sm border border-white/12">
                      <button
                        type="button"
                        onClick={() => {
                          setFeeType('free')
                        }}
                        className={`h-8 px-3 text-xs font-semibold uppercase tracking-[0.1em] transition ${
                          feeType === 'free'
                            ? 'bg-bleyd-accent text-black'
                            : 'bg-black/30 text-white/75 hover:bg-black/45'
                        }`}
                      >
                        Free
                      </button>
                      <button
                        type="button"
                        onClick={() => setFeeType('paid')}
                        className={`h-8 border-l border-white/12 px-3 text-xs font-semibold uppercase tracking-[0.1em] transition ${
                          feeType === 'paid'
                            ? 'bg-bleyd-accent text-black'
                            : 'bg-black/30 text-white/75 hover:bg-black/45'
                        }`}
                      >
                        Paid
                      </button>
                    </div>
                    {feeType === 'paid' ? (
                      <div className="mt-2 space-y-2">
                        <label className="block">
                          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/75">
                            Registration Fee BZ
                          </span>
                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={registrationFeeAmount}
                            onChange={(event) => setRegistrationFeeAmount(event.target.value)}
                            placeholder="25.00"
                            className="h-9 w-40 rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-3 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                          />
                        </label>
                        <p className="text-xs leading-5 text-white/62">
                          Players will pay this BZ amount when they register. The fee is collected
                          from the player wallet and credited to the organizer. No payment proof is needed.
                        </p>
                      </div>
                    ) : null}
                  </div>

                  <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-white/85">
                    <input
                      type="checkbox"
                      checked={hasParticipantCap}
                      onChange={(event) => {
                        const isChecked = event.target.checked
                        setHasParticipantCap(isChecked)
                        if (!isChecked) {
                          setParticipantCap('')
                        }
                      }}
                      className="size-3.5 accent-bleyd-accent"
                    />
                    Specify a maximum number of participants
                  </label>

                  {hasParticipantCap ? (
                    <label className="block">
                      <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                        Participant Cap
                      </span>
                      <input
                        type="number"
                        min="1"
                        value={participantCap}
                        onChange={(event) => setParticipantCap(event.target.value)}
                        className="h-9 w-full max-w-36 rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-3 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                      />
                    </label>
                  ) : null}

                  <div className="grid gap-3 lg:grid-cols-2">
                    <div className="space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                        Tournament Start
                      </p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <label className="block">
                          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                            Start Date
                          </span>
                          <input
                            type="date"
                            value={startDate}
                            onChange={(event) => setStartDate(event.target.value)}
                            className="h-9 w-full rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-3 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                            Start Time
                          </span>
                          <input
                            type="time"
                            step={60}
                            value={startTime}
                            onChange={(event) => setStartTime(event.target.value)}
                            className="h-9 w-full rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-3 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                          />
                        </label>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                        Tournament End
                      </p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <label className="block">
                          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                            End Date
                          </span>
                          <input
                            type="date"
                            value={endDate}
                            onChange={(event) => setEndDate(event.target.value)}
                            className="h-9 w-full rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-3 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                            End Time
                          </span>
                          <input
                            type="time"
                            step={60}
                            value={endTime}
                            onChange={(event) => setEndTime(event.target.value)}
                            className="h-9 w-full rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-3 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                          />
                        </label>
                      </div>
                    </div>
                  </div>

                  <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-white/85">
                    <input
                      type="checkbox"
                      checked={isTentative}
                      onChange={(event) => setIsTentative(event.target.checked)}
                      className="size-3.5 accent-bleyd-accent"
                    />
                    Mark start time as tentative
                  </label>

                  <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-white/90">
                    <input
                      type="checkbox"
                      checked={requireCheckIn}
                      onChange={(event) => {
                        const isChecked = event.target.checked
                        setRequireCheckIn(isChecked)
                        if (!isChecked) {
                          setCheckInDuration('')
                          setCheckInAdminOnly(true)
                        }
                      }}
                      className="size-3.5 accent-bleyd-accent"
                    />
                    Require participants to check in
                  </label>

                  {requireCheckIn ? (
                    <div className="space-y-2 rounded-sm border border-white/10 bg-black/25 p-2.5">
                      <label className="grid gap-1 sm:grid-cols-[auto_90px_auto] sm:items-center">
                        <span className="text-sm text-white/80">Check-in opens</span>
                        <input
                          type="number"
                          min="1"
                          value={checkInDuration}
                          onChange={(event) => setCheckInDuration(event.target.value)}
                          className="h-8 w-full rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-2 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                        />
                        <span className="text-sm text-white/80">minutes before start time</span>
                      </label>

                      <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-white/80">
                        <input
                          type="checkbox"
                          checked={checkInAdminOnly}
                          onChange={(event) => setCheckInAdminOnly(event.target.checked)}
                          className="size-3.5 accent-bleyd-accent"
                        />
                        Check-in must be done in person with a tournament admin
                      </label>
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="space-y-4">
                <fieldset>
                  <legend className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                    Type
                  </legend>
                  <div className="flex flex-wrap items-center gap-6">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-white/88">
                      <input
                        type="radio"
                        name="bracket_type"
                        value="single_stage"
                        checked={bracketType === 'single_stage'}
                        onChange={() => setBracketType('single_stage')}
                        className="size-3.5 accent-bleyd-accent"
                      />
                      Single Stage
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-white/88">
                      <input
                        type="radio"
                        name="bracket_type"
                        value="two_stage"
                        checked={bracketType === 'two_stage'}
                        onChange={() => setBracketType('two_stage')}
                        className="size-3.5 accent-bleyd-accent"
                      />
                      Two Stage
                    </label>
                  </div>
                </fieldset>

                <label className="block">
                  <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                    {isTwoStage ? 'Final Stage Format' : 'Tournament Format'}
                  </span>
                  <select
                    value={finalStage}
                    onChange={(event) => setFinalStage(event.target.value as TournamentFormat)}
                    className="h-10 w-full rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-3 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                  >
                    <option value="single_elimination">Single Elimination</option>
                    <option value="double_elimination">Double Elimination</option>
                    {!isTwoStage ? <option value="swiss">Swiss</option> : null}
                    {!isTwoStage ? <option value="round_robin">Round Robin</option> : null}
                  </select>
                </label>

                {isTwoStage ? (
                  <div className="space-y-2 rounded-sm border border-white/10 bg-black/25 p-2.5">
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                        Group Stage Format
                      </span>
                      <select
                        value={groupStageFormat}
                        onChange={(event) => setGroupStageFormat(event.target.value as GroupStageFormat)}
                        className="h-8 w-full rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-2 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                      >
                        <option value="round_robin">Round Robin</option>
                        <option value="swiss">Swiss</option>
                      </select>
                    </label>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                          Participants Per Group
                        </span>
                        <input
                          type="number"
                          min="2"
                          max="32"
                          value={doubleStageGroupSize}
                          onChange={(event) => setDoubleStageGroupSize(event.target.value)}
                          className="h-8 w-full rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-2 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                          Advance Per Group
                        </span>
                        <input
                          type="number"
                          min="1"
                          max={Number.parseInt(doubleStageGroupSize, 10) || 32}
                          value={doubleStageAdvancePerGroup}
                          onChange={(event) => setDoubleStageAdvancePerGroup(event.target.value)}
                          className="h-8 w-full rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-2 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                        />
                      </label>
                    </div>
                  </div>
                ) : null}

                {isSwissSettingsActive ? (
                  <div className="space-y-3 rounded-sm border border-white/10 bg-black/25 p-2.5">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                        Swiss Scoring
                      </p>
                      <p className="mt-1 text-xs leading-5 text-white/55">
                        These values determine standings points. Tie-break order below decides how equal rows are sorted.
                      </p>
                    </div>
                    <label className="grid gap-1 sm:grid-cols-[auto_110px] sm:items-center">
                      <span className="text-sm text-white/80">points per match win</span>
                      <input
                        name="swiss_points_match_win"
                        type="number"
                        step="0.01"
                        autoComplete="off"
                        value={swissPointsMatchWin}
                        onChange={(event) => setSwissPointsMatchWin(event.target.value)}
                        className="h-8 rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-2 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                      />
                    </label>
                    <label className="grid gap-1 sm:grid-cols-[auto_110px] sm:items-center">
                      <span className="text-sm text-white/80">points per match tie</span>
                      <input
                        name="swiss_points_match_tie"
                        type="number"
                        step="0.01"
                        autoComplete="off"
                        value={swissPointsMatchTie}
                        onChange={(event) => setSwissPointsMatchTie(event.target.value)}
                        className="h-8 rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-2 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                      />
                    </label>
                    <label className="grid gap-1 sm:grid-cols-[auto_110px] sm:items-center">
                      <span className="text-sm text-white/80">points per game/set win</span>
                      <input
                        name="swiss_points_game_win"
                        type="number"
                        step="0.01"
                        autoComplete="off"
                        value={swissPointsGameWin}
                        onChange={(event) => setSwissPointsGameWin(event.target.value)}
                        className="h-8 rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-2 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                      />
                    </label>
                    <label className="grid gap-1 sm:grid-cols-[auto_110px] sm:items-center">
                      <span className="text-sm text-white/80">points per game/set tie</span>
                      <input
                        name="swiss_points_game_tie"
                        type="number"
                        step="0.01"
                        autoComplete="off"
                        value={swissPointsGameTie}
                        onChange={(event) => setSwissPointsGameTie(event.target.value)}
                        className="h-8 rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-2 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                      />
                    </label>
                    <label className="grid gap-1 sm:grid-cols-[auto_110px] sm:items-center">
                      <span className="text-sm text-white/80">points per bye</span>
                      <input
                        name="swiss_points_bye"
                        type="number"
                        step="0.01"
                        autoComplete="off"
                        value={swissPointsBye}
                        onChange={(event) => setSwissPointsBye(event.target.value)}
                        className="h-8 rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-2 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                      />
                    </label>

                    <div className="space-y-2 rounded-sm border border-white/10 bg-black/30 p-2.5">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                          Advanced Tie Breaks
                        </p>
                        <p className="mt-1 text-xs leading-5 text-white/55">
                          The saved order is used by the Swiss standings service after results are reported.
                        </p>
                      </div>
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                          Rank by
                        </span>
                        <select
                          name="swiss_ranking_mode"
                          value={swissRankingMode}
                          onChange={(event) => setSwissRankingMode(event.target.value as SwissRankingRule)}
                          className="h-8 w-full rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-2 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                        >
                          {SWISS_RANKING_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                          Tie Break #1
                        </span>
                        <select
                          name="swiss_tie_break_1"
                          value={swissTieBreak1}
                          onChange={(event) => setSwissTieBreak1(event.target.value as SwissRankingRule)}
                          className="h-8 w-full rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-2 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                        >
                          {SWISS_RANKING_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                          Tie Break #2
                        </span>
                        <select
                          name="swiss_tie_break_2"
                          value={swissTieBreak2}
                          onChange={(event) => setSwissTieBreak2(event.target.value as SwissRankingRule)}
                          className="h-8 w-full rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-2 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                        >
                          {SWISS_RANKING_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                          Tie Break #3
                        </span>
                        <select
                          name="swiss_tie_break_3"
                          value={swissTieBreak3}
                          onChange={(event) => setSwissTieBreak3(event.target.value as SwissRankingRule)}
                          className="h-8 w-full rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-2 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                        >
                          {SWISS_RANKING_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </div>
                ) : null}

                {isRoundRobinSettingsActive ? (
                  <div className="space-y-3 rounded-sm border border-white/10 bg-black/25 p-2.5">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                        Round Robin Settings
                      </p>
                      <p className="mt-1 text-xs leading-5 text-white/55">
                        Configure schedule, scoring, and the standings tie-break chain for round robin play.
                      </p>
                    </div>
                    <label className="grid gap-1 sm:grid-cols-[auto_110px] sm:items-center">
                      <span className="text-sm text-white/80">Participants play each other</span>
                      <select
                        name="round_robin_rounds_per_opponent"
                        value={roundRobinRoundsPerOpponent}
                        onChange={(event) =>
                          setRoundRobinRoundsPerOpponent(event.target.value as '1' | '2' | '3')
                        }
                        className="h-8 rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-2 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                      >
                        <option value="1">once</option>
                        <option value="2">twice</option>
                        <option value="3">three times</option>
                      </select>
                    </label>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <label className="grid gap-1 sm:grid-cols-[auto_110px] sm:items-center">
                        <span className="text-sm text-white/80">points per match win</span>
                        <input
                          name="round_robin_points_match_win"
                          type="number"
                          step="0.01"
                          autoComplete="off"
                          value={roundRobinPointsMatchWin}
                          onChange={(event) => setRoundRobinPointsMatchWin(event.target.value)}
                          className="h-8 rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-2 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                        />
                      </label>
                      <label className="grid gap-1 sm:grid-cols-[auto_110px] sm:items-center">
                        <span className="text-sm text-white/80">points per match tie</span>
                        <input
                          name="round_robin_points_match_tie"
                          type="number"
                          step="0.01"
                          autoComplete="off"
                          value={roundRobinPointsMatchTie}
                          onChange={(event) => setRoundRobinPointsMatchTie(event.target.value)}
                          className="h-8 rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-2 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                        />
                      </label>
                      <label className="grid gap-1 sm:grid-cols-[auto_110px] sm:items-center">
                        <span className="text-sm text-white/80">points per game/set win</span>
                        <input
                          name="round_robin_points_game_win"
                          type="number"
                          step="0.01"
                          autoComplete="off"
                          value={roundRobinPointsGameWin}
                          onChange={(event) => setRoundRobinPointsGameWin(event.target.value)}
                          className="h-8 rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-2 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                        />
                      </label>
                      <label className="grid gap-1 sm:grid-cols-[auto_110px] sm:items-center">
                        <span className="text-sm text-white/80">points per game/set tie</span>
                        <input
                          name="round_robin_points_game_tie"
                          type="number"
                          step="0.01"
                          autoComplete="off"
                          value={roundRobinPointsGameTie}
                          onChange={(event) => setRoundRobinPointsGameTie(event.target.value)}
                          className="h-8 rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-2 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                        />
                      </label>
                      <label className="grid gap-1 sm:grid-cols-[auto_110px] sm:items-center sm:col-span-2">
                        <span className="text-sm text-white/80">points per bye</span>
                        <input
                          name="round_robin_points_bye"
                          type="number"
                          step="0.01"
                          autoComplete="off"
                          value={roundRobinPointsBye}
                          onChange={(event) => setRoundRobinPointsBye(event.target.value)}
                          className="h-8 rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-2 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                        />
                      </label>
                    </div>

                    <div className="space-y-2 rounded-sm border border-white/10 bg-black/30 p-2.5">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                          Advanced Tie Breaks
                        </p>
                        <p className="mt-1 text-xs leading-5 text-white/55">
                          These selectors drive the actual round robin standings order after results are reported.
                        </p>
                      </div>
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                          Rank by
                        </span>
                        <select
                          name="round_robin_ranking_mode"
                          value={roundRobinRankBy}
                          onChange={(event) => setRoundRobinRankBy(event.target.value as RoundRobinRankingRule)}
                          className="h-8 w-full rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-2 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                        >
                          {ROUND_ROBIN_RANKING_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                          Tie Break #1
                        </span>
                        <select
                          name="round_robin_tie_break_1"
                          value={roundRobinTieBreak1}
                          onChange={(event) => setRoundRobinTieBreak1(event.target.value as RoundRobinRankingRule)}
                          className="h-8 w-full rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-2 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                        >
                          {ROUND_ROBIN_RANKING_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                          Tie Break #2
                        </span>
                        <select
                          name="round_robin_tie_break_2"
                          value={roundRobinTieBreak2}
                          onChange={(event) => setRoundRobinTieBreak2(event.target.value as RoundRobinRankingRule)}
                          className="h-8 w-full rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-2 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                        >
                          {ROUND_ROBIN_RANKING_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                          Tie Break #3
                        </span>
                        <select
                          name="round_robin_tie_break_3"
                          value={roundRobinTieBreak3}
                          onChange={(event) => setRoundRobinTieBreak3(event.target.value as RoundRobinRankingRule)}
                          className="h-8 w-full rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-2 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                        >
                          {ROUND_ROBIN_RANKING_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </div>
                ) : null}

                {finalStage === 'double_elimination' ? (
                  <div className="space-y-2 rounded-sm border border-white/10 bg-black/25 p-2.5">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-white/80">
                      <input
                        type="checkbox"
                        checked={doubleElimSplitParticipants}
                        onChange={(event) => setDoubleElimSplitParticipants(event.target.checked)}
                        className="size-3.5 accent-bleyd-accent"
                      />
                      Split participants into balanced upper brackets
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/82">
                        Grand finals mode
                      </span>
                      <select
                        value={doubleElimGrandFinalsMode}
                        onChange={(event) =>
                          setDoubleElimGrandFinalsMode(event.target.value as 'reset' | 'single')
                        }
                        className="h-8 w-full rounded-sm border border-bleyd-accent/25 bg-[#042426]/70 px-2 text-sm text-white outline-none transition focus:border-bleyd-accent/65 focus:ring-2 focus:ring-bleyd-accent/25"
                      >
                        <option value="reset">Reset bracket final</option>
                        <option value="single">Single final match</option>
                      </select>
                    </label>
                  </div>
                ) : null}

                <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-white/85">
                  <input
                    type="checkbox"
                    checked={hasPlacementMatches}
                    onChange={(event) => setHasPlacementMatches(event.target.checked)}
                    className="size-3.5 accent-bleyd-accent"
                  />
                  Break ties with placement matches
                </label>

                <div className="space-y-1 rounded-sm border border-white/10 bg-black/25 px-3 py-2.5">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-white/85">
                    <input
                      type="checkbox"
                      checked={autoAssignStations}
                      onChange={(event) => setAutoAssignStations(event.target.checked)}
                      className="size-3.5 accent-bleyd-accent"
                    />
                    Enable automatic station assignment
                  </label>
                  <p className="text-[11px] leading-5 text-white/50">
                    Saves the station assignment preference for tournament flows that support automatic placement.
                  </p>
                </div>

                <p className="rounded-sm border border-white/10 bg-black/30 px-3 py-2 text-[11px] leading-5 text-white/55">
                  Tournament creation now saves bracket type, format, start time, location, placement rules, and Swiss/Round Robin standings configuration. Bracket rounds and matches are generated when tournament start is triggered.
                </p>

                {submitError ? (
                  <p className="rounded-sm border border-[#f2b36f]/35 bg-[#f2b36f]/8 px-3 py-2 text-xs text-[#f2b36f]">
                    {submitError}
                  </p>
                ) : null}

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <Link
                    to={routePaths.tournaments}
                    className="inline-flex h-9 items-center justify-center rounded-sm border border-white/12 bg-black/30 px-3 text-xs font-semibold uppercase tracking-[0.12em] text-white/75 transition hover:border-white/25 hover:text-white"
                  >
                    Cancel
                  </Link>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex h-9 min-w-36 items-center justify-center rounded-sm border border-bleyd-accent/70 bg-bleyd-accent px-4 text-xs font-semibold uppercase tracking-[0.12em] text-black shadow-[0_0_0_1px_rgba(100,198,194,0.35),0_0_20px_rgba(100,198,194,0.16)] transition hover:bg-[#7bd7d3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 disabled:cursor-not-allowed disabled:opacity-65"
                  >
                    {isSubmitting ? 'Creating…' : 'Create tournament'}
                  </button>
                </div>
              </div>
            </form>

            <Dialog
              open={isFeeConfirmationOpen}
              onOpenChange={(open) => {
                setIsFeeConfirmationOpen(open)
              }}
            >
              <DialogContent className="border-white/12 bg-[#0e1117] text-white sm:max-w-md" aria-describedby={undefined}>
                <DialogHeader>
                  <DialogTitle className="text-sm font-semibold uppercase tracking-[0.12em] text-white">
                    Confirm Tournament Fee
                  </DialogTitle>
                  <DialogDescription className="text-sm leading-6 text-white/65">
                    Free tournament slots are used up. Creating this tournament will deduct {tournamentCreationFeeBz} BZ from your wallet.
                  </DialogDescription>
                </DialogHeader>
                <div className="rounded-sm border border-amber-400/35 bg-amber-300/10 px-3 py-2 text-xs leading-5 text-amber-100">
                  Tournament creation now costs {tournamentCreationFeeBz} BZ once the free quota is gone.
                </div>
                <DialogFooter>
                  <Button
                    type="button"
                    variant="muted"
                    size="sm"
                    onClick={() => setIsFeeConfirmationOpen(false)}
                    disabled={isSubmitting}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleConfirmTournamentFee}
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? 'Creating…' : `Create and deduct ${tournamentCreationFeeBz} BZ`}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
        </section>
      </AuthenticatedPageShell>
    </MainLayout>
  )
}

export default CreateTournamentPage
