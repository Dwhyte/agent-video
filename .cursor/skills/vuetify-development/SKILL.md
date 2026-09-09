---
name: vuetify-development
description: >-
  Invoke for Vuetify **shell** work: v-app, drawers, dialogs, chips, nav list rails,
  progress, vuetify-overrides.css, and theme integration. Do **not** use for
  app/components/ui facades (AppButton, AppInput, AppSelect, AppTooltip) — those
  are shadcn-vue + Tippy. Skip for pure Tailwind layout-only work, tRPC, Prisma,
  and server-side code.
---

# Vuetify Development (AgentVideo — shell scope)

Vuetify 4 for **app shell and data chrome only**. Interactive UI in `app/components/ui/` uses **shadcn-vue**; floating layers use **Tippy.js** via `AppFloatingSurface`. Split rules: `.cursor/rules/frontend-ui.mdc`.

## When to use what

| Use Vuetify | Use shadcn + Tippy (`app/components/ui/`) |
| --- | --- |
| `v-app`, drawers, dialogs, scrims | `AppButton`, `AppInput` |
| `v-chip` for labels, tags, pills | `AppSelect`, `AppTooltip` |
| Nav `v-list` / sidebar rails | `AppFloatingSurface` for menus |
| `v-progress-circular`, data tables | shadcn `Button`, `Input`, `Label`, `Textarea` |

**Combo is normal:** Tailwind on wrappers; Vuetify for shell; shadcn/Tippy for owned UI.

## Project paths

| Path | Role |
| --- | --- |
| `app/assets/css/vuetify/settings.scss` | Compiled Vuetify shape/type (`$field-*`, `$button-*`) |
| `app/assets/css/vuetify-overrides.css` | Shell skins, drawer/dialog overrides |
| `app/assets/css/floating-surfaces.css` | Tippy themes, menu/tooltip motion |
| `app/plugins/vuetify.ts` | Theme colors, defaults, Iconify |
| `app/components/ui/` | shadcn facades + Tippy floating — **not Vuetify** |
| `app/components/AppActionButton.vue` | Primary CTA — see `action-buttons.mdc` |

## Component conventions

1. Do **not** add new `v-menu` — use `AppFloatingSurface`.
2. Do **not** use `v-btn` / `v-text-field` in new `app/components/ui/` code.
3. **`v-chip`** for contextual labels — `:ripple="false"` when non-interactive.
4. Primary CTAs → **`AppActionButton`**, not `v-btn color="primary"`.
5. Shell-only Vuetify tweaks → `vuetify-overrides.css`, not scattered scoped blocks.

## Examples

```vue
<!-- Shell: status chip -->
<v-chip variant="tonal" color="success" size="small" label :ripple="false">
  Ready
</v-chip>

<!-- UI layer: use AppButton, not v-btn -->
<AppButton variant="flat" class="bg-muted">Filter</AppButton>

<!-- Floating menu: AppFloatingSurface, not v-menu -->
<AppFloatingSurface v-model="open" location="bottom end">
  <template #trigger="{ props }">...</template>
  <template #content>...</template>
</AppFloatingSurface>
```

## MCP

Use the **Vuetify MCP** (`user-vuetify-mcp`) for version-specific shell component API when unsure about v4 props.

## Mobile overlays

Use `MobileBottomSheet` with `AdaptiveOverlay` for mobile-first sheets — not raw `v-dialog` for app-shell patterns.

## Common pitfalls

- Adding `v-menu` for new menus — use Tippy via `AppFloatingSurface`.
- Wrapping shadcn buttons with Vuetify in `app/components/ui/`.
- Duplicating menu CSS in SFCs instead of `floating-surfaces.css`.
