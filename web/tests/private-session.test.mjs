import assert from 'node:assert/strict'
import test from 'node:test'
import {
  issueSessionToken,
  matchesUnlockForm,
  MAX_PASSWORD_LENGTH,
  SESSION_SECONDS,
  verifySessionToken,
} from '../lib/private/session-token.ts'

const credentials = { password: 'test password', sessionSecret: 's'.repeat(32) }
const now = 1735689600
const token = issueSessionToken(credentials, now)

function form(...values) {
  const data = new FormData()
  for (const value of values) data.append('password', value)
  return data
}

test('unlock accepts exactly one matching, bounded text field', () => {
  const { password } = credentials
  assert.ok(matchesUnlockForm(password, form(password)))
  for (const input of [
    null,
    {},
    { password },
    form(),
    form(''),
    form('wrong'),
    form(password + ' '),
    form(password, password),
    form(new Blob([password])),
  ]) {
    assert.equal(matchesUnlockForm(password, input), false)
  }
  const max = 'x'.repeat(MAX_PASSWORD_LENGTH)
  assert.ok(matchesUnlockForm(max, form(max)))
  assert.equal(matchesUnlockForm(max + 'x', form(max + 'x')), false)
})

test('existing signed cookies retain their fixed three-day session', () => {
  assert.equal(token, '1735948800.-lHfdIzbtsli0vdk3O7NDIL4ForRXEyLimvyfQTRkPo')
  const session = { issuedAt: now, expiresAt: now + 259200 }
  assert.deepEqual(verifySessionToken(credentials, token, now), session)
  assert.deepEqual(
    verifySessionToken(credentials, token, session.expiresAt - 1),
    session,
  )
  assert.equal(verifySessionToken(credentials, token, session.expiresAt), null)
  assert.equal(verifySessionToken(credentials, token, now - 1), null)
})

test('malformed cookies and changes to either token field fail closed', () => {
  const [, signature] = token.split('.')
  for (const value of [
    '',
    'invalid',
    token + '.',
    '0' + token,
    token.slice(0, -1),
    `${now + SESSION_SECONDS - 1}.${signature}`,
    `${now + SESSION_SECONDS}.${'a'.repeat(43)}`,
  ]) {
    assert.equal(verifySessionToken(credentials, value, now), null)
  }
})

test('changing either the password or session secret invalidates the cookie', () => {
  for (const key of ['password', 'sessionSecret']) {
    const changed = { ...credentials, [key]: credentials[key] + '!' }
    assert.equal(verifySessionToken(changed, token, now), null)
  }
})
