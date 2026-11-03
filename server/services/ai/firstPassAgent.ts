import type { LegacyReel as Reel } from '@prisma/client'

const STUB_HEADLINE = 'Applying signature…'

function readEnv(name: string): string {
  return process.env[name]?.trim() ?? ''
}

function isLlmConfigured(): boolean {
  return Boolean(readEnv('OPENAI_API_KEY') || readEnv('ANTHROPIC_API_KEY'))
}

export async function runFirstPassAgentHeadline(
  reel: Reel,
  instructions: string,
): Promise<string | null> {
  if (!isLlmConfigured()) {
    return STUB_HEADLINE
  }

  const prompt = reel.prompt?.trim()
    ? `Special direction for this video only:\n${reel.prompt}\n\nReply in one short sentence describing what you are doing right now.`
    : 'Run signature on this footage. Reply in one short sentence describing what you are doing right now.'

  try {
    // Placeholder until an LLM provider is wired — keep orchestration stable.
    void instructions
    void prompt
    return STUB_HEADLINE
  } catch {
    return 'Running signature…'
  }
}
