/**
 * A module-level value for `useSyncExternalStore`. The server snapshot is always the
 * initial value, so hydration matches the server render whatever was set since.
 */
export function createExternalStore<T>(
  initialValue: T,
  isEqual: (a: T, b: T) => boolean = Object.is,
) {
  let value = initialValue
  const listeners = new Set<() => void>()

  return {
    get: () => value,
    getServer: () => initialValue,
    subscribe(listener: () => void) {
      listeners.add(listener)

      return () => {
        listeners.delete(listener)
      }
    },
    set(nextValue: T) {
      if (isEqual(value, nextValue)) {
        return
      }

      value = nextValue
      listeners.forEach((listener) => listener())
    },
  }
}
