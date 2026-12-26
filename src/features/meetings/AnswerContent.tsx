import { memo, type ReactNode } from 'react'
import { language } from './format'

function inline(text: string) {
  return text.split(/(\x60[^\x60\n]+\x60|\*\*[^*\n]+\*\*)/g).map((part, i) => {
    if (i % 2 === 0) return part
    return part.startsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : <code key={i}>{part.slice(1, -1)}</code>
  })
}

function cells(line: string) {
  return line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(cell => cell.trim().replace(/\\\|/g, '|'))
}

const bullet = /^\s*[-*•]\s+/
const number = /^\s*\d+[.)]\s+/
const fence = /^\s*\x60{3}([\w+#.-]*)\s*$/

// Render a limited set of text formats. Model content never becomes HTML or a URL.
export const AnswerContent = memo(function AnswerContent({ text, question, writing }: {
  text: string; question: string; writing: boolean
}) {
  const lines = text.split('\n')
  const blocks: ReactNode[] = []
  let i = 0
  function tableAt(index: number) {
    if (!lines[index]?.includes('|') || !lines[index + 1]?.includes('|')) return false
    const row = cells(lines[index + 1])
    return row.length >= 2 && row.every(s => /^:?-{2,}:?$/.test(s)) && row.length === cells(lines[index]).length
  }
  while (i < lines.length) {
    const index = i
    const line = lines[i]
    if (!line.trim()) { i++; continue }
    const match = line.match(fence)
    if (match) {
      const label = match[1] || language(question)
      const begin = ++i
      while (i < lines.length && !/^\s*\x60{3}\s*$/.test(lines[i])) i++
      const code = lines.slice(begin, i).join('\n')
      const closed = i < lines.length
      if (closed) i++
      blocks.push(<div className="snippet" key={index}>
        <div className="snippet-bar"><span>{label}</span>
          <span>{writing ? 'Writing…' : closed ? 'Not run' : 'Incomplete snippet'}</span>
        </div>
        <pre tabIndex={0} aria-label={label + ' code'}><code>{code}</code></pre>
      </div>)
      continue
    }
    if (tableAt(i)) {
      const headings = cells(line)
      i += 2
      const rows: string[][] = []
      while (i < lines.length && lines[i].includes('|') && !fence.test(lines[i])) {
        const row = cells(lines[i])
        if (row.length !== headings.length) break
        if (row.some(Boolean)) rows.push(row)
        i++
      }
      blocks.push(<div className="comparison" key={index} tabIndex={0} role="region" aria-label="Comparison">
        <table><thead><tr>{headings.map((h, col) => <th key={col} scope="col">{inline(h)}</th>)}</tr></thead>
          <tbody>{rows.map((row, r) => <tr key={r}>{row.map((cell, c) => <td key={c}>{inline(cell)}</td>)}</tr>)}</tbody>
        </table>
      </div>)
      continue
    }
    if (bullet.test(line) || number.test(line)) {
      const ordered = number.test(line)
      const marker = ordered ? number : bullet
      const List = ordered ? 'ol' : 'ul'
      const items: ReactNode[] = []
      while (i < lines.length && marker.test(lines[i])) {
        items.push(<li key={i}>{inline(lines[i].replace(marker, ''))}</li>)
        i++
      }
      blocks.push(<List key={index}>{items}</List>)
      continue
    }
    i++
    while (i < lines.length && lines[i].trim() && !fence.test(lines[i]) &&
      !bullet.test(lines[i]) && !number.test(lines[i]) && !tableAt(i)) i++
    blocks.push(<p key={index}>{inline(lines.slice(index, i).join(' '))}</p>)
  }
  return <>{blocks}</>
})
