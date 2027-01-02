const test = require("node:test");
const assert = require("node:assert/strict");

// 実際のCanvasを使わず、Pointerイベントを模擬するテスト用Canvas
function createPointerHarness() {
  const listeners = {};
  const capturedPointers = new Set();

  return {
    addEventListener(type, callback) {
      listeners[type] ??= [];
      listeners[type].push(callback);
    },

    setPointerCapture(pointerId) {
      capturedPointers.add(pointerId);
    },

    dispatch(type, event) {
      for (const callback of listeners[type] || []) {
        callback(event);
      }
    },

    listenerCount(type) {
      return (listeners[type] || []).length;
    },

    hasCapture(pointerId) {
      return capturedPointers.has(pointerId);
    }
  };
}

test("Pointerイベントを登録・発火できる", () => {
  const canvas = createPointerHarness();
  let called = false;

  canvas.addEventListener("pointerdown", () => {
    called = true;
  });

  canvas.dispatch("pointerdown", {
    pointerId: 1,
    clientX: 100,
    clientY: 100
  });

  assert.equal(called, true);
  assert.equal(canvas.listenerCount("pointerdown"), 1);
});

test("複数のPointerイベントを個別に管理できる", () => {
  const canvas = createPointerHarness();

  canvas.addEventListener("pointerdown", () => {});
  canvas.addEventListener("pointermove", () => {});
  canvas.addEventListener("pointerup", () => {});
  canvas.addEventListener("pointercancel", () => {});

  assert.equal(canvas.listenerCount("pointerdown"), 1);
  assert.equal(canvas.listenerCount("pointermove"), 1);
  assert.equal(canvas.listenerCount("pointerup"), 1);
  assert.equal(canvas.listenerCount("pointercancel"), 1);
});

test("複数の指のPointer IDを区別できる", () => {
  const canvas = createPointerHarness();

  canvas.setPointerCapture(1);
  canvas.setPointerCapture(2);

  assert.equal(canvas.hasCapture(1), true);
  assert.equal(canvas.hasCapture(2), true);
  assert.equal(canvas.hasCapture(3), false);
});
// Pointer操作の状態管理テスト用コントローラー

function createGestureController(threshold = 8) {
  const pointers = new Map();

  let mode = "idle";
  let suppressTap = false;
  let selectedCount = 0;

  let scale = 1;
  let initialDistance = 0;
  let initialScale = 1;

  const clamp = (value, min, max) =>
    Math.min(max, Math.max(min, value));

  const distance = (a, b) =>
    Math.hypot(a.x - b.x, a.y - b.y);

  return {
    pointerDown(id, x = 0, y = 0) {
      if (pointers.size === 0) {
        suppressTap = false;
      }

      pointers.set(id, {
        startX: x,
        startY: y,
        x,
        y,
        moved: false
      });

      if (pointers.size >= 2) {
        mode = "multi";
        suppressTap = true;

        const pair = [...pointers.values()].slice(0, 2);
        initialDistance = distance(pair[0], pair[1]);
        initialScale = scale;
      } else {
        mode = "single";
      }
    },

    pointerMove(id, x, y) {
      const pointer = pointers.get(id);
      if (!pointer) return;

      pointer.x = x;
      pointer.y = y;

      const dx = x - pointer.startX;
      const dy = y - pointer.startY;

      if (Math.hypot(dx, dy) > threshold) {
        pointer.moved = true;
      }

      if (pointers.size >= 2 && initialDistance > 0) {
        const pair = [...pointers.values()].slice(0, 2);
        const currentDistance = distance(pair[0], pair[1]);

        scale = clamp(
          initialScale * currentDistance / initialDistance,
          0.5,
          3
        );
      }
    },

    pointerUp(id) {
      const pointer = pointers.get(id);
      if (!pointer) return;

      pointers.delete(id);

      if (suppressTap) {
        if (pointers.size === 0) {
          mode = "idle";
          suppressTap = false;
          initialDistance = 0;
        } else {
          mode = "multi-ending";
        }
        return;
      }

      if (pointers.size === 0) {
        if (!pointer.moved) selectedCount++;
        mode = "idle";
      }
    },

    getState() {
      return {
        mode,
        pointerCount: pointers.size,
        suppressTap,
        selectedCount,
        scale
      };
    }
  };
}

test("1本指の操作はsingle状態になる", () => {
  const gesture = createGestureController();

  gesture.pointerDown(1);

  assert.equal(gesture.getState().mode, "single");
  assert.equal(gesture.getState().pointerCount, 1);
});

test("2本指になるとmulti状態になりタップ選択を抑制する", () => {
  const gesture = createGestureController();

  gesture.pointerDown(1);
  gesture.pointerDown(2);

  assert.equal(gesture.getState().mode, "multi");
  assert.equal(gesture.getState().pointerCount, 2);
  assert.equal(gesture.getState().suppressTap, true);
});

test("2本指操作後に1本残っても区画選択しない", () => {
  const gesture = createGestureController();

  gesture.pointerDown(1);
  gesture.pointerDown(2);
  gesture.pointerUp(2);
  gesture.pointerUp(1);

  assert.equal(gesture.getState().selectedCount, 0);
  assert.equal(gesture.getState().mode, "idle");
});

test("全ての指を離した後は通常のタップ選択に戻る", () => {
  const gesture = createGestureController();

  gesture.pointerDown(1);
  gesture.pointerDown(2);
  gesture.pointerUp(2);
  gesture.pointerUp(1);

  gesture.pointerDown(3);
  gesture.pointerUp(3);

  assert.equal(gesture.getState().selectedCount, 1);
  assert.equal(gesture.getState().mode, "idle");
});
test("短いタップで区画を1回選択する", () => {
  const gesture = createGestureController();

  gesture.pointerDown(1, 100, 100);
  gesture.pointerUp(1);

  assert.equal(gesture.getState().selectedCount, 1);
});

test("8pxを超える移動では区画を選択しない", () => {
  const gesture = createGestureController();

  gesture.pointerDown(1, 100, 100);
  gesture.pointerMove(1, 120, 100);
  gesture.pointerUp(1);

  assert.equal(gesture.getState().selectedCount, 0);
});

test("8px以内の小さな指のブレはタップとして扱う", () => {
  const gesture = createGestureController();

  gesture.pointerDown(1, 100, 100);
  gesture.pointerMove(1, 105, 103);
  gesture.pointerUp(1);

  assert.equal(gesture.getState().selectedCount, 1);
});


test("2本指を広げると拡大する", () => {
  const gesture = createGestureController();

  gesture.pointerDown(1, 100, 100);
  gesture.pointerDown(2, 200, 100);

  gesture.pointerMove(2, 250, 100);

  assert.ok(gesture.getState().scale > 1);
});

test("2本指を狭めると縮小する", () => {
  const gesture = createGestureController();

  gesture.pointerDown(1, 100, 100);
  gesture.pointerDown(2, 200, 100);

  gesture.pointerMove(2, 150, 100);

  assert.ok(gesture.getState().scale < 1);
});

test("拡大率は0.5倍から3倍の範囲に制限される", () => {
  const gesture = createGestureController();

  gesture.pointerDown(1, 100, 100);
  gesture.pointerDown(2, 200, 100);

  gesture.pointerMove(2, 1000, 100);

  assert.equal(gesture.getState().scale, 3);
});
