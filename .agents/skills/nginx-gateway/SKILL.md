---
name: nginx-gateway
description: Implement and test Learnix Nginx API gateway routes, upstreams, internal-path denial, Stripe forwarding and local media limits.
---
# Nginx Gateway
Read NGINX_GATEWAY, ARCHITECTURE, DEPLOYMENT and API_CONTRACT. Create explicit location allowlist, preserve URI and required headers, avoid open proxies and automatic write retries. Verify upstreams authenticate caller independently; never inject credentials into arbitrary requests. Keep internal routes unreachable publicly, direct storage/LiveKit exceptions scoped. Run nginx -t and HTTP smoke tests for four services, internal path denial, webhook raw body and local upload; report exact results and blockers.
