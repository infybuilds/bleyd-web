import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

type WalletSettingsState = {
  minimumTopUpPhp: string
  withdrawalFeeRatePercent: string
}

const initialState: WalletSettingsState = {
  minimumTopUpPhp: '50.00',
  withdrawalFeeRatePercent: '0.00',
}

type WalletSettingsPayload = {
  minimum_top_up_php: string
  withdrawal_fee_rate_percent: string
}

const walletSlice = createSlice({
  name: 'wallet',
  initialState,
  reducers: {
    setWalletSettings(state, action: PayloadAction<WalletSettingsPayload>) {
      state.minimumTopUpPhp = action.payload.minimum_top_up_php
      state.withdrawalFeeRatePercent = action.payload.withdrawal_fee_rate_percent
    },
    setMinimumTopUpPhp(state, action: PayloadAction<string>) {
      state.minimumTopUpPhp = action.payload
    },
  },
})

export const { setWalletSettings, setMinimumTopUpPhp } = walletSlice.actions
export default walletSlice.reducer
