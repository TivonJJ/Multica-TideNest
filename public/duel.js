import { tr } from "./i18n.js";
// A local, telegraphed three-way counter game. The opponent has no agent API.
const choiceDuration = 3.2;
export const moves = [tr("快拳"), tr("抱摔"), tr("格挡")];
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
      if (state.phase === "choose" && !untimed && state.age >= choiceDuration)
        play(null);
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
  const timer = panel.querySelector("progress"),
    actions = panel.querySelector(".moves");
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
      if (code === "Space" || code === "Enter") match.start();
      else if (["KeyJ", "KeyK", "KeyL"].includes(code))
        match.play(["KeyJ", "KeyK", "KeyL"].indexOf(code));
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
      const pips = (n) => "●".repeat(n) + "○".repeat(3 - n);
      write(score, tr("我  ") + pips(a) + "　  " + pips(b) + "  " + name);
      const choosing = phase === "choose",
        result = phase === "result";
      const counter = (theirs + 2) % 3;
      let prompt;
      if (phase === "ready") prompt = tr("本地陪练 · 先得 3 分获胜");
      if (phase === "over") prompt = a > b ? tr("你赢啦！") : tr("对手获胜");
      if (choosing)
        prompt =
          tr("对手出") +
          moves[theirs] +
          tr("　用 ") +
          (counter + 1) +
          " " +
          moves[counter];
      if (result)
        prompt =
          (moves[mine] ?? tr("未出招")) +
          tr(" 对 ") +
          moves[theirs] +
          "　" +
          (point === 1 ? tr("你得分 +1") : point === -1 ? tr("对手得分 +1") : tr("平手"));
      write(status, prompt);
      timer.hidden = !choosing || untimed;
      timer.value = Math.max(0, 1 - age / choiceDuration);
      start.hidden = choosing || result;
      actions.hidden = !start.hidden;
      write(start, (phase === "over" ? tr("再来一局") : tr("开始 PK")) + tr("　空格"));
      choices.forEach((b, i) => {
        b.disabled = !choosing;
        b.classList.toggle("counter", choosing && counter === i);
        b.classList.toggle("picked", result && mine === i);
      });
      return match.state;
    },
  };
}
