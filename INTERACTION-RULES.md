# Export Extension — Interaction Rules

This document defines the interaction behavior for the export toolbar, per-message checkbox, and message selection system.

---

## Per-Message Checkbox

1. Every message (both user and assistant) has a **checkbox** injected inline with ChatGPT's native action icons (copy, thumbs up/down, edit, etc.).
2. There are no per-message export buttons — the only per-message control is the selection checkbox.
3. Export actions are performed via the toolbar buttons in the header.

## Normal Mode (Selection OFF)

4. Per-message checkboxes are **empty** (unchecked).
5. Clicking any top toolbar export button (Google Docs, PDF, Markdown) exports the **entire conversation** (all messages).
6. The toolbar counter badge is hidden.
7. The toolbar checkmark button is in its OFF state.

## Entering Selection Mode

8. Selection mode activates when the user clicks **any message's empty checkbox**.
9. Selection mode also activates when the user clicks the **toolbar checkmark button**.
10. When entering via a message checkbox, that message becomes the first selected message.

## Selection Mode (Selection ON)

11. Clicking **anywhere on a message area** toggles that message's selection.
12. Selected messages show a **green checkmark** in their checkbox.
13. Unselected messages show an **empty checkbox**.
14. The toolbar counter badge displays the count of selected messages, e.g. "(6)".
15. The toolbar export buttons (Google Docs, PDF, Markdown) export **only the selected messages**.
16. Selections **persist** after an export — the user can perform multiple export actions on the same selection.

## Exiting Selection Mode

17. If the user deselects all messages individually (count reaches 0), selection mode automatically reverts to OFF.
18. The user can also click the **toolbar checkmark button** to explicitly toggle OFF selection mode.
19. When selection mode turns OFF: all selections are cleared, counter badge hides, system returns to Normal Mode.
