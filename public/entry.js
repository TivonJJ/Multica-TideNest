// Keep old dashboard bookmarks usable without mounting the retired 3D office.
export const home = "/villa.html?view=house";
export function landing({ hash, search }) {
  const params = new URLSearchParams(hash.slice(1) || search.slice(1));
  const view = params.get("v");
  if (
    ["work", "activity", "history", "output", "agenda", "2d"].includes(view) ||
    (!view && (params.has("s") || (params.has("item") && !params.has("a"))))
  )
    return "/dashboard.html#" + params;
  const agent = params.get("a");
  return agent ? home + "#" + encodeURIComponent(agent) : home;
}
