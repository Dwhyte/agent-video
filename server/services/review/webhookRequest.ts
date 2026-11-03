import { lookup } from 'node:dns/promises'
import { request as httpsRequest } from 'node:https'
import { request as httpRequest } from 'node:http'
import { isIP } from 'node:net'

export function publicIpv4(address: string): boolean {
  if (isIP(address) !== 4) return false
  const [a, b] = address.split('.').map(Number)
  return !(a === 0 || a === 10 || a === 127 || a! >= 224 || (a === 169 && b === 254) || (a === 172 && b! >= 16 && b! <= 31) || (a === 192 && (b === 168 || b === 0)) || (a === 100 && b! >= 64 && b! <= 127) || (a === 198 && (b === 18 || b === 19)))
}

export async function postNotesWebhook(url: URL, key: string, batchId: string, body: string): Promise<number> {
  const local = url.protocol === 'http:' && process.env.NODE_ENV !== 'production' && ['localhost','127.0.0.1'].includes(url.hostname)
  const addresses = await lookup(url.hostname, { all: true, family: 4 })
  if (!addresses.length || (!local && addresses.some(address => !publicIpv4(address.address)))) throw new Error('Webhook address is not public.')
  const address = addresses[0]!
  return new Promise((resolve, reject) => {
    const send = url.protocol === 'https:' ? httpsRequest : httpRequest
    const request = send(url, {
      method: 'POST', family: 4,
      // Pin the validated address so a second DNS answer cannot redirect to an internal service.
      lookup: (_hostname, _options, callback) => callback(null, address.address, address.family),
      signal: AbortSignal.timeout(8000),
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Accept: 'application/json', 'Idempotency-Key': batchId, 'Content-Length': Buffer.byteLength(body) },
    }, response => { response.resume(); resolve(response.statusCode ?? 500) })
    request.on('error', reject)
    request.end(body)
  })
}
