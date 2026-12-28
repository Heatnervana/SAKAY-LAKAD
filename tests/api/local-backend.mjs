// Helpers for the API checks. They talk to the local Supabase stack only, and
// the accounts they create use demo.invalid, a domain no mail server serves.
import { execSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

const NAMES = ['API_URL', 'ANON_KEY', 'MAILPIT_URL'];

function readStack() {
  const given = Object.fromEntries(
    NAMES.map((name) => [name, process.env[name]]),
  );
  if (NAMES.every((name) => given[name])) return given;
  let status;
  try {
    status = execSync('npx supabase status -o env', {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    throw new Error(
      'The local backend is not running. Start it with: npm run db:start',
    );
  }
  return Object.fromEntries(
    [...status.matchAll(/^(\w+)="(.*)"$/gm)].map(([, name, value]) => [
      name,
      value,
    ]),
  );
}

export const stack = readStack();

const host = new URL(stack.API_URL).hostname;
if (host !== '127.0.0.1' && host !== 'localhost') {
  throw new Error(
    'The API checks create throwaway accounts, so they run on the local stack only.',
  );
}

// One request through the gateway, as a visitor unless a member's token is given.
export async function send(
  path,
  { method = 'POST', token = stack.ANON_KEY, headers, body } = {},
) {
  const response = await fetch(stack.API_URL + path, {
    method,
    redirect: 'manual',
    headers: {
      apikey: stack.ANON_KEY,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let parsed = null;
  try {
    parsed = JSON.parse(text);
  } catch {
    // Not every gateway answer is JSON. The status is what those checks read.
  }
  return { status: response.status, body: parsed };
}

export const rpc = (name, body, token) =>
  send(`/rest/v1/rpc/${name}`, {
    token,
    headers: { 'Content-Profile': 'api' },
    body,
  });

// Every command carries a fresh key and the time it was sent.
export const command = (fields) => ({
  ...fields,
  idempotencyKey: randomUUID(),
  issuedAt: new Date().toISOString(),
});

export async function signUp() {
  const account = {
    email: `api-check-${randomBytes(6).toString('hex')}@demo.invalid`,
    password: randomBytes(18).toString('base64url'),
  };
  const answer = await send('/auth/v1/signup', { body: account });
  if (answer.status !== 200)
    throw new Error(`Sign-up answered ${answer.status}.`);
  return account;
}

export const signIn = ({ email, password }) =>
  send('/auth/v1/token?grant_type=password', { body: { email, password } });

// The local mail catcher holds the confirmation mail. Nothing is delivered.
async function confirmationLink(email) {
  const search = `${stack.MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const found = await (await fetch(search)).json();
    if (found.messages.length > 0) {
      const mail = await (
        await fetch(
          `${stack.MAILPIT_URL}/api/v1/message/${found.messages[0].ID}`,
        )
      ).json();
      const link = /https?:\/\/[^\s"<>]+\/auth\/v1\/verify[^\s"<>]+/.exec(
        `${mail.HTML} ${mail.Text}`,
      );
      if (link) return link[0].replaceAll('&amp;', '&');
    }
    await delay(250);
  }
  throw new Error(`No confirmation mail arrived for ${email}.`);
}

export async function confirm(account) {
  const response = await fetch(await confirmationLink(account.email), {
    redirect: 'manual',
  });
  return {
    status: response.status,
    location: response.headers.get('location'),
  };
}

// A member who signed up, confirmed their email and signed in.
export async function confirmedMember() {
  const account = await signUp();
  await confirm(account);
  const session = await signIn(account);
  return { ...account, token: session.body.access_token };
}
