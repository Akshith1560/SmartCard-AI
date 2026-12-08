import { afterEach, describe, expect, it, vi } from 'vitest'
import { useWalletStore } from './walletStore'
import * as client from '@/lib/api/client'
import { walletApi } from '@/lib/api/endpoints'

describe('useWalletStore', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    useWalletStore.setState({
      methods: [],
      banks: [],
      cardProducts: [],
      isDemoMode: false,
      isLoading: false,
      loadError: null,
    })
  })

  it('transitions cleanly out of loading skeleton into signed-out Guest Mode after 401 token clear', async () => {
    let storedToken: string | null = 'expired-token'
    vi.spyOn(client, 'getStoredToken').mockImplementation(() => storedToken)
    vi.spyOn(walletApi, 'list').mockImplementation(async () => {
      storedToken = null
      throw new Error('Unauthorized')
    })

    await useWalletStore.getState().fetchWallet()

    const state = useWalletStore.getState()
    expect(state.isLoading).toBe(false)
    expect(state.loadError).toBeNull()
    expect(state.methods).toEqual([])
    expect(state.isDemoMode).toBe(false)
  })
})
