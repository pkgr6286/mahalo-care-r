---
name: Direct OpenAI ownership
description: Customer requirement for AI provider credentials and billing.
---

Use the customer's own OpenAI API key with direct OpenAI requests, not Replit AI Integrations.

**Why:** The user explicitly requested removing the Replit OpenAI integration and supplying their own OpenAI key.

**How to apply:** Keep credentials server-side and request them through secure Secrets. Do not restore a Replit AI proxy fallback. This provider change does not authorize real patient data or remove existing human-review safeguards.
