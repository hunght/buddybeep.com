// Zero-telemetry build: analytics events are intentionally no-ops.
export function trackEvent(_name: string, _properties?: Record<string, unknown>) {}
