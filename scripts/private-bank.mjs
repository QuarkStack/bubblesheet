#!/usr/bin/env node
// Private (encrypted) question banks. The public site holds only ciphertext; the app decrypts
// in the browser with a key the user pastes once (Settings > Private question banks).
//
//   node scripts/private-bank.mjs keygen --out <file outside the repo> [--label key-1]
//       Makes a key pair. The secret key string goes to --out (give it to the people who should
//       see the private banks). The public half is added to bank/private/keys.json, so anyone
//       with this repository can encrypt new banks without ever holding the secret.
//   node scripts/private-bank.mjs encrypt <plain.json> [...]
//       Checks each plaintext bank (same rules as the public banks, plus CT fields), then writes
//       bank/private/<id>.enc.json, encrypted to every key in bank/private/keys.json.
//       A file with "kind": "ct-atlas" is a CT atlas (masks and landmarks) and is encrypted as is.
//   node scripts/private-bank.mjs decrypt <bank/private/x.enc.json> --key-file <file>
//       Prints the plaintext, to check or edit it.
//
// Keep plaintext files outside this repository: it is public. .gitignore also blocks *.plain.json.
// Scheme: random 256-bit content key; data = AES-256-GCM(gzip(JSON)), with "<kind>:<id>" as
// associated data. For each recipient key: ephemeral P-256 ECDH, HKDF-SHA256 (salt = key id,
// info = "bubblesheet private bank v1"), then AES-256-GCM wraps the content key.
// Key string: bsk1-<key id>-<private scalar d, base64url>.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PRIV = path.join(ROOT, 'bank', 'private');
const KEYS = path.join(PRIV, 'keys.json');
const INFO = Buffer.from('bubblesheet private bank v1');
const ALG = 'P256-HKDF-SHA256-A256GCM';
const KEY_RE = /^bsk1-([A-Za-z0-9_-]{8})-([A-Za-z0-9_-]{43})$/;
const ID_RE = /^[a-z0-9][a-z0-9-]{1,60}$/;

const b64u = (buf) => Buffer.from(buf).toString('base64url');
const unb64u = (s) => Buffer.from(s, 'base64url');
const die = (msg) => { console.error(msg); process.exit(1); };
const arg = (name) => { const i = process.argv.indexOf(name); return i === -1 ? null : process.argv[i + 1]; };
const kidOf = (x, y) => b64u(crypto.createHash('sha256').update(Buffer.concat([unb64u(x), unb64u(y)])).digest()).slice(0, 8);

function readKeys() {
  if (!fs.existsSync(KEYS)) return { schema: 1, recipients: [] };
  return JSON.parse(fs.readFileSync(KEYS, 'utf8'));
}
function gcm(key, iv, plain, aad) {
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  if (aad) c.setAAD(aad);
  return Buffer.concat([c.update(plain), c.final(), c.getAuthTag()]); // WebCrypto layout: ciphertext then 16-byte tag
}
function ungcm(key, iv, data, aad) {
  const d = crypto.createDecipheriv('aes-256-gcm', key, iv);
  if (aad) d.setAAD(aad);
  d.setAuthTag(data.subarray(data.length - 16));
  return Buffer.concat([d.update(data.subarray(0, data.length - 16)), d.final()]);
}
function kek(shared, kid) { return Buffer.from(crypto.hkdfSync('sha256', shared, Buffer.from(kid), INFO, 32)); }

function keygen() {
  const out = arg('--out'); if (!out) die('Give --out <file>: where to write the secret key string (outside this repository).');
  if (path.resolve(out).startsWith(ROOT + path.sep)) die('Write the secret key outside the repository.');
  const label = arg('--label') || 'key-' + (readKeys().recipients.length + 1);
  const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const j = privateKey.export({ format: 'jwk' });
  const kid = kidOf(j.x, j.y);
  fs.writeFileSync(out, `bsk1-${kid}-${j.d}\n`, { mode: 0o600 });
  const keys = readKeys();
  keys.recipients.push({ kid, label, x: j.x, y: j.y, added: new Date().toISOString().slice(0, 10) });
  fs.mkdirSync(PRIV, { recursive: true });
  fs.writeFileSync(KEYS, JSON.stringify(keys, null, 2) + '\n');
  console.log(`Key ${kid} (${label}) added to bank/private/keys.json. Secret key written to ${out}. Re-encrypt the private banks to include it.`);
}

function encryptOne(file) {
  const text = fs.readFileSync(file, 'utf8');
  const data = JSON.parse(text);
  const kind = data.kind === 'ct-atlas' ? 'ct-atlas' : 'bank';
  const id = kind === 'bank' ? data.bank && data.bank.id : data.id;
  if (!ID_RE.test(id || '')) die(`${file}: missing or bad id`);
  if (kind === 'bank') {
    const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'build.mjs'), '--check-plain', file], { stdio: 'inherit' });
    if (r.status !== 0) die(`${file}: fix the errors above before encrypting.`);
  }
  const keys = readKeys().recipients;
  if (!keys.length) die('No keys in bank/private/keys.json. Run keygen first.');
  const cek = crypto.randomBytes(32), iv = crypto.randomBytes(12);
  const aad = Buffer.from(kind + ':' + id);
  const body = gcm(cek, iv, zlib.gzipSync(Buffer.from(JSON.stringify(data)), { level: 9 }), aad);
  const recipients = keys.map((k) => {
    const recip = crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: k.x, y: k.y }, format: 'jwk' });
    const eph = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
    const shared = crypto.diffieHellman({ privateKey: eph.privateKey, publicKey: recip });
    const ej = eph.publicKey.export({ format: 'jwk' });
    const riv = crypto.randomBytes(12);
    return { kid: k.kid, rpk: { x: k.x, y: k.y }, epk: { x: ej.x, y: ej.y }, iv: b64u(riv), wk: b64u(gcm(kek(shared, k.kid), riv, cek, Buffer.from(id))) };
  });
  const env = { schema: 1, kind, id, alg: ALG, created: new Date().toISOString() };
  if (kind === 'bank') {
    env.title = data.bank.title;
    env.count = data.questions.length;
  }
  Object.assign(env, { recipients, iv: b64u(iv), data: b64u(body) });
  const out = path.join(PRIV, `${id}.enc.json`);
  fs.mkdirSync(PRIV, { recursive: true });
  fs.writeFileSync(out, JSON.stringify(env) + '\n');
  console.log(`Encrypted ${path.basename(file)} -> bank/private/${id}.enc.json (${Math.round(fs.statSync(out).size / 1024)} KB, ${recipients.length} key${recipients.length === 1 ? '' : 's'}).`);
}

function decryptEnvelope(env, keyString) {
  const m = KEY_RE.exec(String(keyString).trim()); if (!m) throw new Error('Not a key string (bsk1-...).');
  const r = env.recipients.find((x) => x.kid === m[1]); if (!r) throw new Error(`This file isn't encrypted to key ${m[1]}.`);
  const priv = crypto.createPrivateKey({ key: { kty: 'EC', crv: 'P-256', x: r.rpk.x, y: r.rpk.y, d: m[2] }, format: 'jwk' });
  const epk = crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: r.epk.x, y: r.epk.y }, format: 'jwk' });
  const shared = crypto.diffieHellman({ privateKey: priv, publicKey: epk });
  const cek = ungcm(kek(shared, r.kid), unb64u(r.iv), unb64u(r.wk), Buffer.from(env.id));
  const plain = ungcm(cek, unb64u(env.iv), unb64u(env.data), Buffer.from(env.kind + ':' + env.id));
  return JSON.parse(zlib.gunzipSync(plain).toString('utf8'));
}

const cmd = process.argv[2];
if (cmd === 'keygen') keygen();
else if (cmd === 'encrypt') {
  const files = process.argv.slice(3).filter((a) => !a.startsWith('--'));
  if (!files.length) die('Give one or more plaintext bank files.');
  files.forEach(encryptOne);
} else if (cmd === 'decrypt') {
  const f = process.argv[3]; const kf = arg('--key-file');
  if (!f || !kf) die('Usage: decrypt <bank/private/x.enc.json> --key-file <file>');
  const out = decryptEnvelope(JSON.parse(fs.readFileSync(f, 'utf8')), fs.readFileSync(kf, 'utf8'));
  process.stdout.write(JSON.stringify(out, null, 2) + '\n');
} else if (cmd) die(`Unknown command "${cmd}". Use keygen, encrypt or decrypt.`);
else die('Usage: node scripts/private-bank.mjs keygen|encrypt|decrypt (see the comment at the top of this file).');
