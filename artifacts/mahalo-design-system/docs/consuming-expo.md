# Native mobile: tokens and translation, not a web drop-in

This package exports pure tokens from @workspace/mahalo-design-system/tokens. Those hex colors, spacing/radius values and observed visual rules can guide a native implementation. It does not ship React Native components. DOM, Radix web portals, CSS and native controls are not interchangeable.

Read prompts/05-OTHER-FRAMEWORKS.md. Preserve the app's existing Expo/RN navigation, identity, data and native conventions. Translate typography, spacing, borders and semantic states into native primitives. Confirm font licensing and obtain Expo-compatible TTF/OTF files; the bundled Noto WOFF2 must not be passed to a native font loader as though it were TTF. Validate native date/keyboard/safe-area/sheet behavior and genuine logo rendering separately. Do not claim native migration or font compatibility from the web verification report.
