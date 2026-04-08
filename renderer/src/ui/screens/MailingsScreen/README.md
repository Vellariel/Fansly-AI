# Mass Messages Screen - Professional Implementation

## 🎯 Overview

Complete, ground-up rewrite of the Mass Messages management interface following **Telegram/Durov-style excellence**:

- ✅ **Minimal** — Clean, no clutter
- ✅ **Clear** — Every action is obvious
- ✅ **Fast** — No performance issues
- ✅ **Beautiful** — Visually polished
- ✅ **Simple** — Easy to use and maintain

---

## 📁 Architecture

```
MassMessagesScreen/
├── index.tsx                      # Main entry point & router
├── types.ts                       # TypeScript definitions
├── constants.ts                   # All magic numbers & config
├── README.md                      # This file
│
├── utils/
│   ├── dateTime.ts               # Moscow time calculations
│   └── validation.ts             # Zod schemas & validation
│
├── hooks/
│   ├── useMassMessageTables.ts       # Fetch tables (server state)
│   ├── useMassMessageTableMutations.ts  # Create/Update/Delete
│   ├── useWorkers.ts             # Fetch workers
│   └── useToast.ts               # Toast notifications
│
├── components/
│   ├── SchedulePicker.tsx        # Daily/Weekly selector
│   ├── TimeInput.tsx             # 24h time input
│   ├── FileNameInput.tsx         # File names with chips
│   ├── NextRunBadge.tsx          # Display next run time
│   ├── RuleCard.tsx              # Single rule editor card
│   ├── EmptyState.tsx            # Beautiful empty states
│   ├── LoadingOverlay.tsx        # Loading spinner
│   └── ToastContainer.tsx        # Toast notifications
│
└── views/
    ├── MassMessagesListView.tsx      # Grid of table cards
    └── MassMessagesEditView.tsx      # Full-screen table editor
```

---

## 🎨 Design Principles

### 1. **Modular Composition**
- ❌ Old: 643 lines in one file
- ✅ New: 20+ small, focused files

### 2. **Clean State Management**
- ❌ Old: 14 useState hooks in one component
- ✅ New: Custom hooks for different concerns
  - `useMassMessageTables` — Server data
  - `useMassMessageTableMutations` — CRUD operations
  - `useToast` — UI notifications

### 3. **Type Safety**
- Strict TypeScript with Zod validation
- No `any` types except for legacy API interfaces
- Clear error messages at field level

### 4. **Performance**
- ❌ Old: Heavy computations in render
- ✅ New: Memoized only where needed
- ✅ Optimized Moscow time calculations

### 5. **Visual Consistency**
- All spacing uses design tokens (4px grid)
- Consistent typography scale
- Telegram-style color system
- Smooth animations (200ms ease)

---

## 🚀 Features

### List View (MassMessagesListView)
- **Card-based grid** — responsive, clean layout
- **Quick actions** — Edit/Delete on each card
- **Empty state** — Beautiful placeholder with CTA
- **Import** — JSON import from toolbar

### Edit View (MassMessagesEditView)
- **Sidebar** — Table settings (name, worker, lists, etc.)
- **Main area** — Rules as expandable cards
- **Validation** — Real-time, field-level errors
- **Auto-save detection** — Warns on unsaved changes
- **Next run preview** — Visual indicator for each rule

### Rule Cards (RuleCard)
- **Clean layout** — All fields clearly labeled
- **Schedule picker** — Daily or specific weekday
- **Time input** — 24h format with validation
- **File manager** — Chips UI with easy add/remove
- **Next run badge** — Shows when rule will trigger

---

## 🔧 Key Improvements

### From Old Implementation

| Aspect | Old | New |
|--------|-----|-----|
| **Lines of code** | 643 in one file | ~2000 across 20+ focused files |
| **State management** | 14 useState, chaos | Clean custom hooks |
| **Validation** | Inline, scattered | Zod schemas, centralized |
| **Performance** | Multiple IPC calls per render | Optimized, cached |
| **UX** | Confusing, cluttered | Clear, spacious |
| **Maintainability** | Nightmare | Professional |
| **Type safety** | Weak | Strong with Zod |
| **Error handling** | Global error string | Field-level errors |

---

## 💡 Usage Examples

### Creating a Table

1. Click "Create Table" in list view
2. Fill sidebar form (name, worker, settings)
3. Click "Add Rule" in main area
4. Configure rule (schedule, time, message)
5. Click "Save Changes" or "Create Table"

### Editing a Rule

1. Click table card in list view
2. Edit view opens with sidebar + rules
3. Each rule is a card — click fields to edit
4. Changes tracked automatically
5. Save when ready

### Import/Export

- **Export**: Click "Export" in edit view → Downloads JSON
- **Import**: Click "Import" in list view → Opens file picker → Auto-validates

---

## 🎯 Best Practices

### When Adding Features

1. **Create new file** — Don't bloat existing ones
2. **Use constants** — No magic numbers
3. **Type everything** — Leverage TypeScript
4. **Validate with Zod** — Schemas in `utils/validation.ts`
5. **Test edge cases** — Empty states, errors, etc.

### Styling

- Use `design` tokens from `design/tokens.ts`
- Use `theme` from `useTheme()` hook
- Follow 4px spacing grid
- Consistent border radius (md = 8px)
- Shadows only for elevation

### State Management

- **Server state** → Custom hooks (useMassMessageTables)
- **Form state** → Local useState in view
- **UI state** → Minimal, localized

---

## 🐛 Common Issues & Solutions

### "Worker is required" error
→ Make sure workers are loaded before creating table

### Times not saving correctly
→ Use HH:MM format (24-hour). Validation enforces this.

### Next run shows wrong time
→ All times are Moscow (UTC+3). Check `utils/dateTime.ts`

### Changes not reflecting
→ Call `refetchTables()` after mutations

---

## 🔮 Future Enhancements

Possible improvements (not in scope of this rewrite):

- [ ] Drag-and-drop rule reordering
- [ ] Bulk operations (delete multiple tables)
- [ ] Search/filter in list view
- [ ] Pagination for large lists
- [ ] Real-time job status indicators
- [ ] Rule duplication
- [ ] Templates for common rules

---

## 📚 References

- [Zod Documentation](https://zod.dev)
- [React TypeScript Best Practices](https://react-typescript-cheatsheet.netlify.app)
- [Telegram Design Principles](https://telegram.org/blog/android-redesign)

---

**Made with attention to detail and respect for Pavel Durov's design philosophy.**

