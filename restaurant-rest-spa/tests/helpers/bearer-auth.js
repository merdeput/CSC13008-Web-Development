const crypto = require('node:crypto');
const { signAccessToken } = require('../../server/src/lib/access-token-signer');

const jwtConfig = { secret: 'x'.repeat(32), issuer: 'test', audience: 'test', accessTtlSeconds: 900 };

function createBearerAuth(users) {
  const identities = new Map();
  const sessions = new Map();
  for (const role of Object.keys(users)) {
    const identity = { userId: crypto.randomUUID(), sessionId: crypto.randomUUID() };
    identities.set(role, identity);
    sessions.set(identity.sessionId, role);
  }
  return {
    jwtConfig,
    headers(role) {
      const identity = identities.get(role);
      if (!identity) return {};
      return { Authorization: `Bearer ${signAccessToken({ userId: identity.userId, sessionId: identity.sessionId }, jwtConfig)}` };
    },
    tokenSessions: {
      async findActiveSession(sessionId) {
        const role = sessions.get(sessionId);
        return users[role] ? { sessionId, user: { ...users[role], id: identities.get(role).userId } } : null;
      }
    }
  };
}

module.exports = { createBearerAuth };
