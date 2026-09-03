import { describe, expect, it } from 'vitest'

import { renderChatMarkdown } from '../../../app/lib/chat/renderMarkdown'

describe('renderChatMarkdown', () => {
  it('escapes HTML and renders bold', () => {
    const html = renderChatMarkdown('Use **trim** on <script>')

    expect(html).toContain('&lt;script&gt;')
    expect(html).toContain('<strong>trim</strong>')
  })

  it('renders headings and bullet lists', () => {
    const html = renderChatMarkdown('## Tips\n\n- First\n- Second')

    expect(html).toContain('<h2>Tips</h2>')
    expect(html).toContain('<ul>')
    expect(html).toContain('<li>First</li>')
    expect(html).toContain('<li>Second</li>')
  })

  it('wraps plain lines in paragraphs', () => {
    const html = renderChatMarkdown('Hello there.')

    expect(html).toBe('<p>Hello there.</p>')
  })
})
