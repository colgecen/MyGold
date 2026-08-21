# Security Policy

This project's core security principle is **RAM-only, no persistence**: no
financial or user data is ever written to disk, database, log, or temp file.
Full details live in [`security.md`](security.md) and the working rules in
[`agents.md`](agents.md).

## Supported Versions

| Version | Supported |
| ------- | --------- |
| 0.1.x   | ✅        |

## Reporting a Vulnerability

Please **do not** open a public issue for security vulnerabilities.

- Use GitHub **Security → Report a vulnerability** (private Security Advisory)
  on this repository, or
- Email the maintainers at **security@mygold.example** (replace with the real
  address before publishing).

We will acknowledge the report within a few business days and keep you informed
of progress. Please include:

- A description of the issue and its impact.
- Steps to reproduce (or a proof of concept).
- Any suggested mitigation.

## Scope notes

- The application talks only to public market endpoints over HTTPS
  (Binance, TCMB, Yahoo Finance). It holds **no API keys or secrets**.
- It runs with normal user privileges; no `sudo`/root is required.
- Connection loss shows a `NO_CONNECTION` screen and never falls back to cached
  or fabricated data.
