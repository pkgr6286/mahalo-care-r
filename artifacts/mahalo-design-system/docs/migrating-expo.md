# Migrating a native app

There is no automatic deletion/replacement path for an existing native component library in this web donor. First audit it, map source tokens and composition rules, and implement a reviewed native adapter layer using the target's real primitives. Preserve functionality and test on relevant devices. Follow docs/consuming-expo.md and prompts/05-OTHER-FRAMEWORKS.md; do not import the DOM component tree or Tailwind web stylesheet into React Native.
