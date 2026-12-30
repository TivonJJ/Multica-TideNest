import test from "node:test";
import assert from "node:assert/strict";
import { period, condition, forecastURL } from "../public/local-weather.js";
test("设备时钟覆盖晨昼暮夜四个时段", () => {
  assert.deepEqual([0, 5, 8, 17, 20, 23].map(period), [
    "night",
    "dawn",
    "day",
    "dusk",
    "night",
    "night",
  ]);
});
test("天气码区分云雪雨，定位只保留一位小数", () => {
  assert.deepEqual([0, 2, 45, 63, 77, 82, 86, 99, null].map(condition), [
    "clear",
    "cloudy",
    "cloudy",
    "rain",
    "snow",
    "rain",
    "snow",
    "storm",
    undefined,
  ]);
  assert.equal(
    forecastURL({ latitude: 34.567, longitude: -123.456 }),
    "https://api.open-meteo.com/v1/forecast?latitude=34.6&longitude=-123.5&current=weather_code",
  );
});
