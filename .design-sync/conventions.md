# Building with the DAE Fleet design system

This is the component library behind the DAE fleet-management dashboard — fuel cards,
vehicles, drivers, transactions. Content in designs should look like that domain
(Malaysian plates, `RM` amounts, litres, station names), not lorem ipsum.

## Wrapping — required, or half the library renders empty

Nine components read translations from `next-intl` and throw or render blank outside
a provider: `StatusBadge`, `RoleBadge`, `EmptyState`, `TopBar`, `SidebarNav`,
`LanguageSwitcher`, `BrandingEditor`, plus anything composing them (`DataTable` uses
`EmptyState`). The bundle ships a ready-made wrapper — **wrap the whole design in it**:

```jsx
const { PreviewProvider, KPICard } = window.FleetDashboard;

<PreviewProvider>
  <div className="min-h-screen bg-background text-foreground p-6">
    <KPICard label="Fuel spend MTD" value="RM 48,320" change={12.4} trend="up" />
  </div>
</PreviewProvider>
```

`PreviewProvider` supplies English messages, `next-themes`, and a stub route context.
Two extras when you need them: `Tooltip` must sit inside `TooltipProvider`, and
`SidebarNav`'s active item comes from `PreviewRouteProvider pathname="/fleet/vehicles"`.

**Light is the default.** For the product's dark navy look, put `class="dark"` on a
wrapping element — every token below flips automatically.

## Styling idiom: Tailwind v4 utilities over CSS-variable tokens

Style layout and your own glue with Tailwind utility classes. Never hand-write hex
colours — use the semantic token utilities so light/dark both work:

| Family | Use these |
|---|---|
| Surfaces | `bg-background`, `bg-card`, `bg-popover`, `bg-muted`, `bg-sidebar` |
| Text | `text-foreground`, `text-muted-foreground`, `text-primary`, `text-card-foreground` |
| Accents | `bg-primary` + `text-primary-foreground`, `bg-secondary`, `bg-accent`, `bg-destructive` |
| Lines | `border-border`, `border-input`, `ring-ring` |
| Charts | `bg-chart-1` … `bg-chart-5` |
| Radius | `rounded-md`, `rounded-lg`, `rounded-xl`, `rounded-2xl` |
| Shadow | `shadow-card`, `shadow-card-hover`, `shadow-elevated` (blue-tinted, brand-specific) |

Raw brand variables exist for cases the semantic tokens don't cover — reference them
as `var(--dae-nav)` (the sidebar navy), `var(--dae-blue-900)`, `var(--dae-blue-400)`,
`var(--dae-yellow)`, and the signal colours `var(--fleet-success)`,
`var(--fleet-warning)`, `var(--fleet-danger)`, `var(--fleet-muted)`.

Four project utility classes carry the house style — prefer them over rebuilding the
look: **`.fleet-card`** (the standard panel: rounded-xl, bordered, padded, brand
shadow), **`.section-header`** + **`.section-header-title`** (the uppercase group
heading), **`.font-display`** and **`.font-body`**. Numbers use `tabular-nums`.

Type is Inter, mono is JetBrains Mono (`font-sans` / `font-mono`).

## Composition rules

Compound components are flat exports, not dotted: `Card` + `CardHeader`, `CardTitle`,
`CardDescription`, `CardAction`, `CardContent`, `CardFooter`; `Table` + `TableHeader`,
`TableBody`, `TableRow`, `TableHead`, `TableCell`, `TableFooter`, `TableCaption`;
likewise for `Dialog*`, `Sheet*`, `Select*`, `DropdownMenu*`, `Avatar*`, `Tooltip*`.

Prefer the pattern components over rebuilding them: `KPICard` for a metric tile,
`DataTable` for any sortable list, `StatusBadge` for vehicle/transaction state,
`AlertBanner` for page-level messages, `EmptyState` for zero results.

`Button` and `Badge` retarget their element via `render` rather than `asChild`:
`<Button render={<a href="/fleet/vehicles" />}>View vehicles</Button>`.

## Where the truth lives

Read `_ds/<folder>/styles.css` (and the `_ds_bundle.css` it imports) for the full token
and utility vocabulary, and `components/<group>/<Name>/<Name>.prompt.md` for a
component's real props and worked examples before using it. Groups: **primitives**
(13 shadcn/base-ui building blocks), **shared** (9 fleet patterns), **layout** (4 pieces
of app chrome).

One caveat worth knowing: the stylesheet is compiled ahead of time from a fixed
utility safelist. It is broad, but an exotic arbitrary value (`p-[13px]`,
`grid-cols-[1fr_320px]`) may not resolve — reach for a standard scale step instead.
