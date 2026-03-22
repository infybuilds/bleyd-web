export type ChildProfileGender = 'male' | 'female' | 'do_not_specify'

export type ManagedChildProfile = {
  id: number
  blader_name: string
  first_name: string
  last_name: string
  gender: ChildProfileGender
  birthday: string
  created_at: string | null
  updated_at: string | null
}

export type ManagedChildProfilesMeta = {
  count: number
  limit: number
  remaining: number
}

export type ManagedChildProfilesResponse = {
  data: ManagedChildProfile[]
  meta: ManagedChildProfilesMeta
}

export type SaveChildProfilePayload = {
  blader_name: string
  first_name: string
  last_name: string
  gender: ChildProfileGender
  birthday: string
}
