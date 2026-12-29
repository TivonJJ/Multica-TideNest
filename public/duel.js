// A local, telegraphed three-way counter game. The opponent has no agent API.
export const moves = ["快拳", "抱摔", "格挡"];
export function duel(random = Math.random, untimed = false) {
  const state = {
    phase: "ready",
    age: 0,
    score: [0, 0],
    mine: null,
    theirs: null,
    point: 0,
  };
  function round() {
    Object.assign(state, {
      phase: "choose",
      age: 0,
      mine: null,
      theirs: Math.floor(random() * 3),
      point: 0,
    });
  }
  function play(move) {
    if (state.phase !== "choose" || (move !== null && !moves[move])) return;
    const point =
      move === null
        ? -1
        : move === state.theirs
          ? 0
          : (move + 1) % 3 === state.theirs
            ? 1
            : -1;
    if (point) state.score[point > 0 ? 0 : 1]++;
    Object.assign(state, { mine: move, point, phase: "result", age: 0 });
  }
  return {
    state,
    start() {
      if (!["ready", "over"].includes(state.phase)) return;
      state.score = [0, 0];
      round();
    },
    play,
    tick(dt) {
      state.age += dt;
      if (state.phase === "choose" && !untimed && state.age >= 2.4) play(null);
      else if (state.phase === "result" && state.age >= 1.85) {
        if (state.score.includes(3)) state.phase = "over";
        else round();
      }
    },
  };
}
export function duelPanel(panel, exit) {
  const score = panel.querySelector("strong"),
    status = panel.querySelector("span"),
    start = panel.querySelector("[data-start]"),
    choices = [...panel.querySelectorAll("[data-move]")];
  let match, name, untimed;
  panel.querySelector("[data-exit]").onclick = exit;
  start.onclick = () => match?.start();
  choices.forEach((b, i) => (b.onclick = () => match?.play(i)));
  function write(node, value) {
    if (node.textContent !== value) node.textContent = value;
  }
  return {
    open(opponent, reduce) {
      name = opponent;
      untimed = reduce;
      match = duel(Math.random, reduce);
      panel.hidden = false;
    },
    close() {
      panel.hidden = true;
      match = null;
    },
    key(code) {
      if (!match) return false;
      if (code === "Space") match.start();
      else if (/^Digit[123]$/.test(code)) match.play(Number(code.at(-1)) - 1);
      else return false;
      return true;
    },
    update(dt) {
      match.tick(dt);
      const {
        phase,
        point,
        mine,
        theirs,
        age,
        score: [a, b],
      } = match.state;
      write(score, "我　" + a + " ∶ " + b + "　" + name + " · 本地模拟");
      const prompt =
        phase === "ready"
          ? "先得 3 分获胜"
          : phase === "over"
            ? a > b
              ? "你赢啦！"
              : "对手获胜"
            : phase === "choose"
              ? "对手准备" +
                moves[theirs] +
                (untimed ? "" : "　" + (2.4 - age).toFixed(1) + " 秒")
              : (moves[mine] ?? "未出招") +
                " 对 " +
                moves[theirs] +
                "　" +
                (point === 1 ? "你得分" : point === -1 ? "对手得分" : "平手");
      write(status, prompt);
      start.hidden = phase === "choose" || phase === "result";
      write(start, phase === "over" ? "再来一局" : "开始 PK");
      for (const b of choices) b.disabled = phase !== "choose";
      return match.state;
    },
  };
}
