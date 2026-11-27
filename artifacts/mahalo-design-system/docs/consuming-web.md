# Consume in a web application

## Verified baseline

React 19, React DOM 19, TypeScript 5.9+, Vite 7 and Tailwind CSS 4. This is a source package: its exported JSX must be handled by the destination bundler. React 18 and other frameworks are not silently interchangeable.

## Installation

Place this entire folder somewhere conventional in the target repo, for example packages/mahalo-design-system. Retain its package name. Register that directory with the target's existing pnpm workspace if appropriate, then add @workspace/mahalo-design-system as a local dependency of the actual frontend package. In a non-workspace project, use its package manager's local-file dependency support. Do not replace the target's workspace config or backend setup with this donor's.

The package itself contains no dependencies on sibling workspace libraries. Install from its package.json and use the included standalone lockfile when running it alone.

## Styles

Use the target framework's Tailwind 4 integration. In the target's one global CSS entry:

    @import "@workspace/mahalo-design-system/styles.css";

Import that global CSS once at the application entry. The exported stylesheet includes Tailwind 4, source scanning for this package's components, semantic variables, source runtime and embedded fonts. Do not also append another competing Tailwind reset/theme definition. Keep required application-specific styles and resolve their conflicts intentionally. CSS is global by design; audit h1/h2, native controls and shared tokens.

In a Vite consumer with a locally linked donor, deduplicate React:

    resolve: { dedupe: ["react", "react-dom"] }

Retain the target's other Vite settings. In Next.js, use the existing Next/Tailwind integration and client component boundaries; do not copy the donor Vite configuration into Next. That adaptation needs its own build and browser verification.

## Real imports

    import { Btn } from "@workspace/mahalo-design-system/components/ui/buttons";
    import { PageHeader } from "@workspace/mahalo-design-system/components/ui/page-header";
    import { Panel } from "@workspace/mahalo-design-system/components/ui/panel";
    import { Field, inputCls } from "@workspace/mahalo-design-system/components/ui/form-fields";
    import { Pill, StatusPill } from "@workspace/mahalo-design-system/components/ui/badges";
    import { Dialog, DialogContent, DialogTitle } from "@workspace/mahalo-design-system/components/ui/dialog";
    import { tokens } from "@workspace/mahalo-design-system/tokens";

Example composition:

    <PageHeader eyebrow="Workspace" title="Your existing feature"
      actions={<Btn variant="primary" onClick={existingCreateHandler}>Create item</Btn>} />
    <Panel title="Existing content">
      <Field label="Existing field">
        <input className={inputCls} value={value} onChange={existingChangeHandler} />
      </Field>
    </Panel>

Preserve the target's real handlers, form state and content; the names above are explanatory, not functions the donor exports.

## Assets and fonts

Copy public/brand into the destination public/brand. Logo/Mark resolve against the destination import.meta.env.BASE_URL; maintain base-path-safe URLs. Their public API remains source-faithful. Fonts also travel embedded in styles.css so nested base paths do not break typography. Do not rely on Google Fonts or a source project's URL. Web font loading does not prove native or PDF font compatibility.

## Providers and behavioral peers

| Family | Requirement |
|---|---|
| dialog, sheet, alert-dialog, popover, menus | Use the same Radix root/trigger/content composition; portals are internal. Provide real accessible titles and descriptions. |
| primitive-tooltip | TooltipProvider, Tooltip, TooltipTrigger and TooltipContent. |
| primitive-form | React Hook Form useForm, Form provider, FormField and FormItem context; keep existing resolver/rules. |
| primitive-toast | Mount one primitive-toaster Toaster, use hooks/use-toast. ToastAction comes from primitive-toast. |
| primitive-sonner | next-themes ThemeProvider + the source Toaster; use sonner's toast. Prefer one notification system per target app. |
| primitive-sidebar | SidebarProvider owns responsive/open state and Ctrl/Cmd+B; it also writes the source UI preference cookie. Keep it bounded in previews. |
| primitive-chart | ChartContainer with resolved HSL/theme colors and actual Recharts children. No analytic or clinical data is supplied. |
| primitive-carousel | Original Embla behavior; choose orientation and controls intentionally. |
| primitive-calendar | Original react-day-picker 9 API; preserve locale, date constraints and selection mode. |

The full catalog lists every export and source contract. Use React's type inference at JSX call sites; explicit JSX generic arguments may conflict with preview instrumentation.
