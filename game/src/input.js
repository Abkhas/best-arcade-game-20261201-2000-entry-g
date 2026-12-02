// SHADE RUNNER — keyboard and mouse, read every frame.
//
// Controls answer in the same frame they are pressed: the loop polls this
// object each tick instead of waiting for events to arrive. SPACE is the
// sun-dash (hold to charge, release to dash), Q splashes, C plants a cactus,
// X jettisons sand, P pauses, R restarts instantly, 1/2/3 pick a card.

export function createInput() {
  const keys = {
    left: false,
    right: false,
    dash: false, // held
    splash: false, // edge-triggered: true for one frame
    plant: false,
    jettison: false,
    pause: false,
    restart: false,
    pick: null, // 0, 1 or 2 on the decision screen, else null
  };
  const held = new Set();

  function down(code) {
    switch (code) {
      case 'ArrowLeft':
      case 'KeyA': keys.left = true; break;
      case 'ArrowRight':
      case 'KeyD': keys.right = true; break;
      case 'Space': keys.dash = true; break;
      case 'KeyQ': if (!held.has(code)) keys.splash = true; break;
      case 'KeyC': if (!held.has(code)) keys.plant = true; break;
      case 'KeyX': if (!held.has(code)) keys.jettison = true; break;
      case 'KeyP': if (!held.has(code)) keys.pause = true; break;
      case 'KeyR': if (!held.has(code)) keys.restart = true; break;
      case 'Digit1': keys.pick = 0; break;
      case 'Digit2': keys.pick = 1; break;
      case 'Digit3': keys.pick = 2; break;
      default: break;
    }
    held.add(code);
  }

  function up(code) {
    switch (code) {
      case 'ArrowLeft':
      case 'KeyA': keys.left = false; break;
      case 'ArrowRight':
      case 'KeyD': keys.right = false; break;
      case 'Space': keys.dash = false; break;
      default: break;
    }
    held.delete(code);
  }

  // Mouse: click the left half to ride left, the right half to ride right;
  // click a decision card to pick it. The canvas hands over its own rect.
  function clickAt(clientX, canvasWidth, onCard) {
    if (typeof onCard === 'function' && onCard(clientX)) return;
    if (clientX < canvasWidth / 2) keys.left = true;
    else keys.right = true;
    setTimeout(() => { keys.left = false; keys.right = false; }, 120);
  }

  // Edge-triggered keys are true for exactly one frame: the loop calls this
  // after it has read them.
  function endFrame() {
    keys.splash = false;
    keys.plant = false;
    keys.jettison = false;
    keys.pause = false;
    keys.restart = false;
    keys.pick = null;
  }

  return { keys, down, up, clickAt, endFrame };
}

// A headless stand-in for the Node simulation: the sim drives keys directly.
export function blankKeys() {
  return {
    left: false, right: false, dash: false, splash: false, plant: false,
    jettison: false, pause: false, restart: false, pick: null,
  };
}
