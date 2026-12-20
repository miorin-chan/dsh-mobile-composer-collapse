/** Duration of the composer's collapse and expand transitions. */
export const TRANSITION_MS = 260

/**
 * Every rule is scoped to the attributes set by ComposerCollapse. The selectors
 * rely on the host's stable composer hooks (`data-composer-seat`,
 * `data-composer-card`, `data-composer-dock`) and its public theme tokens.
 */
export const STYLES = `
[data-composer-seat][data-dsh-mcc-state] {
  min-height: calc(32px + var(--dsh-mcc-bottom, 38px));
  justify-content: flex-end;
}

[data-composer-seat][data-dsh-mcc-state='collapsed'] [data-dsh-mcc-stack] {
  gap: 0;
}

[data-dsh-mcc-collapsible] {
  transition:
    opacity 180ms ease,
    transform 220ms ease,
    visibility 0s linear 0s;
}

[data-composer-seat][data-dsh-mcc-state][data-dsh-mcc-clip] [data-dsh-mcc-collapsible] {
  overflow: hidden;
  max-height: var(--dsh-mcc-height, 400px);
  transition:
    max-height ${TRANSITION_MS}ms cubic-bezier(0.22, 1, 0.36, 1),
    opacity 180ms ease,
    transform ${TRANSITION_MS}ms cubic-bezier(0.22, 1, 0.36, 1),
    visibility 0s linear 0s;
}

[data-composer-seat][data-dsh-mcc-state='expanded']:not([data-dsh-mcc-clip]) [data-dsh-mcc-collapsible] {
  max-height: none;
  overflow: visible;
}

[data-composer-seat][data-dsh-mcc-state='collapsed'][data-dsh-mcc-clip] [data-dsh-mcc-collapsible] {
  max-height: 0;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition:
    max-height ${TRANSITION_MS}ms cubic-bezier(0.22, 1, 0.36, 1),
    opacity 180ms ease,
    transform 220ms ease,
    visibility 0s linear 220ms;
}

[data-composer-seat][data-dsh-mcc-state] [data-composer-card] {
  transform-origin: 24px calc(100% - 24px);
  transition:
    opacity 180ms ease,
    transform ${TRANSITION_MS}ms cubic-bezier(0.22, 1, 0.36, 1),
    visibility 0s linear 0s;
}

[data-composer-seat][data-dsh-mcc-state='collapsed'] [data-composer-card] {
  opacity: 0;
  transform: translateY(6px) scale(0.7);
  visibility: hidden;
  pointer-events: none;
  transition:
    opacity 160ms ease,
    transform 220ms ease,
    visibility 0s linear 220ms;
}

.dsh-mcc-button {
  position: absolute;
  z-index: 2;
  left: calc(
    max(
      var(--dsh-composer-side-clearance, 16px),
      (100% - var(--dsh-composer-card-max-width, 100%)) / 2
    ) + 2px
  );
  bottom: calc(var(--dsh-mcc-bottom, 38px) - 6px);
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: none;
  border-radius: 999px;
  corner-shape: round;
  background: transparent;
  cursor: pointer;
  touch-action: manipulation;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
  transition:
    opacity 150ms ease,
    transform 200ms ease,
    visibility 0s linear 0s;
}

.dsh-mcc-button-face {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 999px;
  corner-shape: round;
  background: var(--dsw-specific-selector);
  color: var(--dsw-alias-label-primary);
}

@media (hover: hover) {
  .dsh-mcc-button:hover .dsh-mcc-button-face {
    background: var(--dsw-alias-interactive-bg-hover-solid);
  }
}

.dsh-mcc-button:focus-visible {
  outline: none;
}

.dsh-mcc-button:focus-visible .dsh-mcc-button-face {
  outline: var(--dsw-focus-ring-width, 2px) solid
    var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 2px;
}

[data-composer-seat][data-dsh-mcc-state='expanded'] .dsh-mcc-button {
  opacity: 0;
  transform: scale(0.6);
  visibility: hidden;
  pointer-events: none;
  transition:
    opacity 120ms ease,
    transform 180ms ease,
    visibility 0s linear 180ms;
}

.dsh-mcc-mask {
  position: fixed;
  inset: 0;
  z-index: 8;
  background: transparent;
  pointer-events: none;
  -webkit-tap-highlight-color: transparent;
}

@media (prefers-reduced-motion: reduce) {
  [data-composer-seat][data-dsh-mcc-state] [data-dsh-mcc-collapsible],
  [data-composer-seat][data-dsh-mcc-state] [data-composer-card],
  .dsh-mcc-button {
    transition-duration: 0.01ms !important;
    transition-delay: 0s !important;
  }
}
`
