# Security

This page describes the security model of the current single-user build, the protections that exist, and the known gaps that matter before exposing the app beyond a trusted LAN.

## Scope and assets

CatCup Tavern is a **single-user, local-first** application. The assets that matter are:

- the access password;
- the session cookie;
- provider API keys in `data/secrets.json`, plus the text-to-speech key under the fixed `tts` entry and the image generation key under `image`;
- characters, chats and world info in `data/`;
- the machine and network the server runs on.

There is no multi-tenant isolation. Anyone with a valid session has full access to every character, chat, provider and setting.

**An IM bot narrows the last promise rather than breaking it.** If Telegram polling is switched on (RFC 0004, off by default), message text and the model's replies travel through Telegram's servers. The provider key still never leaves the server, and the bot token lives in `data/secrets.json` beside the provider keys — but "local-first" now excludes the messages themselves for anyone using this feature, and that is a choice the operator makes by turning it on. The allowlist is one Telegram user id compared server-side; every other message is dropped without a reply, because a reply would confirm the bot exists.

```mermaid
flowchart LR
    Client["Browser / Tauri webview<br/>session cookie only"]
    Server["CatCup server"]
    Auth[("auth.json<br/>scrypt hash + session secret")]
    Secrets[("secrets.json · mode 0600<br/>provider, tts, image keys")]
    Data[("data/<br/>characters, chats, world info")]
    Logs["logs<br/>authorization, cookie, x-api-key redacted"]
    Provider["Configured chat / TTS / image endpoints"]

    Client -- "catcup_session · HttpOnly · SameSite=Lax" --> Server
    Server <--> Auth
    Secrets -- "read at request time, never returned" --> Server
    Server <--> Data
    Server --> Logs
    Server -- "HTTPS with the stored key" --> Provider
```

## Authentication

### Password storage

- Passwords are hashed with Node's `crypto.scrypt`.
- Parameters: `N=16384`, `r=8`, `p=1`, 64-byte key, random 16-byte salt.
- Stored format: `scrypt$N$r$p$salt$hash` (base64url), in `data/auth.json`.
- Verification uses `timingSafeEqual`.
- Minimum password length: 8 characters (server-enforced); UI also requires confirmation.
- The password is never stored or logged in plaintext.

### First-run setup

- `POST /api/auth/setup` is only accepted before `auth.json` exists.
- Requests from non-loopback addresses are rejected unless `CATCUP_ALLOW_REMOTE_SETUP=true`.
- Do not enable remote setup on an untrusted network: the first visitor could claim the instance.
- Setup is rate-limited to 5 attempts per minute.

### Desktop open mode

- The desktop shell starts the server with `CATCUP_DESKTOP=1` and `CATCUP_HOST=127.0.0.1`.
- In that mode, an install **with no password** serves the API without a session. The boundary is the OS user session plus the loopback bind, which is the same reasoning a local desktop app uses for its own database.
- It is not a general bypass: web and LAN mode ignore `CATCUP_DESKTOP`, and a desktop install that has a password still requires one.
- The server **refuses to start** if `CATCUP_DESKTOP` is set, no password exists, and `CATCUP_HOST` is not loopback. There is no way to reach an unauthenticated API from the LAN through this path.
- `PUT /api/auth/password` lets every shape change its password, but only the desktop may remove one. Removing it on a web or LAN install would leave the server reachable and unauthenticated, so that answers `403`. The current password is required whenever one exists, and a successful change replaces the session cookie so every other device is signed out.
- `POST /api/characters/import-path` is registered only in desktop mode, because it reads a file path supplied by the caller. A web or LAN server answers `404`. In open session any local process that can reach the loopback port could call it; the origin check still rejects a cross-origin `POST` from a page in a browser, and the extension allowlist means only card files are read into the library.
- The session cookie is unaffected; a stored password keeps working and the login screen comes back with it.

### Sessions

- Cookie name: `catcup_session`.
- Value: base64url JSON payload `{ v: 1, exp }` plus an HMAC-SHA256 signature using `sessionSecret` from `auth.json`.
- Lifetime: 30 days.
- Attributes: `HttpOnly`, `SameSite=Lax`, `Path=/`.
- `Secure` is set only when the Node process sees the request as HTTPS. There is no `trustProxy` configuration yet, so a TLS-terminating reverse proxy will not set the flag on the browser cookie.
- No server-side session store. A stolen cookie remains valid until it expires or the session secret changes. Changing the password rotates that secret, which signs every device out and re-issues a cookie to the one that made the change; deleting `auth.json` and restarting invalidates all sessions too, and requires setting a new password.

### CSRF and origin checks

- Mutating API requests (anything other than `GET`, `HEAD` or `OPTIONS`) are rejected when an `Origin` header is present and its host does not match the request `Host`.
- Requests without an `Origin` header (curl, server-to-server) are allowed.
- There is no dedicated CSRF token. `SameSite=Lax` plus the origin check is the current mitigation. This is acceptable for a single-user LAN app but is on the hardening list.

### Rate limiting

- Login: 10 attempts per minute.
- Setup: 5 attempts per minute.
- Password change (`PUT /api/auth/password`): 10 attempts per minute. It sits behind the session gate, so an unauthenticated caller never reaches the current-password check.
- Provider draft tests (`POST /api/providers/test`): 30 per minute.
- Other endpoints are not rate-limited yet.

## API keys

- Stored only in `data/secrets.json` as provider-ID → key, plus the fixed `tts` key for text to speech and the fixed `image` key for image generation. It is written with mode `0600` on POSIX; Windows file ACLs apply instead.
- Never returned by any API response. The public provider shape exposes `hasKey` only, and the settings response exposes `ttsHasKey` and `imageHasKey` for the service keys.
- Fastify logs redact `authorization`, `cookie` and `x-api-key` headers.
- Provider adapter error messages are returned to the UI; they should not contain keys under normal provider behaviour.
- Keys are stored unencrypted at rest. Protect the OS account and backups.
- Rotate a key at the provider if it may have leaked; remove or replace it in Settings.

## Text to speech

- The browser backend uses the browser's speech voices. CatCup makes no server request and needs no key; some browsers' voice lists are themselves network-backed, so treat that as the browser vendor's behaviour rather than CatCup egress.
- The OpenAI-compatible backend sends the message text being spoken to the configured `/audio/speech` endpoint. Choose a trusted endpoint; this is the same trust boundary as a chat provider.
- Audio is relayed to the browser with `Cache-Control: no-store` and is not written to `data/`. The speak endpoint requires the session like any other `/api/` route.

## Image generation

- The image generation key is stored in `data/secrets.json` under the fixed `image` entry; responses expose only `imageHasKey`.
- A generation request sends the final prompt (and the configured prefix and negative prompt) to the image backend. **Draft from chat** separately sends the recent chat messages to the active chat provider, so the same trust boundary as normal generation applies.
- A URL returned by an OpenAI-compatible image endpoint is downloaded by the server. Only `http`/`https` URLs are followed, the response is capped at 25 MB, and the bytes must be a PNG, JPEG or WebP by magic number.
- ComfyUI receives the workflow graph from `imageGeneration.comfyWorkflow`, with the prompt and sampling values substituted. CatCup does not execute the workflow; custom nodes run on the ComfyUI host with that host's permissions, so point CatCup only at an instance you trust. The adapter also posts `/interrupt` to that base URL when the browser disconnects or the job times out, and only for the job it queued.
- Generated images are served through the authenticated `/api/images/:folder/:file` route with `X-Content-Type-Options: nosniff`. Folder and file names are validated and resolved inside `data/user/images/`, so a crafted name cannot read settings or another file.
- Image content comes from the configured provider and is not scanned or filtered. Treat it like any other unreviewed download.

## Files and paths

- Character IDs and chat IDs are validated and resolved with `resolveInside()` to block path traversal, including every id in a bulk character action.
- Display names are sanitized for filesystem use.
- Uploads: 20 MB per file, 50 files per request; `.png`, `.json` and `.charx` only.
- JSON/JSONL parsing does not execute code. `module.risum` files inside a CharX package are skipped, never parsed or executed. Do not assume archive contents are safe if module support is added.
- A CharX ZIP is read with caps (512 entries, 25 MB per entry, 256 MB extracted, 10 MB `card.json`); entry names are validated and only `assets/**` is extracted. Extracted files are written under `data/character-assets/<character id>/` through a staging folder, and are not served by any HTTP route. Exporting a character re-reads that folder with the same count and size caps.
- The SillyTavern import reads a directory the user names on the server host. It requires an absolute path, only reads the known subfolders (`characters/`, `chats/`, `worlds/`, preset folders), caps file size and count, and never writes outside `data/`. It is accessible to any authenticated session, which on a LAN deployment means a household member could ask the server to read a path they can name — the files are copied into the shared library. Keep LAN access to people you would give the library to anyway.
- Chat and settings writes are atomic and serialized per file.
- The static SPA is public; the API is protected. Do not serve the API without authentication.

## Network exposure

- Default bind: `127.0.0.1:8000`. This is the safest mode.
- LAN mode: `CATCUP_HOST=0.0.0.0`. Use a strong password and a trusted network.
- There is no built-in TLS. For anything beyond a trusted LAN, put the server behind a TLS reverse proxy or a VPN.
- Caveat: because `trustProxy` is not implemented, the session cookie will not receive the `Secure` flag behind a TLS-terminating proxy. Treat this as a known gap; keep the server on a trusted network until trust-proxy/TLS handling is added.
- Do not expose the server directly to the public internet.
- A firewall should allow only the intended LAN devices to reach the port.

## Privacy and data at rest

- No telemetry or analytics are sent anywhere.
- The only outbound requests are to the configured chat, TTS and image endpoints, the provider connection test (http(s) only and rate-limited; a stored key is reused only for the same provider kind and base URL), and — during development — package registries and the reference repositories.
- Chats, characters, provider settings and credentials are stored unencrypted in `data/`.
- `data/`, `.env`, `.ref/` and build output are gitignored. Never commit them or attach them to issues.
- Backups include credentials; store them accordingly.

## Known gaps and hardening backlog

| Gap                                  | Impact                                   | Plan                                 |
| ------------------------------------ | ---------------------------------------- | ------------------------------------ |
| No trust-proxy / TLS cookie handling | `Secure` not set behind a TLS proxy      | Security hardening in M5             |
| No CSRF token                        | SameSite + origin check only             | Evaluate in M5                       |
| API keys unencrypted at rest         | Local disk/backup exposure               | Evaluate OS keychain/encryption      |
| No session revocation per device     | A stolen cookie stays valid until expiry | Add session store/rotation if needed |
| No audit log                         | Harder to investigate incidents          | Optional later                       |
| Rate limits only on auth             | Abuse of generation endpoints            | Add provider/generation limits       |
| Single user                          | No per-user isolation                    | Explicitly out of scope for v1       |
| No built-in TLS                      | LAN traffic is plaintext                 | Reverse proxy/VPN                    |

## Content security policy

The desktop shell carries a CSP in `apps/desktop/src-tauri/tauri.conf.json`. It was `null` until 2026-11-27, which meant the webview enforced nothing.

```
default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';
img-src 'self' data: blob:; font-src 'self'; media-src 'self' blob:;
connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'
```

**What each allowance is for**, so a later tightening knows what it would break:

| Directive                    | Why it is not stricter                                                                                                                                                                               |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `script-src 'unsafe-inline'` | React renders no inline script, but the shell injects its IPC bootstrap; Tauri's own nonce mechanism is the eventual fix, not a hand-written nonce                                                   |
| `style-src 'unsafe-inline'`  | A skin is applied as a `<style>` element (`store/skin.ts`), and Tailwind ships a stylesheet whose values are set inline by the runtime                                                               |
| `img-src data: blob:`        | The page's noise layer is a `data:` SVG; TTS and image previews are `blob:` objects                                                                                                                  |
| `media-src blob:`            | A speech preview is an audio `blob:`                                                                                                                                                                 |
| `connect-src 'self'`         | The window is served by the sidecar over loopback, so `'self'` is that origin. Nothing else should reach the network — a pack or a skin that tried would be refused here, not only by our own parser |

**The reason this is load-bearing rather than tidy:** a skin's stylesheet is validated to forbid remote `url()`, and that rule is only a boundary if the runtime backs it up. With `"csp": null`, one gap in the validator would have been a silent beacon to a third party. The CSP makes "no request leaves the machine" a property of the webview. See [RFC 0007](RFC/0007-skins-and-packs.md).

**Not yet covered by a CSP:** the web and LAN shapes, where the page is served by Fastify and no policy is sent. There is no XSS sink today — every message is rendered through `react-markdown` with `skipHtml`, and no component uses `dangerouslySetInnerHTML` — but a header is cheap and belongs in the same M5 hardening pass.

## Operational checklist

- [ ] Set a strong access password on the machine running the server.
- [ ] Keep the default `127.0.0.1` bind unless LAN access is needed.
- [ ] If LAN is needed, restrict the port with a firewall.
- [ ] Do not enable `CATCUP_ALLOW_REMOTE_SETUP` on an untrusted network.
- [ ] Protect `data/secrets.json` and backups.
- [ ] Rotate provider keys if a device or backup is lost.
- [ ] Delete `data/auth.json` and restart to force a new password if the password may be compromised.
- [ ] Keep Node and dependencies updated.
- [ ] Review the server logs after unexpected behaviour.

## Incident response

1. Stop the server (or disconnect it from the network).
2. Rotate the affected provider API key and update it in Settings.
3. If the password may be compromised, delete `data/auth.json` and restart; set a new password.
4. Inspect `data/` and logs for unexpected changes. Restore a known-good backup if needed.
5. Review the Git history and `NOTICE`/`REUSE.md` if code may have been tampered with.
6. Report a vulnerability privately if it is in CatCup Tavern itself.

## Reporting a vulnerability

Use GitHub's **private security advisory** feature for `BerryUIKI/CatCup-Tavern`. Do not open a public issue containing exploit details, credentials or private chat data. Include the affected version, reproduction steps and impact. If private reporting is unavailable, open a minimal public issue asking for a private contact channel without disclosing the vulnerability.

## Related docs

- [API](API.md)
- [Deployment](DEPLOYMENT.md)
- [Troubleshooting](TROUBLESHOOTING.md)
- [Development](DEVELOPMENT.md)

## Game packs

A `catcup.game` pack is untrusted third-party input, and the rules a skin follows apply to it unchanged — with one addition, because a game keeps state.

- **No code, in any format.** No JavaScript, no WASM, no `eval`, no sandbox. A pack's tools are declarations the host executes through five effect kinds ([DATA-FORMATS.md](DATA-FORMATS.md#the-five-effect-kinds)); views are host components. A pack that wants behaviour the effects cannot express is missing an effect, not a reason to add an interpreter.
- **Media is served from a declaration, not a folder.** `GET /api/game-packs/:id/media/*` resolves through `resolveInside` against the files the install wrote and answers **404** — not 403 — for anything else, including a path that escapes the pack's folder. A file dropped into the folder by hand is not reachable.
- **State writes are namespaced and validated.** A save stores keys under the pack's own namespace, and an effect naming another namespace is refused, so one pack cannot read or write another's data. Every write is checked against the pack's `state.json` declarations before it lands.
- **A model's actions are checked before they are applied.** The action block is validated line by line against the pack's `tools.json`; one bad line rejects the whole block and changes no state. A `$parameter` is coerced to the declared type and range before it reaches an effect.
- **The install writes nothing until it has read everything.** A package is unpacked into a staging folder and renamed into place only after every referenced file and media id has resolved, so a failure leaves the pack that was already there untouched.
- **`engine.min` is an install check.** A pack written against a host this build is not refuses by name with both versions, rather than failing later in a way that looks like a bug in the app.
- **A turn's trace is memory only.** What the model proposed and what it changed is held for the current session and never written to disk: it contains the model's reading of the player's state, and storing it would be a second, unmanaged copy of the conversation.
