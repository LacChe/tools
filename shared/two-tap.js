// Two-tap confirmation, used by the delete buttons: the first tap arms, a second tap within `ms` confirms.
// Pure apart from the timer; the caller changes the button text in onArm / onDisarm.
export const twoTap = ({ ms = 4000, onArm, onDisarm } = {}) => {
  let timer = null;
  const reset = () => { clearTimeout(timer); timer = null; onDisarm?.(); };
  // Returns true when this tap confirms (and disarms); false when it only armed.
  const tap = () => {
    if (timer === null) { timer = setTimeout(reset, ms); onArm?.(); return false; }
    reset();
    return true;
  };
  return { tap, reset, isArmed: () => timer !== null };
};
