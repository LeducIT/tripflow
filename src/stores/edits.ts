import { computed, ref, shallowReactive } from 'vue'
import supabase from '../supabase'

/*
 * Every edit the server has not confirmed yet, one entry per record. An edit leaves this list only
 * once it is saved or dropped, so the list also says whether it is safe to reload the page.
 */
interface Edit {
  table: 'trips' | 'events' | 'default_events'
  id: string
  tripId?: string // For events: the trip they belong to
  changes: Record<string, unknown> // Database columns
  queued: boolean // Waiting to be sent, or being sent
  failed: boolean // The last attempt failed. Stays set during a retry.
}

const SAVE_DELAY = 1000

// State
const edits = shallowReactive(new Map<string, Edit>())
const showSaved = ref(false)

// Other writes that are still running, such as adding or deleting an event
const writes = new Set<Promise<unknown>>()

let saveTimer: ReturnType<typeof setTimeout> | undefined
let savedTimer: ReturnType<typeof setTimeout> | undefined
let currentSave: Promise<void> | null = null

export const hasFailedEdits = computed(() => [...edits.values()].some(({ failed }) => failed))
export const isSavingEdits = computed(() => [...edits.values()].some(({ queued }) => queued))
export const saveStatus = computed(() => {
  if (isSavingEdits.value) return 'saving'
  if (hasFailedEdits.value) return 'error'
  return showSaved.value ? 'saved' : null
})

/** Saves shortly, together with any other changes to the same record that are not saved yet */
export function queueEdit({ table, id, tripId, changes }: Pick<Edit, 'table' | 'id' | 'tripId' | 'changes'>) {
  const previous = edits.get(id)
  edits.set(id, {
    table,
    id,
    tripId,
    changes: { ...previous?.changes, ...changes },
    queued: true,
    failed: previous?.failed ?? false
  })
  clearTimeout(saveTimer)
  saveTimer = setTimeout(saveQueued, SAVE_DELAY)
}

const nextQueued = () => [...edits.values()].find(({ queued }) => queued)

async function save(edit: Edit) {
  let error: unknown
  try {
    // `single` reports an error if no record was updated
    const { table, id, changes } = edit
    const result = await supabase.from(table).update(changes as never).eq('id', id).select('id').single()
    error = result.error
  } catch (err) {
    error = err
  }

  // Changed again meanwhile, so it is still queued with the newer values, or dropped
  if (edits.get(edit.id) !== edit) return

  if (error) {
    console.error('Error saving changes:', error)
    edits.set(edit.id, { ...edit, queued: false, failed: true })
    return
  }

  edits.delete(edit.id)
  showSaved.value = true
  clearTimeout(savedTimer)
  savedTimer = setTimeout(() => (showSaved.value = false), 2000)
}

/** Sends the queued edits now, one at a time */
export async function saveQueued() {
  clearTimeout(saveTimer)
  for (let edit = nextQueued(); edit; edit = nextQueued()) {
    currentSave ??= save(edit).finally(() => (currentSave = null))
    await currentSave
  }
}

/** Finishes every save, trying failed ones again. Resolves to false if an edit is still not saved. */
export async function saveEdits() {
  for (const edit of edits.values()) {
    if (!edit.queued) edits.set(edit.id, { ...edit, queued: true })
  }
  do {
    await Promise.allSettled(writes)
    await saveQueued()
  } while (writes.size || nextQueued())
  return edits.size === 0
}

/** Makes `saveEdits` wait for this write as well. The write itself must not call `saveEdits`. */
export function trackWrite<Args extends unknown[], Result>(write: (...args: Args) => Promise<Result>) {
  return async (...args: Args) => {
    const running = write(...args)
    writes.add(running)
    try {
      return await running
    } finally {
      writes.delete(running)
    }
  }
}

/** Puts unsaved edits back on top of a record that was just loaded */
export function withEdits<T extends { id: string }>(record: T): T {
  return { ...record, ...edits.get(record.id)?.changes }
}

/** For a deleted record. Deleting a trip deletes its events too. */
export function dropEditsOf(recordId: string) {
  for (const { id, tripId } of edits.values()) {
    if (id === recordId || tripId === recordId) edits.delete(id)
  }
}

export function dropFailedEdits() {
  for (const { id, failed } of edits.values()) {
    if (failed) edits.delete(id)
  }
}

export function dropAllEdits() {
  edits.clear()
}
