---
"@mikuexe/annotator-react": patch
---

Fix the `alt+a` hotkey on macOS. Option+A composes the character `å`, so the previous comparison against `event.key` never matched and the annotator did not toggle. When Alt is held, the shortcut now reads the physical key code instead, and every other modifier still has to match exactly.
