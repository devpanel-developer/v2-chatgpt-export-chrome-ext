# Export Extension — Interaction Rules

This document defines the interaction behavior for the export toolbar, per-message action buttons, and message selection system.

---

## Per-Message Action Row

1. Every message (both user and assistant) always displays a right-aligned action row below the message content.
2. The action row contains: **Google Docs button | PDF button | Markdown button | Checkbox**.
3. There is no blue checkbox on the left side of messages — the only selection control is the checkbox in the per-message action row.

## Normal Mode (Selection OFF)

4. Per-message export buttons are **active** — clicking one immediately exports that single message.
5. Per-message checkboxes are **empty** (unchecked).
6. Clicking any top toolbar export button (Google Docs, PDF, Markdown) exports the **entire conversation** (all messages).
7. The toolbar counter badge is hidden.
8. The toolbar checkmark button is in its OFF state.

## Entering Selection Mode

9. Selection mode activates when the user clicks **any message's empty checkbox**.
10. Selection mode also activates when the user clicks the **toolbar checkmark button**.
11. When entering via a message checkbox, that message becomes the first selected message.

## Selection Mode (Selection ON)

12. All per-message export buttons become **disabled/deactivated** across all messages.
13. Clicking **anywhere on a message area** toggles that message's selection.
14. Selected messages show a **green checkmark** in their checkbox.
15. Unselected messages show an **empty checkbox**.
16. The toolbar counter badge displays the count of selected messages, e.g. "(6)".
17. The toolbar export buttons (Google Docs, PDF, Markdown) export **only the selected messages**.
18. Selections **persist** after an export — the user can perform multiple export actions on the same selection.

## Exiting Selection Mode

19. If the user deselects all messages individually (count reaches 0), selection mode automatically reverts to OFF.
20. The user can also click the **toolbar checkmark button** to explicitly toggle OFF selection mode.
21. When selection mode turns OFF: all selections are cleared, per-message export buttons reactivate, counter badge hides, system returns to Normal Mode.
