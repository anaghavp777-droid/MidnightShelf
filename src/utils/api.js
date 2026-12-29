export const API = 'http://192.168.10.57:3000'; // Emulator: http://10.0.2.2:3000
export const USER = 'reader1';

// Talk to the optional backend; returns null if unreachable or non-2xx
export async function api(path, method = 'GET', body) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch(API + path, {
      method,
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      console.log('API error', res.status, await res.text());
      return null;
    }
    return res.status === 204 ? true : await res.json();
  } catch (e) {
    console.log('API failed', API + path, e.message);
    return null;
  } finally {
    clearTimeout(timer);
  }
}