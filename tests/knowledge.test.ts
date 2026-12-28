import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { keywords, searchKnowledge, parseKnowledgeMarkdown } from '../src/knowledge/search.js'

const kb = [
  { question: 'Qual o horário do grupo?', answer: 'A partir das 19h.', tags: ['horario'] },
  { question: 'Como entro na comunidade?', answer: 'Pelo link fixado.', tags: ['acesso'] },
]

describe('keywords', () => {
  it('lowercases, deaccents and drops short words', () => {
    expect(keywords('Qual o HORÁRIO do grupo?')).toContain('horario')
    expect(keywords('Qual o HORÁRIO do grupo?')).not.toContain('o')
  })
})

describe('searchKnowledge', () => {
  it('REGRESSÃO: matches by keyword, not the whole phrase', () => {
    const hits = searchKnowledge(kb, 'me diz por favor que horas começa hoje', 3)
    expect(hits[0].answer).toBe('A partir das 19h.')
  })
  it('returns [] when nothing overlaps', () => {
    expect(searchKnowledge(kb, 'preço do bitcoin', 3)).toEqual([])
  })
  it('caps results at max', () => {
    expect(searchKnowledge(kb, 'horário comunidade grupo link', 1)).toHaveLength(1)
  })
})

describe('searchKnowledge word matching', () => {
  const entry = (question: string) => ({ question, answer: '', tags: [] })
  const finds = (question: string, query: string) => searchKnowledge([entry(question)], query, 1).length === 1

  it.each([
    ['casa', 'casas'], ['casaco', 'casacos'], ['opção', 'opções'], ['canal', 'canais'], ['fácil', 'fáceis'],
    ['mensagem', 'mensagens'], ['valor', 'valores'], ['mês', 'meses'], ['dia', 'dias'], ['aluno', 'alunas'],
    ['professor', 'professora'], ['primeiro', 'primeira'], ['HORÁRIO', 'horas'], ['entrar', 'entrada'],
    ['entrar', 'entrou'], ['começa', 'começará'], ['vender', 'vendedor'], ['pagar', 'pagamento'],
    ['pagar', 'pagou'], ['pedir', 'pedidos'], ['participar', 'participação'], ['participante', 'participo'],
    ['inscrição', 'inscrever'], ['inscritos', 'inscrevo'], ['moderador', 'moderação'], ['semana', 'semanal'],
    ['rápido', 'rapidamente'], ['informações', 'info'], ['gratuito', 'grátis'], ['administrador', 'admin'],
    ['comprar', 'comprei'], ['enviar', 'enviei'], ['pagar', 'paguei'], ['ficar', 'fiquei'], ['começar', 'comecei'],
    ['vender', 'vendi'], ['receber', 'recebi'], ['assinar', 'assinei'], ['assinar', 'assinatura'],
    ['assinante', 'assinaturas'], ['candidato', 'candidatura'],
    ['member', 'membership'], ['approve', 'approval'], ['price', 'pricing'], ['fee', 'fees'],
  ])('matches %s and %s in both directions', (a, b) => {
    expect(finds(a, b)).toBe(true)
    expect(finds(b, a)).toBe(true)
  })

  it.each([
    ['casa', 'casaco'], ['casa', 'casamento'], ['casa', 'caso'], ['porta', 'porto'], ['porta', 'português'],
    ['conta', 'contato'], ['conta', 'contrato'], ['carta', 'cartão'], ['sala', 'salário'], ['mesa', 'mês'],
    ['para', 'parabéns'], ['como', 'comunidade'], ['curso', 'cursor'], ['quanto', 'quando'],
    ['preço', 'precisa'], ['feriado', 'férias'], ['livro', 'livre'], ['marca', 'março'],
    ['casa', 'casei'], ['para', 'parei'], ['passei', 'passeio'], ['rei', 'real'], ['lei', 'leitura'],
    ['temperatura', 'tempero'], ['literatura', 'literal'], ['formatura', 'forma'], ['candidatura', 'cândida'],
    ['criatura', 'criar'],
  ])('does not match %s and %s in either direction', (a, b) => {
    expect(finds(a, b)).toBe(false)
    expect(finds(b, a)).toBe(false)
  })

  it('returns only the entry about the coat', () => {
    const entries = [entry('Onde fica a casa?'), entry('Quanto custa o casaco?')]
    expect(searchKnowledge(entries, 'vocês vendem casacos?', 3)).toEqual([entries[1]])
  })

  it('ranks an exact word above an inflection', () => {
    const entries = [entry('Pagar'), entry('Pagamento')]
    expect(searchKnowledge(entries, 'pagamento', 2)).toEqual([entries[1], entries[0]])
  })

  it('ignores common words shared with unrelated entries', () => {
    const entries = [
      { question: 'Qual o horário das aulas?', answer: 'Toda terça, para todos.', tags: [] },
      { question: 'Como faço a inscrição?', answer: 'Preencha o formulário que está fixado.', tags: [] },
    ]
    expect(searchKnowledge(entries, 'Qual a senha do wifi?', 3)).toEqual([])
    expect(searchKnowledge(entries, 'Tem estacionamento para carro?', 3)).toEqual([])
    expect(searchKnowledge(entries, 'que horas é a aula?', 3)).toEqual([entries[0]])
  })

  it.each(['para que?', 'qual é?', 'o que é isso?', 'who are you?', '?'])('returns nothing for %s', (query) => {
    expect(searchKnowledge([entry('Para que serve isso? Qual é o uso? Who are you?')], query, 3)).toEqual([])
  })

  it('keeps common words written in tags', () => {
    const entries = [{ question: 'Sobre a equipe', answer: 'Somos voluntários.', tags: ['quem'] }]
    expect(searchKnowledge(entries, 'quem são vocês?', 3)).toEqual(entries)
  })

  it.each([
    ['Onde fica a sede?', 'onde é?'], ['Quando começa a turma?', 'quando é?'], ['Quanto custa o curso?', 'quanto é?'],
  ])('still finds %s with the short question %s', (question, query) => {
    expect(finds(question, query)).toBe(true)
  })

  it('keeps finding the fictional example entries by inflected words', () => {
    const entries = parseKnowledgeMarkdown(readFileSync(new URL('../knowledge/exemplo.md', import.meta.url), 'utf8'))
    expect(searchKnowledge(entries, 'meetups', 3)).toEqual([entries[0]])
    expect(searchKnowledge(entries, 'approve requests', 3)).toEqual([entries[1]])
    expect(searchKnowledge(entries, 'commute', 3)).toEqual([])
    expect(searchKnowledge(entries, 'What is the price?', 3)).toEqual([entries[2]])
    expect(searchKnowledge(entries, 'What is the wifi password?', 3)).toEqual([])
  })
})

describe('parseKnowledgeMarkdown', () => {
  it('parses ## heading + body + tags line', () => {
    const md = `## Qual o horário?\nA partir das 19h.\ntags: horario, agenda\n\n## Outra\nResposta.`
    const parsed = parseKnowledgeMarkdown(md)
    expect(parsed).toHaveLength(2)
    expect(parsed[0]).toEqual({ question: 'Qual o horário?', answer: 'A partir das 19h.', tags: ['horario', 'agenda'] })
    expect(parsed[1].tags).toEqual([])
  })
})
