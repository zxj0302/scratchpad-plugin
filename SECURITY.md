# Security Policy

## Supported Versions

| Version | Supported |
| ------- | --------- |
| 1.0.x   | Yes       |
| < 1.0.0 | No        |

## Security Model

- **Local-only storage**: Scratchpad notes (`scratchpad.md`) and clipboard items (`clips.json`) are written strictly inside `${PLUGIN_DATA}` using atomic temporary-file writes and rename operations.
- **Zero network calls & zero telemetry**: The local `stdio` MCP server makes no outbound network requests, and the sandboxed MCP App UI (`dist/app.html`) contains no external scripts, styles, or network requests.
- **Zero runtime dependencies**: Installed distributions run directly on the host `node` runtime using bundled artifacts (`scripts/server.mjs` and `dist/app.html`).

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities.

Instead, report vulnerabilities privately through GitHub Security Advisories:
- https://github.com/zxj0302/scratchpad-plugin/security/advisories/new

Include a clear description of the issue, steps to reproduce, and potential impact. You can expect an initial response within 72 hours and a coordinated fix/disclosure plan once confirmed.
