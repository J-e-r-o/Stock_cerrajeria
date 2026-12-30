import { Client } from '@stomp/stompjs'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { API } from './api'

// Everything on screen that depends on the stock, the articles or the dollar
const KEYS = ['stock', 'movimientos', 'articulos', 'dashboard', 'informes', 'precios-config']

/** Reloads them when any device registers a movement or changes an article or the formulas, and when the dollar changes. Reconnects by itself. */
export function useStockUpdates(token?: string) {
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!token) return
    const reload = () => KEYS.forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }))
    const client = new Client({
      brokerURL: `${(API || window.location.origin).replace(/^http/, 'ws')}/ws`,
      connectHeaders: { Authorization: `Bearer ${token}` },
      onConnect: () => {
        client.subscribe('/topic/stock', reload)
        // Catches up with what changed while it was disconnected
        reload()
      },
      // The token was rejected: retrying with the same one is useless
      onStompError: () => { void client.deactivate() },
    })
    client.activate()
    return () => { void client.deactivate() }
  }, [token, queryClient])
}
