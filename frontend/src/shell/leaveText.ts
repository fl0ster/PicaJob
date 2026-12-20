/** Leaves the text being edited, which saves it. */
export function leaveText() {
  const active = document.activeElement
  if (active instanceof HTMLElement && active.isContentEditable) active.blur()
}
