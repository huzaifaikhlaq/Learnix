---
name: identity-jwt
description: Implement Learnix Identity service, access and refresh JWTs, secure rotation, session revocation, account roles and token verification.
---
# Identity JWT
Read JWT_AUTHENTICATION, SECURITY, DATABASE_SCHEMA and API_CONTRACT. Build Identity-owned User/AuthSession/RefreshToken with transaction-safe rotation/replay handling. Only Identity signs; verify algorithm, issuer, audience, token use and expiration. Store refresh hashes only; protect role/suspension changes and last admin. Test revoked access, wrong audience, reused token, concurrent refresh, logout and unavailable Identity. Coordinate Next.js cookies and refresh endpoint with frontend owner; do not modify its files. Report actual tests and blockers.
