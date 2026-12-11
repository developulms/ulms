# Progressive web application update experience

The web application uses the Vite PWA service-worker integration with an explicit user-confirmed update lifecycle.

- Service-worker registration is initiated by the React `useRegisterSW` integration.
- The PWA is configured for prompt-based updates rather than silently activating a new version while a user is working.
- When a new version is available, the accessible update prompt explains that a reload is required and provides a deliberate **Reload to update** action.
- The prompt can be dismissed; it does not force a reload.
- When the application shell becomes available for offline loading, a polite status message is displayed.
- The prompt is responsive and keyboard-focus visible.

The existing service-worker policy continues to exclude API navigation fallback and does not cache tenant API records. Offline shell availability is not equivalent to offline academic data access or durable offline mutation synchronization; those remain separate requirements.
