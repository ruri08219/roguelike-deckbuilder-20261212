// Lanternfall — pointer input: mouse and touch share one path. The renderer
// publishes hitboxes each frame; a tap or click is matched against them
// (last drawn wins) and handed to the game's action handler. Keyboard lives
// in main.js, next to the state it drives.

/** Convert a pointer event to stage coordinates (1280x720 logical). */
export function stagePoint(event, canvas, stage) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * stage.width,
    y: ((event.clientY - rect.top) / rect.height) * stage.height,
  };
}

/** The topmost hitbox under a point, or null. */
export function hitAt(hitboxes, point) {
  for (let i = hitboxes.length - 1; i >= 0; i -= 1) {
    const box = hitboxes[i];
    if (point.x >= box.x && point.x <= box.x + box.w && point.y >= box.y && point.y <= box.y + box.h) return box;
  }
  return null;
}

/**
 * Wire pointer events on the canvas. getHitboxes() returns the latest frame's
 * boxes; onAction(box) receives taps; onHover(box|null) receives moves so
 * cards can lift under the pointer or finger.
 */
export function attachPointer(canvas, stage, getHitboxes, onAction, onHover) {
  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    const box = hitAt(getHitboxes(), stagePoint(event, canvas, stage));
    if (box) onAction(box);
  });
  canvas.addEventListener('pointermove', (event) => {
    onHover(hitAt(getHitboxes(), stagePoint(event, canvas, stage)));
  });
}
