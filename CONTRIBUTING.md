# Contributing Guidelines

Thank you for your interest in contributing to **INFINITY EARTHOS** (Cloud Dynasty)!

## How to Contribute

1. Fork the repository.
2. Clone your fork.
   ```bash
   git clone https://github.com/<your-username>/infinity-earthos.git
   cd infinity-earthos
   ```
3. Create a new branch.
   ```bash
   git checkout -b feature/your-feature-name
   ```
4. Make your changes (keep edits modular and preserve existing working features and branding).
5. Test your changes.
   ```bash
   npm run build
   npm test
   ```
6. Commit your changes with a clear, descriptive message.
   ```bash
   git commit -m "feat: describe your change"
   ```
7. Open a Pull Request describing the problem solved, files changed, and verification results.

## Code Guidelines

- Write clean and readable code.
- Follow existing coding conventions (ES Modules, modular `server/` and `public/` files, Cloud Dynasty design tokens in `public/styles.css`).
- Add comments where necessary to explain non-obvious logic or assumptions.
- Update documentation (`README.md`, `FAQ.md`, `docs/ARCHITECTURE.md`) when needed.
- Never hardcode secrets, API keys, or fabricated live telemetry.
- Sanitize dynamic HTML output (`esc()`), validate external URLs (`safeHttpUrl()`), and neutralize CSV formula prefixes.
- Test before submitting changes, and never remove existing tests just to make the suite pass.

## Reporting Issues

Use GitHub Issues to report bugs or suggest features:
- For bugs, please use the [Bug Report template](./.github/ISSUE_TEMPLATE/bug_report.md).
- Clearly distinguish between live upstream outages, configuration issues (e.g., unset `GEMINI_API_KEY`), and code defects.

Thank you for helping improve this project!
