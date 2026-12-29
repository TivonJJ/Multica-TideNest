import test from "node:test";
import assert from "node:assert/strict";
import { landing } from "../public/entry.js";
const route = (path) => landing(new URL(path, "http://localhost"));

test("默认、旧大楼与成员链接直达海滨别墅，外部参数不能改变目标地址", () => {
  for (const url of [
    "/",
    "/index.html",
    "/#v=3d",
    "/?v=3d",
    "/#p=sede",
    "/?return=https://example.invalid",
  ])
    assert.equal(route(url), "/villa.html?view=house");
  assert.equal(route("/#v=3d&a=agent%231"), "/villa.html?view=house#agent%231");
  assert.equal(route("/#a=a"), "/villa.html?view=house#a");
});
test("保留看板、历史、日程和任务书签", () => {
  for (const link of [
    "v=work",
    "v=2d",
    "v=activity",
    "v=output",
    "v=history",
    "v=agenda",
    "s=weekly",
    "v=work&a=alex&item=issue%3A3",
  ])
    for (const prefix of ["/#", "/?"])
      assert.equal(route(prefix + link), "/dashboard.html#" + link);
});
