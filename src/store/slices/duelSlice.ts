import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

import type { DuelResource } from '../../features/home/services/homepageService'

type DuelState = {
  currentDuel: DuelResource | null
}

const initialState: DuelState = { currentDuel: null }

const duelSlice = createSlice({
  name: 'duel',
  initialState,
  reducers: {
    setCurrentDuel(state, action: PayloadAction<DuelResource>) {
      state.currentDuel = action.payload
    },
    clearCurrentDuel(state) {
      state.currentDuel = null
    },
  },
})

export const { setCurrentDuel, clearCurrentDuel } = duelSlice.actions
export default duelSlice.reducer
