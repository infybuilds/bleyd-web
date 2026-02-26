import { createSlice } from '@reduxjs/toolkit'

type AppState = {
  appName: string
  starterCount: number
}

const initialState: AppState = {
  appName: 'Bleyd Web',
  starterCount: 0,
}

const appSlice = createSlice({
  name: 'app',
  initialState,
  reducers: {
    incrementStarterCount(state) {
      state.starterCount += 1
    },
  },
})

export const { incrementStarterCount } = appSlice.actions
export default appSlice.reducer
