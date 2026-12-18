// Input. The canvas is drawn at a fixed logical size and stretched to the window, so every pointer
// event is mapped back into table coordinates before anyone looks at it. Keyboard and mouse are
// equal citizens: this file turns both into the same small set of intents the game loop reads.

/** Map a DOM event to the table's 1,280 by 800 coordinate space. */
export function toTable(canvas, event, view) {
  const box = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - box.left) / box.width) * view.w,
    y: ((event.clientY - box.top) / box.height) * view.h,
  };
}

/** The keys the game answers to, by intent. */
export const KEYMAP = {
  Enter: 'confirm',
  NumpadEnter: 'confirm',
  Space: 'endTurn',
  KeyE: 'endTurn',
  KeyX: 'cancel',
  Escape: 'escape',
  KeyR: 'rules',
  KeyM: 'mute',
  KeyN: 'newDuel',
  KeyA: 'laneLeft',
  ArrowLeft: 'laneLeft',
  KeyD: 'laneRight',
  ArrowRight: 'laneRight',
  KeyW: 'handPrev',
  ArrowUp: 'handPrev',
  KeyS: 'handNext',
  ArrowDown: 'handNext',
  Tab: 'cycleHand',
  KeyH: 'rules',
};

/** Digit keys pick a card from the hand directly. */
export function digitIndex(code) {
  const match = /^(?:Digit|Numpad)([1-8])$/.exec(code);
  return match ? Number(match[1]) - 1 : -1;
}

/**
 * Wire a canvas up to the game. `handlers` takes pointer moves, clicks and intents; the game loop
 * owns all the state, so this stays a thin translation layer.
 */
export function attachInput(canvas, view, handlers) {
  const move = (event) => {
    const point = toTable(canvas, event, view);
    handlers.pointer(point.x, point.y);
  };

  canvas.addEventListener('mousemove', move);
  canvas.addEventListener('mouseleave', () => handlers.pointer(-1, -1));
  canvas.addEventListener('mousedown', (event) => {
    if (event.button !== 0) return;
    const point = toTable(canvas, event, view);
    handlers.press(point.x, point.y);
  });
  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    handlers.intent('cancel');
  });

  window.addEventListener('keydown', (event) => {
    const digit = digitIndex(event.code);
    if (digit >= 0) {
      event.preventDefault();
      handlers.pick(digit);
      return;
    }
    const intent = KEYMAP[event.code];
    if (!intent) return;
    if (event.code === 'Tab' || event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
    handlers.intent(intent, event);
  });

  return () => {
    canvas.removeEventListener('mousemove', move);
  };
}
