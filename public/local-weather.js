import { tr } from "./i18n.js";
export function period(hour) {
  return hour < 5 || hour >= 20
    ? "night"
    : hour < 8
      ? "dawn"
      : hour < 17
        ? "day"
        : "dusk";
}
export function condition(code) {
  if (!Number.isInteger(code)) return;
  if ([0, 1].includes(code)) return "clear";
  if ([2, 3, 45, 48].includes(code)) return "cloudy";
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code))
    return "rain";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "snow";
  if ([95, 96, 99].includes(code)) return "storm";
}
export function forecastURL({ latitude, longitude }) {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) throw Error();
  const params = new URLSearchParams({
    latitude: latitude.toFixed(1),
    longitude: longitude.toFixed(1),
    current: "weather_code",
  });
  return "https://api.open-meteo.com/v1/forecast?" + params;
}

export function followWeather() {
  const $ = (id) => document.getElementById(id);
  const weather = $("weather"),
    time = $("dayTime"),
    link = $("weatherSync"),
    hint = $("weatherHint");
  const swatch = $("skyLabel").parentElement;
  let generation = 0,
    request,
    timer,
    latest,
    stamp = 0;
  function paint() {
    const day =
      time.value === "auto" ? period(new Date().getHours()) : time.value;
    const sky = weather.value === "auto" ? (latest ?? "clear") : weather.value;
    swatch.dataset.day = day;
    swatch.dataset.sky = sky;
    $("skyLabel").textContent =
      time.querySelector('[value="' + day + '"]').text +
      " · " +
      weather.querySelector('[value="' + sky + '"]').text;
    weather.dataset.resolved = sky;
    weather.dispatchEvent(new Event("skyupdate"));
  }
  function cancel() {
    generation++;
    clearTimeout(timer);
    request?.abort();
    link.disabled = false;
  }
  async function refresh(prompt = false) {
    cancel();
    const token = generation;
    const auto = weather.value === "auto";
    $("localWeather").hidden = !auto;
    paint();
    if (!auto || document.hidden) return;
    if (!navigator.geolocation) {
      hint.textContent = tr("定位不可用，可手动选择天气。");
      link.hidden = true;
      return;
    }
    link.disabled = true;
    try {
      if (!prompt) {
        const access = await navigator.permissions
          ?.query({ name: "geolocation" })
          .catch(() => null);
        if (token !== generation) return;
        if (access?.state !== "granted") {
          hint.textContent =
            access?.state === "denied"
              ? tr("定位已关闭，请在浏览器中允许定位或手动选天气。")
              : tr("允许定位后可同步当地天气。");
          link.textContent = tr("允许定位");
          return;
        }
        if (latest && Date.now() - stamp < 15 * 60000) {
          timer = setTimeout(
            () => refresh(),
            15 * 60000 - (Date.now() - stamp),
          );
          return;
        }
      }
      hint.textContent = tr("正在获取当地天气…");
      const position = await new Promise((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: false,
          timeout: 9000,
          maximumAge: 900000,
        }),
      );
      if (token !== generation) return;
      request = new AbortController();
      timer = setTimeout(() => request.abort(), 8000);
      const res = await fetch(forecastURL(position.coords), {
        signal: request.signal,
        credentials: "omit",
        referrerPolicy: "no-referrer",
        redirect: "error",
        cache: "no-store",
      });
      if (!res.ok) throw Error();
      const value = condition((await res.json()).current?.weather_code);
      if (token !== generation) return;
      if (!value) throw Error();
      latest = value;
      stamp = Date.now();
      paint();
      hint.textContent =
        tr("已同步 · ") +
        new Date(stamp).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        });
      link.textContent = tr("刷新天气");
    } catch {
      if (token !== generation) return;
      hint.textContent = latest
        ? tr("同步失败，保留上次天气。")
        : tr("未取得天气，暂时显示晴天。");
      link.textContent = tr("重试");
    } finally {
      if (token === generation) {
        link.disabled = false;
        clearTimeout(timer);
        timer = setTimeout(() => refresh(), 15 * 60000);
      }
    }
  }
  link.onclick = () => refresh(true);
  time.addEventListener("change", paint);
  weather.addEventListener("change", () => refresh());
  document.addEventListener("visibilitychange", () =>
    document.hidden ? cancel() : refresh(),
  );
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) refresh();
  });
  setInterval(() => {
    if (time.value === "auto" && !document.hidden) paint();
  }, 60000);
  refresh();
}
