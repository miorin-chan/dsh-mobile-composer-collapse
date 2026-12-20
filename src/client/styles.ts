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

[data-conversation-scroll][data-dsh-mcc-keyboard] {
  max-height: calc(100% - var(--dsh-mcc-keyboard-inset, 0px));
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
  transform-origin: 50% 100%;
  transition:
    opacity 180ms ease,
    transform ${TRANSITION_MS}ms cubic-bezier(0.22, 1, 0.36, 1),
    visibility 0s linear 0s;
}

[data-composer-seat][data-dsh-mcc-state='collapsed'] [data-composer-card] {
  opacity: 0;
  transform: translateY(6px) scale(0.96);
  visibility: hidden;
  pointer-events: none;
  transition:
    opacity 160ms ease,
    transform 220ms ease,
    visibility 0s linear 220ms;
}

.dsh-mcc-preview {
  box-sizing: border-box;
  position: absolute;
  z-index: 2;
  left: max(
    var(--dsh-composer-side-clearance, 16px),
    (100% - var(--dsh-composer-card-max-width, 100%)) / 2
  );
  right: max(
    var(--dsh-composer-side-clearance, 16px),
    (100% - var(--dsh-composer-card-max-width, 100%)) / 2
  );
  bottom: calc(var(--dsh-mcc-bottom, 38px) - 8px);
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 20px;
  --dsw-elevation-stroke-color: var(--dsw-alias-border-l2);
  background: var(--dsw-specific-input-major);
  box-shadow: var(--dsw-elevation-soft);
  color: var(--dsw-alias-label-primary);
  font-family: var(--dsw-font-family);
  font-size: var(--dsh-content-font-size, 14px);
  font-weight: 400;
  line-height: 20px;
  text-align: start;
  cursor: pointer;
  touch-action: manipulation;
  user-select: none;
  -webkit-appearance: none;
  appearance: none;
  -webkit-tap-highlight-color: transparent;
  transition:
    opacity 160ms ease,
    transform 220ms ease,
    visibility 0s linear 0s;
}

.dsh-mcc-preview-field {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  padding: 10px 12px 10px 14px;
  overflow: hidden;
}

.dsh-mcc-preview-placeholder {
  display: block;
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--dsw-alias-label-caption);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.dsh-mcc-preview-cue {
  flex: none;
  color: var(--dsw-alias-label-caption);
}

.dsh-mcc-preview:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid
    var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 2px;
}

[data-composer-seat][data-dsh-mcc-state='expanded'] .dsh-mcc-preview {
  opacity: 0;
  transform: translateY(4px) scale(0.98);
  visibility: hidden;
  pointer-events: none;
  transition:
    opacity 120ms ease,
    transform 160ms ease,
    visibility 0s linear 160ms;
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
  .dsh-mcc-preview {
    transition-duration: 0.01ms !important;
    transition-delay: 0s !important;
  }
}
`
