import { afterEach, expect, it, vi } from 'vitest'
const lookup = vi.hoisted(() => vi.fn())
vi.mock('node:dns/promises', () => ({ lookup }))
import { publicIpv4, postNotesWebhook } from './webhookRequest'
afterEach(() => vi.resetAllMocks())
it.each(['127.0.0.1','10.0.0.1','192.168.1.1','172.16.0.1','169.254.169.254','100.64.0.1','198.18.0.1','0.0.0.0','224.0.0.1','::1'])('rejects reserved webhook addresses: %s', address => {
  expect(publicIpv4(address)).toBe(false)
})
it('rejects a public-looking hostname resolving to a private address before connecting', async () => {
  lookup.mockResolvedValue([{ address: '127.0.0.1', family: 4 }])
  await expect(postNotesWebhook(new URL('https://webhook.example.com'), 'secret', 'batch', '{}')).rejects.toThrow('not public')
})
it('accepts public IPv4 addresses for webhook validation', () => {
  expect(publicIpv4('8.8.8.8')).toBe(true)
})
