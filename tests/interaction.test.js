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
