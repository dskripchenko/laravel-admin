import { emitAdminEvent } from '../../plugins/events'

/**
 * Asks the server for a file and saves it through an `<a download>`, and tells
 * frontend plugins when it starts and ends (`download:start`, `download:end`).
 *
 * The end is reported whether the file arrived or not, and a failure is
 * rethrown for the caller to show. The event carries no file name, no URL and
 * no size: a plugin learns that a file is on its way, not which one.
 */
export async function saveFetchedFile(fetchBlob: () => Promise<Blob>, filename: string): Promise<void> {
  emitAdminEvent('download:start')
  let ok = false
  try {
    const blob = await fetchBlob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    ok = true
  } finally {
    emitAdminEvent('download:end', { ok })
  }
}
