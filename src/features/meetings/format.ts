export type AnswerStyle = 'spoken' | 'code' | 'table' | 'bullets' | 'steps'

export function answerStyle(question: string): AnswerStyle {
  const q = question.toLowerCase().replace(/\s+/g, ' ')
  if (/\b(?:in one (?:sentence|paragraph)|plain text only|no formatting)\b/.test(q)) return 'spoken'
  const noCode = /\b(?:without (?:writing )?(?:any )?code|no code|don't write code)\b/.test(q)
  // A question about the candidate's past work asks for experience, even when
  // it mentions writing code; it only wants a snippet when it asks for one.
  const personal = /^(?:please |can you |could you )?(?:how (?:did|have) you|tell me about|describe how you|walk me through|what did you|why did you)\b/.test(q)
  const wantsCode = /^(?:please |can you |could you |would you )?(?:write|show|give|provide|create|build|generate|fix|complete|solve|implement)\b/.test(q) ||
    /\b(?:in|using) (?:python|java|javascript|typescript|rust|go|sql|c#|c\+\+)[, ]+(?:write|find|solve|reverse|sort|return|create)\b/.test(q) ||
    /`/.test(question)
  if (!noCode && !(personal && !wantsCode) && (
    /\b(?:write|show|give|provide|create|build|generate|fix|complete|solve)\b.*\b(?:code|program|function|method|algorithm|query|script|snippet|class|regex|pseudocode)\b/.test(q) ||
    /\b(?:write|solve|print|reverse|sort|find|return)\b.*\b(?:python|javascript|typescript|java|rust|golang|array|string|linked list|in sql)\b/.test(q) ||
    /\b(?:implement|code up|write a solution|code example|coding solution|sql query for|write a loop)\b/.test(q) ||
    /\b(?:in|using) (?:python|java|javascript|typescript|rust|go|sql|c#|c\+\+)[, ]+(?:write|find|solve|reverse|sort|return|create)\b/.test(q)
  )) return 'code'
  if (/\b(?:bullet points?|bulleted|list out)\b|^(?:please |can you |could you )?(?:list|name|enumerate)\s/.test(q)) return 'bullets'
  if (/\b(?:compare|contrast|versus|vs|differences? between|differ from|side.by.side|comparison|in a table|tabular|pros and cons)\b/.test(q)) return 'table'
  if (/\b(?:step.by.step|steps (?:to|for|would|do|are)|ordered list|numbered steps)\b/.test(q)) return 'steps'
  return 'spoken'
}

export function language(question: string) {
  return question.match(/(?:^|[\s(])(c\+\+|c#|python|javascript|typescript|java|kotlin|swift|rust|sql|bash|ruby|php|golang|go|scala|html|css|c)(?=$|[\s),.?!])/i)?.[1].toLowerCase() ?? 'code'
}

export function formatted(text: string, style: AnswerStyle) {
  const clean = text.replace(/\r\n?/g, '\n').trim().slice(0, 8000)
  if (!clean || clean.includes('\x60\x60\x60')) return clean
  // Small local models sometimes omit the fences around an otherwise valid snippet.
  const start = clean.search(/^(?:def |func |function |class |import |from \w+ import |#include|public |const |let |fn |SELECT |WITH |package |using |print\(|int main)/m)
  if (style === 'code' && start !== -1) {
    return clean.slice(0, start) + '\x60\x60\x60\n' + clean.slice(start) + '\n\x60\x60\x60'
  }
  return clean
}
