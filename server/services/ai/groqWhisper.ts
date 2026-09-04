export type GroqWhisperSegment = {
  id: number
  start: number
  end: number
  text: string
}

export type GroqVerboseTranscription = {
  text: string
  segments?: GroqWhisperSegment[]
}

export type GroqTranscriptionInput =
  | { kind: 'url'; url: string }
  | { kind: 'file'; buffer: Buffer; filename: string; mimeType: string }

const GROQ_TRANSCRIPTIONS_URL =
  'https://api.groq.com/openai/v1/audio/transcriptions'

const WHISPER_MODEL = 'whisper-large-v3-turbo'
const GROQ_ATTACHMENT_LIMIT_BYTES = 25 * 1024 * 1024
const MAX_ATTEMPTS = 3

function readEnv(name: string): string {
  return process.env[name]?.trim() ?? ''
}

export function isGroqConfigured(): boolean {
  return Boolean(readEnv('GROQ_API_KEY'))
}

export function requireGroqApiKey(): string {
  const key = readEnv('GROQ_API_KEY')

  if (!key) {
    throw new Error('GROQ_API_KEY is not configured.')
  }

  return key
}

export function isGroqFetchableUrl(url: string): boolean {
  try {
    const parsed = new URL(url)

    return parsed.protocol === 'https:' && parsed.hostname !== 'localhost'
  } catch {
    return false
  }
}

export function groqAttachmentFits(sizeBytes: number): boolean {
  return sizeBytes > 0 && sizeBytes <= GROQ_ATTACHMENT_LIMIT_BYTES
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

function isTransientNetworkError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false
  }

  const code = 'code' in error ? String(error.code) : ''

  return (
    code === 'ECONNRESET'
    || code === 'ETIMEDOUT'
    || code === 'ECONNREFUSED'
    || error.message.includes('socket hang up')
    || error.message.includes('ECONNRESET')
  )
}

function formatGroqFailure(status: number, detail: string): string {
  if (status === 502 || detail.includes('502 Bad Gateway')) {
    return 'Groq returned 502 while reading the audio. Retrying…'
  }

  if (status === 413 || detail.includes('too large')) {
    return 'This audio is too large for Groq Whisper (25MB upload limit).'
  }

  const trimmed = detail.trim()

  if (trimmed.startsWith('<') || trimmed === '') {
    return `Groq transcription failed with status ${status}.`
  }

  return `Groq transcription failed: ${trimmed.slice(0, 400)}`
}

function appendCommonFields(form: FormData): void {
  form.append('model', WHISPER_MODEL)
  form.append('response_format', 'verbose_json')
  form.append('timestamp_granularities[]', 'segment')
  form.append('language', 'en')
}

function buildForm(input: GroqTranscriptionInput): FormData {
  const form = new FormData()

  if (input.kind === 'url') {
    form.append('url', input.url)
  } else {
    const blob = new Blob([new Uint8Array(input.buffer)], {
      type: input.mimeType,
    })

    form.append('file', blob, input.filename)
  }

  appendCommonFields(form)

  return form
}

export async function transcribeWithGroq(
  input: GroqTranscriptionInput,
): Promise<GroqVerboseTranscription> {
  const apiKey = requireGroqApiKey()
  let lastError: Error | null = null

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const response = await fetch(GROQ_TRANSCRIPTIONS_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
        body: buildForm(input),
      })

      if (response.ok) {
        const payload = (await response.json()) as GroqVerboseTranscription

        return {
          text: payload.text?.trim() ?? '',
          segments: payload.segments ?? [],
        }
      }

      const detail = await response.text().catch(() => '')
      const error = new Error(formatGroqFailure(response.status, detail))

      if (
        attempt < MAX_ATTEMPTS
        && (response.status === 429 || response.status === 502 || response.status === 503)
      ) {
        lastError = error
        await sleep(1000 * 2 ** (attempt - 1))
        continue
      }

      throw error
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('Groq transcription failed')) {
        throw error
      }

      if (attempt < MAX_ATTEMPTS && isTransientNetworkError(error)) {
        lastError = error instanceof Error ? error : new Error('Groq network error.')
        await sleep(1000 * 2 ** (attempt - 1))
        continue
      }

      throw error
    }
  }

  throw lastError ?? new Error('Groq transcription failed.')
}

export async function transcribeAudioBuffer(input: {
  buffer: Buffer
  filename: string
  mimeType: string
}): Promise<GroqVerboseTranscription> {
  return transcribeWithGroq({
    kind: 'file',
    buffer: input.buffer,
    filename: input.filename,
    mimeType: input.mimeType,
  })
}
