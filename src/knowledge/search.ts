export type KbEntry = { question: string; answer: string; tags: string[] }

type Rule = [RegExp, string]

const singularRules: Rule[] = [
  [/(.{3}[ae])mos$/, '$1'],
  [/(.{2})[ao]es$/, '$1ao'],
  [/(.{2}[aeou])is$/, '$1l'],
  [/(.{3}e)s(?:as?|es)$/, '$1'],
  [/([^w][aeo]r)es$/, '$1'],
  [/([aeiou]z)es$/, '$1'],
  [/(.{2}[^s])s$/, '$1'],
]

const adverbAndEnglishRules: Rule[] = [
  [/(.{4})mente$/, '$1'],
  [/(.{3}[^i])(?:ship|ing|ly|ed)$/, '$1'],
]

const formRules: Rule[] = [
  [/(.{3}[ai])mento$/, '$1'],
  [/(.{3}[aei])(?:ndo|r)$/, '$1'],
  [/(.{3}i)(?:d[ao]|cao)$/, '$1'],
  [/(.{4}[aei])(?:dora?|rao|ram)$/, '$1'],
  [/(.{4}a)(?:d[ao]|cao|nte|ra|vam?)$/, '$1'],
  [/(.{3})ou$/, '$1a'],
  [/(.{2})guei$/, '$1ga'],
  [/(.{2})quei$/, '$1ca'],
  [/(.{3})ei$/, '$1a'],
  [/(.{3}[ei])u$/, '$1'],
  [/(.{3}[aeiou])[mn]$/, '$1'],
  [/(.{5}a)l$/, '$1'],
  [/(.{3})il$/, '$1el'],
]

const finalVowelRules: Rule[] = [[/(.{3}[^a])[aeio]$/, '$1']]

const exceptions = new Map<string, string>([
  ['horario', 'hora'], ['meses', 'mes'], ['pais', 'pais'], ['paises', 'pais'],
  ['gratis', 'gratuit'], ['admin', 'administr'], ['info', 'inform'], ['promo', 'promocao'],
  ['insta', 'instagr'], ['whats', 'whatsapp'],
  ['parou', 'parar'], ['parei', 'parar'], ['casei', 'casar'], ['assinatura', 'assin'], ['candidatura', 'candidat'],
  ...['banca', 'barro', 'casamento', 'casar', 'comprimento', 'contem', 'conto', 'feriado', 'livre', 'marco', 'media',
    'parar', 'partir', 'ponta', 'ponte', 'porto', 'prato']
    .map((word): [string, string] => [word, word]),
])

const commonWords = new Set([
  'uma', 'umas', 'uns', 'das', 'dos', 'nas', 'nos', 'aos', 'com', 'sem', 'por', 'para', 'pra', 'pro', 'pelo',
  'pela', 'pelos', 'pelas', 'sobre', 'desde', 'ate', 'ele', 'ela', 'eles', 'elas', 'voce', 'voces', 'meu',
  'minha', 'meus', 'minhas', 'seu', 'sua', 'seus', 'suas', 'nosso', 'nossa', 'nossos', 'nossas', 'isso',
  'isto', 'este', 'esta', 'estes', 'estas', 'esse', 'essa', 'esses', 'essas', 'aquele', 'aquela', 'aqueles',
  'aquelas', 'que', 'qual', 'quais', 'quem', 'como', 'sao', 'era', 'foi', 'ser', 'estao', 'estou', 'estar',
  'tem', 'ter', 'tenho', 'temos', 'vai', 'vou', 'pode', 'podem', 'posso', 'nao',
  'the', 'and', 'for', 'from', 'with', 'into', 'about', 'you', 'your', 'our', 'they', 'their', 'them', 'this',
  'that', 'these', 'those', 'what', 'which', 'who', 'how', 'are', 'was', 'were', 'been', 'does', 'did', 'has',
  'have', 'had', 'can', 'could', 'will', 'would', 'should', 'not',
])

function applyFirst(word: string, rules: Rule[]): string {
  const rule = rules.find(([ending]) => ending.test(word))
  return rule ? word.replace(rule[0], rule[1]) : word
}

function wordRoot(word: string): string {
  if (/^inscr(?:ev|i[ct])/.test(word)) return 'inscri'
  const singular = applyFirst(word, singularRules)
  const exception = exceptions.get(word) ?? exceptions.get(singular)
  if (exception) return exception
  return applyFirst(applyFirst(applyFirst(singular, adverbAndEnglishRules), formRules), finalVowelRules)
}

export function keywords(text: string, keepCommonWords = false): string[] {
  const norm = text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  const words = norm.match(/[a-z0-9]+/g) ?? []
  const filtered = words.filter((w) => w.length >= 3 && (keepCommonWords || !commonWords.has(w)))

  const kws = new Set<string>()
  for (const w of filtered) {
    if (w.length > 4) kws.add(w)
    kws.add(`${wordRoot(w)}*`)
  }
  return Array.from(kws)
}

export function searchKnowledge(entries: KbEntry[], query: string, max: number): KbEntry[] {
  const qk = keywords(query)
  const commonKeys = keywords(query, true).filter((k) => !qk.includes(k))
  const scored = entries.map((e) => {
    const tagKeys = keywords(e.tags.join(' '), true)
    const hay = new Set([...keywords(`${e.question} ${e.answer}`), ...tagKeys])
    const score = qk.filter((k) => hay.has(k)).length + commonKeys.filter((k) => tagKeys.includes(k)).length
    return { e, score }
  }).filter((x) => x.score > 0)
  scored.sort((a, b) => b.score - a.score)
  return scored.slice(0, max).map((x) => x.e)
}

export function parseKnowledgeMarkdown(md: string): KbEntry[] {
  const blocks = md.split(/^##\s+/m).map((b) => b.trim()).filter(Boolean)
  return blocks.map((block) => {
    const lines = block.split('\n')
    const question = lines[0].trim()
    const rest = lines.slice(1)
    let tags: string[] = []
    const bodyLines: string[] = []
    for (const line of rest) {
      const m = line.match(/^tags:\s*(.+)$/i)
      if (m) tags = m[1].split(',').map((t) => t.trim()).filter(Boolean)
      else bodyLines.push(line)
    }
    return { question, answer: bodyLines.join('\n').trim(), tags }
  })
}
