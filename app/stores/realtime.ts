import { defineStore } from 'pinia'

export type RealtimeConnectionStatus = 'idle' | 'connecting' | 'connected' | 'disconnected'

export const useRealtimeStore = defineStore('realtime', () => {
  const connectionStatus = ref<RealtimeConnectionStatus>('idle')

  function setConnectionStatus(status: RealtimeConnectionStatus): void {
    connectionStatus.value = status
  }

  return {
    connectionStatus,
    setConnectionStatus,
  }
})
