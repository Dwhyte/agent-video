export type HandoffFields = {
  take_id: string | null
  reel_id: string | null
  reel_slug: string | null
  project_name: string | null
  filename: string | null
  media_type: string | null
  proxy_status: string | null
  deep_link: string | null
}

const FIELD_KEYS: Array<keyof HandoffFields> = [
  'take_id',
  'reel_id',
  'reel_slug',
  'project_name',
  'filename',
  'media_type',
  'proxy_status',
  'deep_link',
]

export function parseAgentvideoHandoff(pasted: string): HandoffFields | null {
  const match = /--- agentvideo-handoff v1 ---\s*([\s\S]*?)\s*--- end ---/.exec(pasted)

  if (!match?.[1]) {
    return null
  }

  const fields: HandoffFields = {
    take_id: null,
    reel_id: null,
    reel_slug: null,
    project_name: null,
    filename: null,
    media_type: null,
    proxy_status: null,
    deep_link: null,
  }

  for (const line of match[1].split(/\r\n|\r|\n/)) {
    const trimmed = line.trim()

    if (trimmed === '' || !trimmed.includes(':')) {
      continue
    }

    const splitAt = trimmed.indexOf(':')
    const key = trimmed.slice(0, splitAt).trim()
    const value = trimmed.slice(splitAt + 1).trim()

    if ((FIELD_KEYS as string[]).includes(key)) {
      fields[key as keyof HandoffFields] = value === '' ? null : value
    }
  }

  if (fields.take_id === null && fields.reel_id === null) {
    return null
  }

  return fields
}

export function buildAgentvideoHandoff(input: {
  takeId: string
  reelId: string
  reelSlug: string
  projectName: string
  filename: string
  mediaType: string
  proxyStatus: string
  deepLink: string
  userNote?: string | null
}): { text: string; deepLink: string; takeId: string; reelId: string } {
  const block = [
    '--- agentvideo-handoff v1 ---',
    `take_id: ${input.takeId}`,
    `reel_id: ${input.reelId}`,
    `reel_slug: ${input.reelSlug}`,
    `project_name: ${input.projectName}`,
    `filename: ${input.filename}`,
    `media_type: ${input.mediaType}`,
    `proxy_status: ${input.proxyStatus}`,
    `deep_link: ${input.deepLink}`,
    '--- end ---',
  ].join('\n')

  const sections = [block, '']
  const note = input.userNote?.trim() ?? ''

  if (note !== '') {
    sections.push(`User note: ${note}`, '')
  }

  return {
    text: sections.join('\n').trimEnd(),
    deepLink: input.deepLink,
    takeId: input.takeId,
    reelId: input.reelId,
  }
}
