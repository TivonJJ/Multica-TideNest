import { test } from "node:test";
import assert from "node:assert/strict";
import { lookLock } from "../public/look-lock.js";

test("打开菜单借用指针，重复的解锁事件不会关闭菜单，Esc 后尊重手动释放", async (t) => {
  const dom = new EventTarget();
  const elements = { lockTip: {}, lookHint: {}, restoreLook: {} };
  dom.getElementById = (id) => elements[id];
  dom.querySelectorAll = () => [];
  dom.exitPointerLock = () => {
    dom.pointerLockElement = null;
  };
  const canvas = {
    focus() {},
    requestPointerLock() {
      dom.pointerLockElement = this;
    },
  };
  let menu = false,
    stopped = 0,
    reconcile;
  globalThis.document = dom;
  globalThis.MutationObserver = class {
    constructor(fn) {
      reconcile = fn;
    }
    observe() {}
  };
  const lock = lookLock(
    canvas,
    () => true,
    () => menu,
    () => stopped++,
  );
  t.after(() => {
    lock.clear();
    delete globalThis.document;
    delete globalThis.MutationObserver;
  });
  const change = () => dom.dispatchEvent(new Event("pointerlockchange"));
  await lock.request();
  menu = true;
  reconcile();
  change();
  change();
  assert.equal(stopped, 0);
  assert.equal(lock.locked(), false);
  menu = false;
  reconcile();
  assert.equal(lock.locked(), true);
  change();
  dom.exitPointerLock();
  change();
  assert.equal(stopped, 1);
  menu = true;
  reconcile();
  menu = false;
  reconcile();
  assert.equal(lock.locked(), false);
  await lock.request();
  change();
  assert.equal(lock.locked(), true);
});
