/**
 * Requests that a frontend plugin sends to the shell of the panel.
 *
 * The events of `events.ts` go one way, from the panel to the plugin. A
 * request goes the other way and carries nothing: what to do is the shell's
 * business, and a plugin cannot hand it text. A request made while no shell
 * is mounted (the login page, for one) is dropped.
 */
type Listener = () => void

const searchListeners = new Set<Listener>()

/** The shell listens here and opens the ⌘K palette. Returns the function that stops listening. */
export function onSearchRequest(listener: Listener): () => void {
  searchListeners.add(listener)
  return () => {
    searchListeners.delete(listener)
  }
}

/** Asks the shell to open the palette. Does nothing while no shell listens. */
export function requestSearchOpen(): void {
  for (const listener of [...searchListeners]) listener()
}
