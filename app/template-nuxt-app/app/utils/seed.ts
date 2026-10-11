import type { Project, Task } from '~/types/domain'

const PEOPLE = [
  { name: 'Ada', team: 'platform' }, { name: 'Grace', team: 'platform' }, { name: 'Linus', team: 'infra' },
  { name: 'Margaret', team: 'design' }, { name: 'Dennis', team: 'infra' }, { name: 'Barbara', team: 'design' },
]
const COLORS = ['orange', 'sky', 'emerald', 'violet', 'rose', 'amber']
const NOUNS = ['sign-in flow', 'billing page', 'search index', 'onboarding', 'audit log', 'import tool', 'dark mode', 'report export', 'webhooks', 'rate limits']
const VERBS = ['Design', 'Implement', 'Review', 'Test', 'Document', 'Fix', 'Refactor', 'Ship']

const day = (offset: number) => new Date(Date.UTC(2026, 9, 11) + offset * 86_400_000).toISOString().slice(0, 10)

/** Deterministic demo data: 6 projects, 10 tasks each. Dates are relative to 2026-10-11 so some are overdue. */
export function demoData(): { projects: Project[], tasks: Task[] } {
  const names = ['Atlas', 'Beacon', 'Compass', 'Delta', 'Ember', 'Fjord']
  const statuses: Project['status'][] = ['active', 'active', 'planned', 'paused', 'active', 'done']
  const projects: Project[] = names.map((name, i) => ({
    id: `p${i + 1}`, name, status: statuses[i]!, owner: PEOPLE[i % PEOPLE.length]!.name,
    due: day(-10 + i * 14), color: COLORS[i]!, createdAt: day(-60 + i),
  }))
  const tasks: Task[] = projects.flatMap((p, pi) => Array.from({ length: 10 }, (_, ti) => {
    const n = pi * 10 + ti
    const person = PEOPLE[(n * 5 + 1) % PEOPLE.length]!
    return {
      id: `t${n + 1}`, projectId: p.id,
      title: `${VERBS[n % VERBS.length]} ${NOUNS[(n * 3) % NOUNS.length]}`,
      status: (['todo', 'doing', 'review', 'done'] as const)[(n * 7) % 4]!,
      priority: ((n * 13 + Math.floor(n / 4)) % 4) + 1,
      assignee: n % 7 === 0 ? null : person,
      due: n % 5 === 0 ? null : day(-12 + ((n * 11) % 40)),
      notes: n % 3 === 0 ? 'Needs a decision before work starts.' : '',
      createdAt: day(-30 + (n % 20)),
    }
  }))
  return { projects, tasks }
}
