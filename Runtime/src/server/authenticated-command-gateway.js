export class AuthenticatedCommandGateway {
  #sessions;
  #dispatcher;

  constructor({ sessions, dispatcher } = {}) {
    if (!sessions || typeof sessions.getAuthenticatedContext !== "function" || typeof sessions.revoke !== "function") {
      throw new TypeError("A valid session registry is required");
    }
    if (!dispatcher || typeof dispatcher.dispatch !== "function" || typeof dispatcher.clearSession !== "function") {
      throw new TypeError("A valid command dispatcher is required");
    }
    this.#sessions = sessions;
    this.#dispatcher = dispatcher;
  }

  async dispatch(sessionId, command, { serverTick = 0 } = {}) {
    const context = this.#sessions.getAuthenticatedContext(sessionId);
    if (!context) throw new Error("Authenticated session is missing or expired");
    return this.#dispatcher.dispatch(sessionId, command, {
      playerId: context.playerId,
      serverTick
    });
  }

  revoke(sessionId) {
    const removed = this.#sessions.revoke(sessionId);
    this.#dispatcher.clearSession(sessionId);
    return removed;
  }
}
