# Framework adaptation prompt

Translate the uploaded Mahalo source-backed visual system into this application's actual framework without replacing the framework or losing functionality.

Read tokens.json, docs/PATTERNS.md, docs/RIGHTS-AND-LIMITS.md, public/handbook.html and the relevant source contracts. Confirm the target technology before choosing implementation. The bundled implementation is verified React 19/Tailwind 4 web, not a drop-in Vue/Angular/React Native/older React library.

Preserve existing navigation, state, forms, validation, APIs, auth, permissions, content and data. Extract the exact semantic palette, typography hierarchy, spacing, surfaces, density, icon language and responsive/composition rules. Build a thin framework-native shared layer with equivalent behavior, rather than pasting incompatible DOM or Radix code.

Confirm real loadable font formats and ownership permission. Native mobile needs native-compatible font assets, safe areas, touch/keyboard/screen-reader behavior and proper logo rendering; WOFF2/CSS/web portals are not native primitives. Next.js needs correct client boundaries and its own build integration; do not paste Vite config into it.

Show a representative source-faithful screen/control pilot before propagating a newly translated implementation. Document substitutions and capability gaps, never claim untested parity or dark-theme support, then apply the approved translation across the full route/state matrix and verify on the relevant runtime.
