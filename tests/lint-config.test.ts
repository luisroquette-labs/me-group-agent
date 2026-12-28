import { fileURLToPath } from 'node:url'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

const explicitAny = '@typescript-eslint/no-explicit-any'

async function reportedRules(filePath: string): Promise<(string | null)[]> {
  const eslint = new ESLint({ cwd: fileURLToPath(new URL('..', import.meta.url)) })
  const [result] = await eslint.lintText('export const value: any = 1\n', { filePath })
  return result.messages.map((message) => message.ruleId)
}

describe('explicit any lint', () => {
  it('rejects explicit any in runtime code', async () => {
    expect(await reportedRules('src/index.ts')).toEqual([explicitAny])
  }, 30_000)

  it('allows explicit any in tests', async () => {
    expect(await reportedRules('tests/smoke.test.ts')).toEqual([])
  }, 30_000)
})
