// mock-d1.ts — thin scripted D1Database mock for vitest handler tests.
// Usage:
//   const { db, calls } = createMockD1([
//     { sql: 'FROM dogs WHERE', first: { id: 'dog-1' } },
//     { sql: 'FROM reports WHERE park_id', first: null },
//     ...
//   ])
//
// Each spec is checked in order: first matching spec's .first / .all value is returned.
// Specs are NOT consumed (can match multiple times); the FIRST matching entry wins each call.
// Use distinct SQL substrings to distinguish queries.

type Row = Record<string, unknown>

interface QuerySpec {
  /** Substring or RegExp to match against the full SQL */
  sql: string | RegExp
  /** Value for .first() — null means "not found". Defaults to null. */
  first?: Row | null
  /** Array for .all().results. Defaults to []. */
  all?: Row[]
  /** meta.changes returned by .run(). Defaults to 0 (ignored / no-op INSERT OR IGNORE). Set to 1 to simulate a successful insert. */
  changes?: number
  /** If true, this spec is consumed (removed) after its first match. Useful when the same SQL fires twice with different expected results. */
  once?: boolean
}

export interface MockDb {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  db: any // D1Database at runtime
  calls: Array<{ sql: string; args: unknown[] }>
}

function matchSpec(specs: QuerySpec[], sql: string): QuerySpec | undefined {
  for (let i = 0; i < specs.length; i++) {
    const spec = specs[i]
    if (typeof spec.sql === 'string' ? sql.includes(spec.sql) : spec.sql.test(sql)) {
      if (spec.once) specs.splice(i, 1)  // consume on first match
      return spec
    }
  }
  return undefined
}

export function createMockD1(specs: QuerySpec[]): MockDb {
  const calls: Array<{ sql: string; args: unknown[] }> = []

  const db = {
    prepare(sql: string) {
      const boundArgs: unknown[] = []
      const stmt = {
        bind(...args: unknown[]) {
          boundArgs.push(...args)
          return this
        },
        async first<T>(): Promise<T | null> {
          calls.push({ sql, args: [...boundArgs] })
          const spec = matchSpec(specs, sql)
          return (spec?.first as T) ?? null
        },
        async all<T>() {
          calls.push({ sql, args: [...boundArgs] })
          const spec = matchSpec(specs, sql)
          return {
            results: (spec?.all ?? []) as T[],
            success: true as const,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            meta: {} as any,
          }
        },
        async run() {
          calls.push({ sql, args: [...boundArgs] })
          const spec = matchSpec(specs, sql)
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          return { success: true as const, meta: { changes: spec?.changes ?? 0 } as any }
        },
      }
      return stmt
    },
    batch: async () => [],
    exec: async () => ({ count: 0, duration: 0 }),
    dump: async () => new ArrayBuffer(0),
  }

  return { db, calls }
}

/** Mock auth that returns a user session for userId, or null if userId is null. */
export function createMockAuth(userId: string | null = 'user-1') {
  return {
    api: {
      getSession: async (_opts: unknown) =>
        userId
          ? { user: { id: userId, email: 'test@example.com', name: 'Test' } }
          : null,
    },
  }
}

/** Build a Request for handler testing. */
export function makeRequest(
  method: string,
  path: string,
  body?: unknown,
  extraHeaders?: Record<string, string>,
): Request {
  return new Request(`http://localhost${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...extraHeaders },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
}
