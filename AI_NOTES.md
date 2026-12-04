# AI Assistance Notes

Tools: Claude (planning and review), GitHub Copilot and Codex (implementation and audit).

## Error 1: slow container build
- Problem: the AI-assisted Dockerfile installed dependencies twice and carried test dependencies into the production build.
- Diagnosis: fresh clone `make run` took 188.31 s; no-cache build plus evaluator took 260.82 s.
- Fix: lean, separately locked production build.
- Result: fresh-clone no-cache build plus evaluator took 81.01 s.

## Error 2: vulnerable test-tool version
- Problem: the AI setup summary reported pinning Vitest 3.2.4.
- Diagnosis: `npm audit` on 2026-12-03, excerpt:

```
@vitest/mocker  <=4.1.11     Severity: moderate
tinypool  <=2.1.1            Severity: critical
vitest  <=4.1.10             Depends on vulnerable @vitest/mocker, tinypool
3 vulnerabilities (1 moderate, 2 critical)
```

- Fix: the project now uses Vitest 5.1.2.
- Verification: `npm audit` on 2026-12-04 reported 0 vulnerabilities; `make test` passed 16 files and 75 tests.
- Limitation: the upgrade predates committed history, so Git does not show 3.2.4.