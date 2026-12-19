export function createInFlightGuard() {
  let inFlight = false

  return async function runOnce(operation) {
    if (inFlight) return false
    inFlight = true
    try {
      await operation()
      return true
    } finally {
      inFlight = false
    }
  }
}
