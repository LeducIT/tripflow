/**
 * Development-only stand-in for the Supabase client.
 *
 * `pnpm dev:mock` aliases `src/supabase` to this file (see vite.config.ts). The alias only exists
 * for the dev server, so this module is never part of a production bundle. It makes no network
 * requests and only ever serves the invented data below.
 *
 * To try other states, set `localStorage['tripflow-mock-scenario']` to `empty`, `worst`, `error`
 * or `slow` in the browser console and reload. Edits last for the browser tab's session.
 */
if (!import.meta.env.DEV) {
  throw new Error('The mock Supabase client is only available on the development server.')
}

type Row = Record<string, any>
type Table = 'trips' | 'events' | 'default_events'
type Database = Record<Table, Row[]>
type Scenario = 'default' | 'empty' | 'worst' | 'error' | 'slow'

const DB_KEY = 'tripflow-mock-db'
const SESSION_KEY = 'tripflow-mock-session'
const SCENARIO_KEY = 'tripflow-mock-scenario'

const scenario = (localStorage.getItem(SCENARIO_KEY) || 'default') as Scenario
const latency = scenario === 'slow' ? 2500 : 80

const user = {
  id: 'mock-user',
  email: 'demo@example.com',
  user_metadata: { full_name: 'Demo Traveller' }
}

const at = (days: number, hours: number, minutes = 0) => {
  const date = new Date()
  date.setDate(date.getDate() + days)
  date.setHours(hours, minutes, 0, 0)
  return date.toISOString()
}

const trip = (id: string, title: string, end_date: string, end_event_name: string | null): Row => ({
  id,
  user_id: user.id,
  title,
  end_date,
  end_event_name,
  created_at: at(-30, 9)
})

const steps = (parent: Row, list: [string, number][]): Row[] =>
  list.map(([name, duration], index) => ({
    ...parent,
    id: `${Object.values(parent)[0]}-step-${index + 1}`,
    name,
    duration,
    order_index: index + 1,
    created_at: at(-30, 9),
    updated_at: at(-30, 9)
  }))

function seed(): Database {
  if (scenario === 'empty') return { trips: [], events: [], default_events: [] }

  if (scenario === 'worst') {
    const longTitle =
      'Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogoch walking holiday with everyone from the reading group'
    return {
      trips: [
        trip('trip-1', longTitle, at(3, 0, 5), 'Correspondance à Paris-Charles-de-Gaulle, terminal 2E, hall L'),
        trip('trip-2', 'Oz', at(9, 23, 59), null),
        ...Array.from({ length: 24 }, (_, i) => trip(`trip-${i + 3}`, `Commute ${i + 1}`, at(10 + i, 8), 'Train'))
      ],
      events: [
        ...steps({ trip_id: 'trip-1' }, [
          ['Pack', 5],
          ['Überprüfung der Reiseunterlagen und Krankenversicherungskarten für alle Mitreisenden', 1435],
          ['新幹線で空港へ移動する 🚄', 145],
          ['https://example.com/a-very-long-booking-reference-link-without-any-break-opportunity', 0],
          ['Security', 59]
        ])
      ],
      default_events: steps({ user_id: user.id }, [
        ['Überprüfung der Reiseunterlagen und Krankenversicherungskarten', 1435],
        ['A', 1]
      ])
    }
  }

  return {
    trips: [
      trip('trip-1', 'Long weekend in Lisbon', at(4, 10, 25), 'Flight departure'),
      trip('trip-2', 'Design conference in Berlin', at(18, 7, 40), 'Train departure'),
      trip('trip-3', 'Summer cabin by the lake', at(61, 14), 'Check-in opens'),
      trip('trip-4', 'Day trip to the coast', at(-12, 9, 15), 'Train departure'),
      trip('trip-5', 'Winter market visit', at(-80, 18, 30), null)
    ],
    events: [
      ...steps({ trip_id: 'trip-1' }, [
        ['Wake up and shower', 30],
        ['Breakfast', 25],
        ['Last bag check', 10],
        ['Drive to the airport', 50],
        ['Park and take the shuttle', 20],
        ['Bag drop and security', 75],
        ['Walk to the gate', 15]
      ]),
      ...steps({ trip_id: 'trip-2' }, [
        ['Get ready', 45],
        ['Tram to the station', 25],
        ['Coffee and platform', 15]
      ])
    ],
    default_events: steps({ user_id: user.id }, [
      ['Wake up and shower', 30],
      ['Breakfast', 25],
      ['Last bag check', 10],
      ['Travel to the airport', 50],
      ['Bag drop and security', 75]
    ])
  }
}

const stored = sessionStorage.getItem(`${DB_KEY}:${scenario}`)
const db: Database = stored ? JSON.parse(stored) : seed()
const persist = () => sessionStorage.setItem(`${DB_KEY}:${scenario}`, JSON.stringify(db))

/** The subset of the PostgREST query builder that the stores use. */
class Query implements PromiseLike<{ data: any; error: Error | null }> {
  private action: 'select' | 'insert' | 'update' | 'delete' = 'select'
  private payload: Row | Row[] = {}
  private filters: [string, unknown][] = []
  private sort: { column: string; ascending: boolean } | null = null
  private one = false

  constructor(private table: Table) {}

  select(_columns?: string) {
    return this
  }
  insert(payload: Row | Row[]) {
    this.action = 'insert'
    this.payload = payload
    return this
  }
  update(payload: Row) {
    this.action = 'update'
    this.payload = payload
    return this
  }
  delete() {
    this.action = 'delete'
    return this
  }
  eq(column: string, value: unknown) {
    this.filters.push([column, value])
    return this
  }
  order(column: string, { ascending = true } = {}) {
    this.sort = { column, ascending }
    return this
  }
  single() {
    this.one = true
    return this
  }

  private run() {
    if (scenario === 'error') throw new Error('Mock request failed')

    const matches = (row: Row) => this.filters.every(([column, value]) => row[column] === value)
    let rows: Row[]

    if (this.action === 'insert') {
      rows = [this.payload].flat().map((row) => ({
        id: crypto.randomUUID(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        ...row
      }))
      db[this.table].push(...rows)
    } else {
      rows = db[this.table].filter(matches)
      if (this.action === 'update') rows.forEach((row) => Object.assign(row, this.payload))
      if (this.action === 'delete') db[this.table] = db[this.table].filter((row) => !matches(row))
    }

    if (this.action !== 'select') persist()
    if (this.sort) {
      const { column, ascending } = this.sort
      rows = [...rows].sort((a, b) => (a[column] < b[column] ? -1 : 1) * (ascending ? 1 : -1))
    }
    if (this.one && rows.length !== 1) throw new Error('Mock row not found')
    return structuredClone(this.one ? rows[0] : rows)
  }

  then<A, B>(
    resolve?: ((value: { data: any; error: Error | null }) => A | PromiseLike<A>) | null,
    reject?: ((reason: unknown) => B | PromiseLike<B>) | null
  ): Promise<A | B> {
    return new Promise<{ data: any; error: Error | null }>((done) => {
      setTimeout(() => {
        try {
          done({ data: this.run(), error: null })
        } catch (error) {
          done({ data: null, error: error as Error })
        }
      }, latency)
    }).then(resolve, reject)
  }
}

type AuthListener = (event: string, session: { user: typeof user } | null) => void
const listeners: AuthListener[] = []
const session = () => (sessionStorage.getItem(SESSION_KEY) ? { user } : null)

const mockSupabase = {
  from: (table: Table) => new Query(table),
  auth: {
    initialize: async () => ({ error: null }),
    getSession: async () => ({ data: { session: session() }, error: null }),
    onAuthStateChange: (listener: AuthListener) => {
      listeners.push(listener)
    },
    signInWithOAuth: async ({ options }: { options: { redirectTo: string } }) => {
      sessionStorage.setItem(SESSION_KEY, '1')
      window.location.assign(options.redirectTo)
      return { error: null }
    },
    signOut: async () => {
      sessionStorage.removeItem(SESSION_KEY)
      listeners.forEach((listener) => listener('SIGNED_OUT', null))
      return { error: null }
    }
  }
}

export default mockSupabase
