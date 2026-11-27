# Mahalo Care component inventory

Source: `artifacts/mahalo-care`, commit `4bdb149b8455f39b34d886c1ea398834430d71f5`. Source-backed, not a stock themed library.
Counts measure unique source consumers. Clinical data and application controllers are not design-system components.

All four chunks implemented after the user approved the five-family pilot. See catalog.json for public exports and hashes, and ../VERIFICATION.md for tested scope.

## Ordered chunk plan

1. **Pilot — five families only:** product buttons, product form fields, product badges, product feedback states, Radix dialog. Source and dependency use drive this selection. User fidelity approval is required before later chunks.
2. Product page header, panels, statistics, tabs, confirmation action and brand helpers.
3. Source-shipped primitives with active consumers and their dependency closure.
4. Remaining source-shipped primitives. These were found in the source but have no direct product consumer; label this distinction and do not pretend the stock variants define the product's primary experience.

| Family | Reference | Consumers | Dependencies | Chunk | Status |
|---|---|---:|---|---:|---|
| Product buttons | [buttons](components/buttons.md) | 58 | — | 1 | implemented |
| Product form fields | [form-fields](components/form-fields.md) | 48 | — | 1 | implemented |
| Product badges | [badges](components/badges.md) | 39 | — | 1 | implemented |
| Product feedback states | [feedback](components/feedback.md) | 36 | buttons | 1 | implemented |
| Dialog | [dialog](components/dialog.md) | 30 | — | 1 | implemented |
| Panel | [panel](components/panel.md) | 21 | — | 2 | implemented |
| Confirm action | [confirm-action](components/confirm-action.md) | 14 | buttons, form-fields, dialog | 2 | implemented |
| Page header | [page-header](components/page-header.md) | 14 | — | 2 | implemented |
| Pagination and progressive lists | [pagination](components/pagination.md) | 10 | buttons | 2 | implemented |
| Product tabs | [product-tabs](components/product-tabs.md) | 9 | — | 2 | implemented |
| Brand identity | [brand-identity](components/brand-identity.md) | 8 | — | 2 | implemented |
| Advanced details | [advanced-details](components/advanced-details.md) | 3 | — | 2 | implemented |
| Statistics | [statistics](components/statistics.md) | 3 | — | 2 | implemented |
| Key-value display | [key-value](components/key-value.md) | 1 | — | 2 | implemented |
| Search trigger | [search-trigger](components/search-trigger.md) | 1 | — | 2 | implemented |
| Primitive: button | [primitive-button](components/primitive-button.md) | 6 | — | 3 | implemented |
| Primitive: separator | [primitive-separator](components/primitive-separator.md) | 4 | — | 3 | implemented |
| Primitive: input | [primitive-input](components/primitive-input.md) | 2 | — | 3 | implemented |
| Primitive: label | [primitive-label](components/primitive-label.md) | 2 | — | 3 | implemented |
| Primitive: tooltip | [primitive-tooltip](components/primitive-tooltip.md) | 2 | — | 3 | implemented |
| Primitive: card | [primitive-card](components/primitive-card.md) | 1 | — | 3 | implemented |
| Primitive: sheet | [primitive-sheet](components/primitive-sheet.md) | 1 | — | 3 | implemented |
| Primitive: skeleton | [primitive-skeleton](components/primitive-skeleton.md) | 1 | — | 3 | implemented |
| Primitive: textarea | [primitive-textarea](components/primitive-textarea.md) | 1 | — | 3 | implemented |
| Primitive: toast | [primitive-toast](components/primitive-toast.md) | 1 | — | 3 | implemented |
| Primitive: toggle | [primitive-toggle](components/primitive-toggle.md) | 1 | — | 3 | implemented |
| Primitive: accordion | [primitive-accordion](components/primitive-accordion.md) | 0 | — | 4 | implemented |
| Primitive: alert | [primitive-alert](components/primitive-alert.md) | 0 | — | 4 | implemented |
| Primitive: alert-dialog | [primitive-alert-dialog](components/primitive-alert-dialog.md) | 0 | primitive-button | 4 | implemented |
| Primitive: aspect-ratio | [primitive-aspect-ratio](components/primitive-aspect-ratio.md) | 0 | — | 4 | implemented |
| Primitive: avatar | [primitive-avatar](components/primitive-avatar.md) | 0 | — | 4 | implemented |
| Primitive: badge | [primitive-badge](components/primitive-badge.md) | 0 | — | 4 | implemented |
| Primitive: breadcrumb | [primitive-breadcrumb](components/primitive-breadcrumb.md) | 0 | — | 4 | implemented |
| Primitive: button-group | [primitive-button-group](components/primitive-button-group.md) | 0 | primitive-separator | 4 | implemented |
| Primitive: calendar | [primitive-calendar](components/primitive-calendar.md) | 0 | primitive-button | 4 | implemented |
| Primitive: carousel | [primitive-carousel](components/primitive-carousel.md) | 0 | primitive-button | 4 | implemented |
| Primitive: chart | [primitive-chart](components/primitive-chart.md) | 0 | — | 4 | implemented |
| Primitive: checkbox | [primitive-checkbox](components/primitive-checkbox.md) | 0 | — | 4 | implemented |
| Primitive: collapsible | [primitive-collapsible](components/primitive-collapsible.md) | 0 | — | 4 | implemented |
| Primitive: command | [primitive-command](components/primitive-command.md) | 0 | dialog | 4 | implemented |
| Primitive: context-menu | [primitive-context-menu](components/primitive-context-menu.md) | 0 | — | 4 | implemented |
| Primitive: drawer | [primitive-drawer](components/primitive-drawer.md) | 0 | — | 4 | implemented |
| Primitive: dropdown-menu | [primitive-dropdown-menu](components/primitive-dropdown-menu.md) | 0 | — | 4 | implemented |
| Primitive: empty | [primitive-empty](components/primitive-empty.md) | 0 | — | 4 | implemented |
| Primitive: field | [primitive-field](components/primitive-field.md) | 0 | primitive-label, primitive-separator | 4 | implemented |
| Primitive: form | [primitive-form](components/primitive-form.md) | 0 | primitive-label | 4 | implemented |
| Primitive: hover-card | [primitive-hover-card](components/primitive-hover-card.md) | 0 | — | 4 | implemented |
| Primitive: input-group | [primitive-input-group](components/primitive-input-group.md) | 0 | primitive-button, primitive-input, primitive-textarea | 4 | implemented |
| Primitive: input-otp | [primitive-input-otp](components/primitive-input-otp.md) | 0 | — | 4 | implemented |
| Primitive: item | [primitive-item](components/primitive-item.md) | 0 | primitive-separator | 4 | implemented |
| Primitive: kbd | [primitive-kbd](components/primitive-kbd.md) | 0 | — | 4 | implemented |
| Primitive: menubar | [primitive-menubar](components/primitive-menubar.md) | 0 | — | 4 | implemented |
| Primitive: navigation-menu | [primitive-navigation-menu](components/primitive-navigation-menu.md) | 0 | — | 4 | implemented |
| Primitive: pagination | [primitive-pagination](components/primitive-pagination.md) | 0 | primitive-button | 4 | implemented |
| Primitive: popover | [primitive-popover](components/primitive-popover.md) | 0 | — | 4 | implemented |
| Primitive: progress | [primitive-progress](components/primitive-progress.md) | 0 | — | 4 | implemented |
| Primitive: radio-group | [primitive-radio-group](components/primitive-radio-group.md) | 0 | — | 4 | implemented |
| Primitive: resizable | [primitive-resizable](components/primitive-resizable.md) | 0 | — | 4 | implemented |
| Primitive: scroll-area | [primitive-scroll-area](components/primitive-scroll-area.md) | 0 | — | 4 | implemented |
| Primitive: select | [primitive-select](components/primitive-select.md) | 0 | — | 4 | implemented |
| Primitive: sidebar | [primitive-sidebar](components/primitive-sidebar.md) | 0 | primitive-button, primitive-input, primitive-separator, primitive-sheet, primitive-skeleton, primitive-tooltip | 4 | implemented |
| Primitive: slider | [primitive-slider](components/primitive-slider.md) | 0 | — | 4 | implemented |
| Primitive: sonner | [primitive-sonner](components/primitive-sonner.md) | 0 | — | 4 | implemented |
| Primitive: spinner | [primitive-spinner](components/primitive-spinner.md) | 0 | — | 4 | implemented |
| Primitive: switch | [primitive-switch](components/primitive-switch.md) | 0 | — | 4 | implemented |
| Primitive: table | [primitive-table](components/primitive-table.md) | 0 | — | 4 | implemented |
| Primitive: tabs | [primitive-tabs](components/primitive-tabs.md) | 0 | — | 4 | implemented |
| Primitive: toggle-group | [primitive-toggle-group](components/primitive-toggle-group.md) | 0 | primitive-toggle | 4 | implemented |

## Application-specific compositions (not portable primitives)

RecordDialog/useRecordDialog, AppShell's auth/permission/location/session controllers, patient clinical views, billing logic and API hooks stay in the product. Capture their visual compositions as patterns without copying clinical workflows into an unrelated project.
The authenticated shell, worklist table/filter toolbar, split chart-review layout, login frame, trend visualization and permission-filtered command palette are source-traced composition patterns, not portable clinical controllers. Document their dimensions, states and adapter boundaries in continuation; do not transplant their backend or domain semantics into another project.
