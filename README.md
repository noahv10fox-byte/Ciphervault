CipherVault
Data transformation toolkit for developers and security professionals. Encode, decode, hash, encrypt, and format data — all in your browser. No backend, no telemetry.

Features
Encode / Decode

Base64 (standard & URL-safe)
Hex (auto 0x stripping)
URL encode, Binary, ROT13
Base32 (RFC 4648), Base85 (ASCII85), Base58 (Bitcoin)
Hash

MD5 (pure JS), SHA-1, SHA-256, SHA-512 (Web Crypto API)
Output: lowercase hex, uppercase hex, or base64
Encrypt / Decrypt

AES-256-GCM with PBKDF2-SHA256 key derivation (600,000 iterations, random salt + IV)
XOR cipher with multi-byte keys
Advanced Tools

HMAC (SHA-256 / SHA-512), CRC32, Adler32
Quoted-Printable encode/decode
Case converters (UPPER, lower, Title, snake_case, camelCase, kebab-case, PascalCase)
Color converter (HEX ↔ RGB ↔ HSL)
UUID v4 generator, Lorem Ipsum generator
Shannon entropy analysis with character frequency
Text diff (longest-common-subsequence, real insert/delete detection)
SQL formatter with smart indentation
Morse code encode/decode, ROT47
JSON prettify / minify, JWT decode
Epoch ↔ human date converter
Line operations: sort, dedupe, reverse, count
Quality of Life

Operation history (last 50) with one-click replay
Copy to clipboard with visual feedback
Ctrl+Enter to process, Ctrl+Shift+C to copy output
Swap input ↔ output
Dark / light theme with 6 accent colors
Settings persist via localStorage
Why
CyberChef is great but heavy. Most online tools phone home. CipherVault is a single HTML file you can drop anywhere — USB, local server, even double-click to open. No internet needed after first load.

Quick Start
git clone https://github.com/CiberEspai/ciphervault.git
cd ciphervault
npm install
npm run dev        # dev server at localhost:5173
npm run build      # output: dist/index.html
npm test           # 47 unit tests (Bun) — no install needed
Or grab dist/index.html from releases and open it directly.

Tech
Layer	What
UI	React 19 + TypeScript
Build	Vite, single HTML file output
Styling	Tailwind CSS 4
Crypto	Web Crypto API (native, zero dependencies)
MD5	Hand-written in TypeScript
~270 KB / ~85 KB gzipped. Single file.

Security
Everything runs locally. Zero network requests.
AES-256-GCM derives its key with PBKDF2-HMAC-SHA256 (600,000 rounds, OWASP 2023) from a random 16-byte salt and a random 12-byte IV. Payloads are versioned (AES256:2:...) and the app still decrypts the legacy 100k-round format, so old ciphertexts keep working.
Encoded input is validated strictly: malformed hex, binary, Base64, Base32, Base85, Base58, Quoted-Printable and XOR payloads raise an error instead of being silently mangled. AES decryption reports wrong passwords and corrupted payloads distinctly.
UUIDs come from crypto.getRandomValues, not Math.random.
Verify critical output with a second tool if it matters.
Contributing
Found a bug? Want a feature? Open an issue or PR.

Author
Built by CiberEspai.
