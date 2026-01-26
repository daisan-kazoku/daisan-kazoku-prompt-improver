import fs from 'node:fs'
import path from 'node:path'

export type GedokunPost = {
  id: string
  nickname: string
  content: string
  createdAt: string
  authorId: string
  empathy: number
  yell: number
}

export function loadGedokunDummyPosts(limit: number = 10): GedokunPost[] {
  const csvPath = path.join(process.cwd(), 'document', 'eryJtWsOxMXRpCduy1EZ4.csv')
  const raw = fs.readFileSync(csvPath, 'utf8')
  const lines = raw.split(/\r?\n/).filter((line) => line.trim().length > 0)
  const dataLines = lines.slice(1, limit + 1)

  return dataLines
    .map((line) => parseCsvLine(line))
    .filter((row): row is GedokunPost => row !== null)
}

function parseCsvLine(line: string): GedokunPost | null {
  // 簡易CSVパーサ: このデータではカンマとダブルクオートの扱いだけを考慮すれば十分
  const fields: string[] = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    if (char === '"') {
      const next = line[i + 1]
      if (inQuotes && next === '"') {
        current += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (char === ',' && !inQuotes) {
      fields.push(current)
      current = ''
    } else {
      current += char
    }
  }
  fields.push(current)

  if (fields.length < 7) {
    return null
  }

  const [id, nickname, content, createdAt, authorId, empathy, yell] = fields

  return {
    id: stripQuotes(id),
    nickname: stripQuotes(nickname),
    content: stripQuotes(content),
    createdAt: stripQuotes(createdAt),
    authorId: stripQuotes(authorId),
    empathy: Number(stripQuotes(empathy) || 0),
    yell: Number(stripQuotes(yell) || 0),
  }
}

function stripQuotes(value: string): string {
  const trimmed = value.trim()
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed.slice(1, -1)
  }
  return trimmed
}

