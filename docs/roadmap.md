# Roadmap

What comes later: bugs to investigate, work that starts only when named, and future features. The working rules are in CLAUDE.md ("How we work").

## Bugs to investigate

- **Drag-to-reorder: a row gets stuck active.** The cause, the repro and two fixes are under "Findings" below.

## Later, start only when named

- **Switch drag-to-reorder to `react-native-reorderable-list`.** It also fixes the stuck row. Migration notes are under "Findings" below.

## Future features

None yet.

## Findings

Investigated, not fixed yet.

### Drag-to-reorder: a row gets stuck active

**Known bug (Nov 2026, not fixed): a row gets stuck active.** Sometimes, after some drags, a long-pressed
row stays highlighted and can't be dragged or tapped until the app reloads. The likely cause is in the
library, not in our code:
- `reset()` (clears the active index and the finger offset) only runs when the list *order* changes
  (`dataHasChanged` in `DraggableFlatList.tsx`).
- A drop that keeps the same order skips it, leaving the active index and a non-zero `touchTranslate`.
- The next long-press released without moving then counts as "moved", so `onDragEnd` never fires.
  The row stays `isActive`, and our `TouchableOpacity` is `disabled` while active, so taps do nothing.

Repro: drop a task back in its own spot a few times, then long-press another and release without
moving. Fix: the migration below, or patch the library to call `reset()` after every drop.
**Alternative to switch to:** `react-native-reorderable-list` (actively maintained, already
RN 0.88-safe, FlatList-based). It supports nicer ordering: drop indicator, add/remove layout
animations and custom cell animations. Migration notes:
`drag`/`isActive` come from `useReorderableDrag()`/`useIsActive()` (needs `shouldUpdateActiveItem`),
so `taskCard` becomes a real component. `onDragEnd({ data })` becomes `onReorder({ from, to })` +
`reorderItems()`. LabelList's `activationDistance={24}` has no direct prop, so check the `panGesture`
prop. Test Android issue #66 (offsets after mid-list inserts).
