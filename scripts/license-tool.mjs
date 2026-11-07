#!/usr/bin/env node
/**
 * Namello activation codes — offline, signed (ECDSA P-256 / SHA-256). No server and no payment SDK needed.
 *
 *   node scripts/license-tool.mjs keygen [--apply] [--force]     create your key pair (once!)
 *   node scripts/license-tool.mjs issue --name "Ali" --days 365   create an activation code
 *   node scripts/license-tool.mjs issue --name "Sara" --lifetime
 *   node scripts/license-tool.mjs issue --name "Test" --exp 2027-03-01 --features dash_edge,prop_firm
 *   node scripts/license-tool.mjs verify NMPRO-...                check a code against the public key in index.html
 *
 * Options: --html <file> (default index.html)   --dir <folder for the private key> (default ./license)
 *
 * The PRIVATE key (license/license-private.jwk.json) never goes into the app or the repository — keep a backup somewhere safe.
 * Whoever has it can create codes; if you lose it you can no longer issue codes that the shipped app accepts.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const [cmd, ...rest] = process.argv.slice(2);
const opt = {}; const pos = [];
for (let i = 0; i < rest.length; i++) {
  const a = rest[i];
  if (a.startsWith("--")) { const k = a.slice(2); const v = rest[i + 1] && !rest[i + 1].startsWith("--") ? rest[++i] : true; opt[k] = v; } else pos.push(a);
}
const htmlFile = path.resolve(opt.html || "index.html");
const dir = path.resolve(opt.dir || "license");
const privFile = path.join(dir, "license-private.jwk.json");
const KEY_RE = /const NM_LICENSE_PUBLIC_JWK = (null|\{[^}]*\});/;
const b64u = buf => Buffer.from(buf).toString("base64url");
const fail = msg => { console.error("✗ " + msg); process.exit(1); };
const today = () => new Date().toISOString().slice(0, 10);
const addDays = (iso, n) => { const d = new Date(iso + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

function readPublicJwk() {
  if (!fs.existsSync(htmlFile)) fail("index.html not found: " + htmlFile);
  const m = KEY_RE.exec(fs.readFileSync(htmlFile, "utf8"));
  if (!m) fail("NM_LICENSE_PUBLIC_JWK not found in " + htmlFile);
  return m[1] === "null" ? null : JSON.parse(m[1]);
}

if (cmd === "keygen") {
  if (fs.existsSync(privFile) && !opt.force) fail(`a private key already exists (${privFile}). Codes issued with it stay valid only for builds that contain its public key. Use --force to replace it.`);
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
  const pub = publicKey.export({ format: "jwk" }), priv = privateKey.export({ format: "jwk" });
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(privFile, JSON.stringify(priv, null, 2), { mode: 0o600 });
  fs.writeFileSync(path.join(dir, ".gitignore"), "*\n");   // keeps the private key out of git
  const pubLine = JSON.stringify({ crv: pub.crv, kty: pub.kty, x: pub.x, y: pub.y });
  console.log("✓ private key saved:", privFile, "(back it up; never commit or share it)");
  console.log("\nPublic key:\n" + pubLine + "\n");
  if (opt.apply) {
    const html = fs.readFileSync(htmlFile, "utf8"), m = KEY_RE.exec(html);
    if (!m) fail("NM_LICENSE_PUBLIC_JWK not found in " + htmlFile);
    if (m[1] !== "null" && !opt.force) fail("index.html already contains a public key; use --force to replace it (old codes stop working).");
    fs.writeFileSync(htmlFile, html.replace(KEY_RE, `const NM_LICENSE_PUBLIC_JWK = ${pubLine};`));
    console.log("✓ public key written into", htmlFile, "→ now rebuild the app (node scripts/build-web.mjs) and ship it.");
  } else console.log("Next: put it into index.html (const NM_LICENSE_PUBLIC_JWK = …;) or re-run with --apply.");
} else if (cmd === "issue") {
  if (!fs.existsSync(privFile)) fail("no private key. Run: node scripts/license-tool.mjs keygen --apply");
  const name = typeof opt.name === "string" ? opt.name.trim() : "";
  if (!name) fail('--name "Customer name" is required');
  let exp = null;
  if (opt.lifetime) exp = null;
  else if (typeof opt.exp === "string") { if (!/^\d{4}-\d{2}-\d{2}$/.test(opt.exp)) fail("--exp must be YYYY-MM-DD"); exp = opt.exp; }
  else if (opt.days && Number(opt.days) > 0) exp = addDays(today(), Math.floor(Number(opt.days)));
  else fail("choose one of: --days N | --exp YYYY-MM-DD | --lifetime");
  const payload = { v: 1, plan: "pro", name, iss: today(), id: crypto.randomBytes(5).toString("hex") };
  if (exp) payload.exp = exp;
  if (typeof opt.features === "string" && opt.features.trim()) payload.features = opt.features.split(",").map(x => x.trim()).filter(Boolean);
  const data = Buffer.from(JSON.stringify(payload));
  const key = crypto.createPrivateKey({ key: JSON.parse(fs.readFileSync(privFile, "utf8")), format: "jwk" });
  const sig = crypto.sign("sha256", data, { key, dsaEncoding: "ieee-p1363" });
  const code = `NMPRO-${b64u(data)}.${b64u(sig)}`;
  console.error(`✓ ${name} · ${exp ? "expires " + exp : "no expiry"}${payload.features ? " · features: " + payload.features.join(",") : ""} · id ${payload.id}`);
  console.log(code);
} else if (cmd === "verify") {
  const code = (pos[0] || "").replace(/\s+/g, ""); const m = /^NMPRO-([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/.exec(code);
  if (!m) fail("invalid format");
  const jwk = readPublicJwk(); if (!jwk) fail("no public key in index.html yet (run keygen --apply)");
  const pub = crypto.createPublicKey({ key: jwk, format: "jwk" });
  const ok = crypto.verify("sha256", Buffer.from(m[1], "base64url"), { key: pub, dsaEncoding: "ieee-p1363" }, Buffer.from(m[2], "base64url"));
  if (!ok) fail("signature does NOT match the public key in index.html");
  const payload = JSON.parse(Buffer.from(m[1], "base64url").toString("utf8"));
  const expired = payload.exp && today() > payload.exp;
  console.log(`${expired ? "⚠ expired" : "✓ valid"} — ${JSON.stringify(payload)}`);
  process.exit(expired ? 2 : 0);
} else {
  console.log(fs.readFileSync(new URL(import.meta.url), "utf8").split("*/")[0].replace("#!/usr/bin/env node\n", ""));
}
