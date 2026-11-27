# Use this in another existing Replit project

1. Upload/extract the whole design-system archive into the destination project.
2. Paste prompts/00-APPLY-EVERYWHERE.md into Agent and tell it where this folder is.
3. Ask it to apply the full system while preserving existing functionality. The prompt includes an audit, component integration, all-screen coverage and verification.
4. Read the resulting route/state coverage report; do not accept only a homepage recolor.

The folder contains the complete implementation and the instructions. No access to the original care app or its database is required. Public/handbook.html is the illustrated offline guide.

The fastest instruction:

    Apply the Mahalo design-system package I uploaded throughout this existing application.
    Read its START-HERE.md, docs/AGENTS.md and prompts/00-APPLY-EVERYWHERE.md first.
    Use the shipped components and source-traced patterns, not approximate lookalikes.
    Preserve all existing functionality, content, routes, APIs, authentication, permissions and data.
    Finish every reachable screen and state, then verify the result and report coverage and gaps.

React 19/Tailwind 4 is the verified web path. For another framework, Agent must translate/adapt intentionally instead of claiming the JSX library is a drop-in.
