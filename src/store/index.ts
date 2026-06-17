import { configureStore } from '@reduxjs/toolkit'

import appReducer from './slices/appSlice'
import authReducer from './slices/authSlice'
import duelReducer from './slices/duelSlice'
import walletReducer from './slices/walletSlice'

export const store = configureStore({
  reducer: {
    app: appReducer,
    auth: authReducer,
    duel: duelReducer,
    wallet: walletReducer,
  },
})

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch
