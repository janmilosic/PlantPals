/**
 * Klici REST API-ja aplikacije PlantPals.
 * Strežnik se prijavi z ločenim računom agenta (poverilnice iz okoljskih spremenljivk)
 * in žeton JWT pošlje v glavi Authorization.
 */

const API_URL = process.env.PLANTPALS_API_URL || 'http://localhost:3000/api';

let token: string | null = null;

async function send(method: string, path: string, body?: unknown): Promise<unknown> {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);

  if (!res.ok) {
    // NestJS vrne napako kot { message: niz ali seznam nizov }
    const message = data?.message;
    throw new Error(Array.isArray(message) ? message.join('; ') : message || `HTTP ${res.status}`);
  }
  return data;
}

async function login(): Promise<void> {
  const email = process.env.PLANTPALS_AGENT_EMAIL;
  const password = process.env.PLANTPALS_AGENT_PASSWORD;
  if (!email || !password || email.startsWith('${')) {
    throw new Error('Nastavite okoljski spremenljivki PLANTPALS_AGENT_EMAIL in PLANTPALS_AGENT_PASSWORD.');
  }
  const data = (await send('POST', '/auth/login', { email, password })) as { accessToken: string };
  token = data.accessToken;
}

/** Pošlje zahtevo kot prijavljeni agent (ob prvem klicu se prijavi). */
export async function callApi(method: string, path: string, body?: unknown): Promise<unknown> {
  if (!token) await login();
  return send(method, path, body);
}
