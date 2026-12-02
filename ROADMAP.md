# Roadmap

## v0.1.0 - Enhanced Verification (Planned)

### Features
- [ ] Add support for more Laravel column types (foreignId, rememberToken, softDeletes, etc.)
- [ ] Detect and warn about missing `timestamps()` in table creation
- [ ] Support for Laravel migrations with `$table->foreignId()->constrained()`
- [ ] Real-time file watching mode for CI/CD integration
- [ ] JSON/SARIF output format for tooling integration
- [ ] Configurable warning levels via `.mrvrc` config file

### Improvements
- [ ] Improve column detection accuracy with better regex patterns
- [ ] Add support for Prisma migrate shadow database
- [ ] Better error messages with line numbers
- [ ] Cache parsed migrations for faster repeated checks

### Documentation
- [ ] Add examples of common migration patterns and their rollbacks
- [ ] Create configuration guide for CI/CD pipelines
- [ ] Add troubleshooting section

---

## v0.2.0 - Advanced Analysis (Planned)

### Features
- [ ] Detect unsafe column type changes (e.g., varchar to text is safe, int to varchar is risky)
- [ ] Analyze foreign key dependencies between tables
- [ ] Detect circular dependencies in migrations
- [ ] Warn about potentially slow migrations (large tables, many indexes)
- [ ] Suggest index creation for foreign keys automatically

### Integrations
- [ ] GitHub Actions integration
- [ ] GitLab CI integration  
- [ ] VS Code extension
- [ ] Pre-commit hook support

---

## v1.0.0 - Stable Release (Goal)

### Must Have
- [ ] 100% test coverage
- [ ] Comprehensive documentation
- [ ] Support for all Laravel migration methods
- [ ] Performance optimized for large migration directories
- [ ] Security audit completed

###Nice to Have
- [ ] Web UI for local development
- [ ] VS Code plugin with inline warnings
- [ ] Slack/Teams notifications for CI failures

---

## Changelog

### v0.0.1 (Current)
- Initial clean baseline
- Core verification logic for Laravel, Knex, Prisma, TypeORM, Alembic
- Detection of missing rollback operations
- Warning for destructive operations (DROP TABLE, DROP COLUMN)
- Automatic framework detection
- Modular and extensible architecture
- Validated for 10 agent platforms (opencode, codex, claude, copilot, gemini, cursor, claw, hermes, generic, aiding)

### v0.0.2 (Current)
- **Guardrails implemented:**
  - Custom error classes (VerificationError, ParsingError, FrameworkDetectionError, FileAccessError, InvalidInputError)
  - Error utilities (isVerificationError, getErrorCode, getExitCode)
  - GuardrailConfig with validation
  - VerificationFlags parser
  - Strict file size limits
  - Max files per directory limits
  - Exit codes for CI/CD integration
  - JSON output support with --json flag
  - Verbose error output with --verbose flag
- **Unit tests:** 31 passing tests for errors and guardrails