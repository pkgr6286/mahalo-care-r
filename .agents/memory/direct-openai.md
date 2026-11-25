---
name: Direct OpenAI ownership
description: Customer requirement for AI provider credentials and billing.
---

Use the customer's own OpenAI API key with direct OpenAI requests, not Replit AI Integrations.

**Why:** The user explicitly requested removing the Replit OpenAI integration and supplying their own OpenAI key.

**How to apply:** Keep credentials server-side and request them through secure Secrets. Do not restore a Replit AI proxy fallback. This provider change does not authorize real patient data or remove existing human-review safeguards.

Keep customer-facing app labels free of Replit references, including historical AI-provider badges. Preserve original audit metadata and infrastructure settings.

**Why:** The user explicitly requested removing all Replit references in the app after a stale AI selector label remained visible.

**How to apply:** Use customer-facing provider names rather than raw provider identifiers. Do not rewrite historical clinical or audit records to change branding.
