function escapeHtml(source: string): string {
  return source
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function renderInline(source: string): string {
  return source.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
}

function headingLevel(marker: string): 1 | 2 | 3 {
  if (marker.length >= 3) {
    return 3
  }

  if (marker.length === 2) {
    return 2
  }

  return 1
}

export function renderChatMarkdown(source: string): string {
  const lines = escapeHtml(source.replaceAll('\r\n', '\n')).split('\n')
  const html: string[] = []
  let paragraphLines: string[] = []
  let listItems: string[] = []

  function flushParagraph(): void {
    if (paragraphLines.length === 0) {
      return
    }

    html.push(`<p>${renderInline(paragraphLines.join('<br>'))}</p>`)
    paragraphLines = []
  }

  function flushList(): void {
    if (listItems.length === 0) {
      return
    }

    html.push(`<ul>${listItems.join('')}</ul>`)
    listItems = []
  }

  for (const line of lines) {
    const heading = /^(#{1,3})\s+(.+)$/.exec(line)
    const bullet = /^[-*]\s+(.+)$/.exec(line)

    if (heading) {
      flushParagraph()
      flushList()
      const level = headingLevel(heading[1] ?? '#')
      html.push(`<h${level}>${renderInline(heading[2] ?? '')}</h${level}>`)
      continue
    }

    if (bullet) {
      flushParagraph()
      listItems.push(`<li>${renderInline(bullet[1] ?? '')}</li>`)
      continue
    }

    if (line.trim() === '') {
      flushParagraph()
      flushList()
      continue
    }

    flushList()
    paragraphLines.push(line)
  }

  flushParagraph()
  flushList()

  return html.join('')
}
