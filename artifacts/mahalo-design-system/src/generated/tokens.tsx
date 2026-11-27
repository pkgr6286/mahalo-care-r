/* GENERATED FROM tokens.json -- DO NOT EDIT. Run scripts/build-tokens.mjs. */
// Portable design tokens (colors as hex). Web consumes the theme via
// src/index.css; mobile (Expo) and any other platform import this object so the
// whole product shares one source of truth.
export const tokens = {
  "color": {
    "light": {
      "background": "#fcfcfb",
      "foreground": "#1c1d1f",
      "border": "#e6e4e0",
      "card": "#fefefe",
      "cardForeground": "#1c1d1f",
      "popover": "#fefefe",
      "popoverForeground": "#1c1d1f",
      "primary": "#c04e0c",
      "primaryForeground": "#fcfcfb",
      "secondary": "#f5f3f0",
      "secondaryForeground": "#1c1d1f",
      "muted": "#f3f2ee",
      "mutedForeground": "#62656a",
      "accent": "#fff2e8",
      "accentForeground": "#933c10",
      "destructive": "#c11f35",
      "destructiveForeground": "#fcfcfb",
      "input": "#dad8d2",
      "ring": "#ff781f",
      "chart1": "#ff781f",
      "chart2": "#1c1d1f",
      "chart3": "#1fb6d1",
      "chart4": "#f44865",
      "chart5": "#a39c8f",
      "sidebar": "#f8f7f4",
      "sidebarForeground": "#303236",
      "sidebarBorder": "#e4e2dd",
      "sidebarPrimary": "#1c1d1f",
      "sidebarPrimaryForeground": "#fcfcfb",
      "sidebarAccent": "#fff0e5",
      "sidebarAccentForeground": "#8a380f",
      "sidebarRing": "#ff781f"
    },
    "dark": {
      "background": "#fcfcfb",
      "foreground": "#1c1d1f",
      "border": "#e6e4e0",
      "card": "#fefefe",
      "cardForeground": "#1c1d1f",
      "popover": "#fefefe",
      "popoverForeground": "#1c1d1f",
      "primary": "#c04e0c",
      "primaryForeground": "#fcfcfb",
      "secondary": "#f5f3f0",
      "secondaryForeground": "#1c1d1f",
      "muted": "#f3f2ee",
      "mutedForeground": "#62656a",
      "accent": "#fff2e8",
      "accentForeground": "#933c10",
      "destructive": "#c11f35",
      "destructiveForeground": "#fcfcfb",
      "input": "#dad8d2",
      "ring": "#ff781f",
      "chart1": "#ff781f",
      "chart2": "#1c1d1f",
      "chart3": "#1fb6d1",
      "chart4": "#f44865",
      "chart5": "#a39c8f",
      "sidebar": "#f8f7f4",
      "sidebarForeground": "#303236",
      "sidebarBorder": "#e4e2dd",
      "sidebarPrimary": "#1c1d1f",
      "sidebarPrimaryForeground": "#fcfcfb",
      "sidebarAccent": "#fff0e5",
      "sidebarAccentForeground": "#8a380f",
      "sidebarRing": "#ff781f"
    }
  },
  "fontFamily": {
    "sans": [
      "Noto Sans Mahalo",
      "ui-sans-serif",
      "system-ui",
      "sans-serif"
    ],
    "serif": [
      "Victor Serif Smooth",
      "Georgia",
      "serif"
    ],
    "mono": [
      "ui-monospace",
      "SF Mono",
      "Menlo",
      "monospace"
    ]
  },
  "radius": "0.75rem",
  "spacing": "0.25rem"
} as const;

export type Tokens = typeof tokens;
export default tokens;
