"use strict";
const $ = (id) => document.getElementById(id),
  stage = $("stage"),
  D = window.Device;
const esc = (s) =>
  String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
const apps = JSON.parse(D.list()).sort((a, b) =>
  a.name.localeCompare(b.name, "ru"),
);
const config = JSON.parse(localStorage.getItem("harrier") || "null") || {
  dock: ["home", "nav", "music", "phone", "apps", "settings"],
  cards: ["trip", "tpms", "battery", "music"],
  card: "trip",
  links: {},
};
const save = () => localStorage.setItem("harrier", JSON.stringify(config));
const names = {
  trip: "Поездка",
  tpms: "Давление в шинах",
  battery: "Батарея гибрида",
  music: "Музыка",
  home: "Домой",
  apps: "Приложения",
  nav: "Навигация",
  phone: "Телефон",
  settings: "Настройки",
};
const icon = {
  home: "M2 11L12 2 22 11V22H15V15H9V22H2Z",
  nav: "M2 11L22 2 13 22 11 13Z",
  music: "M9 5L21 2V17A3.5 3 0 1 1 19 14V6L11 8V20A3.5 3 0 1 1 9 17Z",
  phone: "M5 2L9 7 7 10Q9 15 14 17L17 15 22 19Q20 24 15 22Q4 18 2 7Q1 3 5 2",
  settings:
    "M10 1H14L15 4 17 5 20 4 22 8 20 10V14L22 16 20 20 17 19 15 20 14 23H10L9 20 7 19 4 20 2 16 4 14V10L2 8 4 4 7 5 9 4Z M12 6A6 6 0 1 0 12 18A6 6 0 1 0 12 6 M12 9A3 3 0 1 0 12 15A3 3 0 1 0 12 9",
  apps: Array.from(
    { length: 9 },
    (_, i) =>
      "M" +
      (2 + (i % 3) * 8) +
      " " +
      (4 + Math.floor(i / 3) * 8) +
      "a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
  ).join(" "),
};
let view = "home",
  page = 0,
  pick = "",
  origin = "home",
  active = "home",
  timer,
  held = false,
  down,
  cache = {},
  lastCard = "";
const app = (id) => apps.find((a) => a.id === id);
const label = (id) => names[id] || (app(id) || {}).name || "Недоступно";
const btn = (a, t, c = "") =>
  '<button class="' + c + '" data-a="' + esc(a) + '">' + t + "</button>";
const row = (title, right) =>
  '<div class="row list"><div>' +
  title +
  '</div><div class="controls">' +
  right +
  "</div></div>";
const title = (t, back = "settings") =>
  '<div class="row"><h2>' + esc(t) + "</h2>" + btn(back, "Назад") + "</div>";
function dock() {
  let n = config.dock.length,
    idx = config.dock.indexOf(active);
  let lens = $("lens");
  if (!lens) {
    lens = document.createElement("div");
    lens.id = "lens";
    $("dock").appendChild(lens);
  }
  while (lens.nextSibling) lens.nextSibling.remove();
  lens.style.width = 93.6 / n + "vw";
  lens.style.left = 1 + (Math.max(0, idx) * 93.6) / n + "vw";
  lens.style.opacity = idx < 0 ? 0 : 1;
  config.dock.forEach((k) =>
    $("dock").insertAdjacentHTML(
      "beforeend",
      btn(
        "dock:" + k,
        icon[k]
          ? '<svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="' +
              icon[k] +
              '"/></svg>'
          : '<span class="cut">' + esc(label(k)) + "</span>",
      ),
    ),
  );
}
function dots(n, idx, action) {
  return Array.from({ length: n }, (_, i) =>
    btn(action + ":" + i, '<i class="' + (idx === i ? "on" : "") + '"></i>'),
  ).join("");
}
function drawCard() {
  if (view !== "home") return;
  let k = config.card,
    html = "";
  if (k === "trip") {
    let g = JSON.parse(D.trip());
    html =
      '<div class="speed">' +
      (g.speed == null ? "—" : g.speed) +
      '<small style="display:inline"> км/ч</small></div>';
    html +=
      g.km == null
        ? D.enabled()
          ? "<small>Ожидание GPS</small>"
          : btn("gps", "Включить GPS")
        : '<div class="line"><div><small>За поездку</small>' +
          g.km.toFixed(1).replace(".", ",") +
          " км</div><div><small>В пути</small>" +
          g.min +
          " мин</div></div>";
  } else if (k === "music") {
    let m = JSON.parse(D.track());
    let source = apps.find((a) => a.id.split("/")[0] === m.pkg);
    html =
      "<small>" +
      esc(source ? source.name : "Музыка") +
      '</small><h3 class="cut">' +
      esc(m.title || (m.pkg ? "Воспроизведение" : "Нет активного плеера")) +
      '</h3><small class="cut">' +
      esc(m.artist) +
      "</small>";
    html += m.pkg
      ? '<div class="controls">' +
        btn("ctrl:prev", "⏮") +
        btn(m.playing ? "ctrl:pause" : "ctrl:play", m.playing ? "Ⅱ" : "▶") +
        btn("ctrl:next", "⏭") +
        "</div>"
      : btn(
          m.access ? "apps" : "access",
          m.access ? "Открыть приложения" : "Настроить доступ",
        );
  } else {
    let linked = app(config.links[k]);
    html =
      '<small class="blue">' +
      (k === "tpms" ? "TPMS" : "HYBRID") +
      "</small><h3>" +
      names[k] +
      "</h3><small>Нет данных в Harrier OS</small><br>" +
      btn("link:" + k, linked ? "Открыть TEYES" : "Выбрать приложение");
  }
  if (lastCard !== html) {
    $("card").innerHTML = html;
    lastCard = html;
  }
}
function screen(v) {
  view = v;
  active = v === "home" ? "home" : v === "apps" ? "apps" : "settings";
  stage.className = v === "home" ? "home" : "";
  stage.scrollTop = 0;
  if (v === "home") {
    stage.innerHTML =
      '<div class="car"></div><div class="panel"><div class="brand">HARRIER<small class="blue">HYBRID</small></div><div id="card"></div><div class="dots">' +
      dots(config.cards.length, config.cards.indexOf(config.card), "card") +
      "</div></div>";
    lastCard = "";
    drawCard();
  } else if (v === "apps" || v === "pick") {
    let count = Math.max(1, Math.ceil(apps.length / 10));
    page = Math.max(0, Math.min(count - 1, page));
    let grid = apps
      .slice(page * 10, page * 10 + 10)
      .map((a) => {
        let src = cache[a.id] || (cache[a.id] = D.icon(a.id));
        return btn(
          "app:" + a.id,
          (src
            ? '<img src="' + src + '">'
            : '<div class="badge">' + esc(a.name[0]) + "</div>") +
            "<span>" +
            esc(a.name) +
            "</span>",
          "tile",
        );
      })
      .join("");
    stage.innerHTML =
      title(
        v === "apps"
          ? "Приложения"
          : pick === "add"
            ? "Добавить в док"
            : names[pick],
        v === "apps" ? "home" : origin,
      ) +
      '<div class="grid">' +
      grid +
      '</div><div class="pages">' +
      btn("prev", "‹") +
      "&nbsp; " +
      (page + 1) +
      " / " +
      count +
      " &nbsp;" +
      btn("next", "›") +
      "</div>";
  } else if (v === "settings") {
    stage.innerHTML =
      title("Настройки", "home") +
      row("Главный экран", btn("cards", "Карточки")) +
      row("Панель приложений", btn("edit", "Настроить док")) +
      ["nav", "phone", "tpms", "battery"]
        .map((k) =>
          row(
            names[k] +
              "<small>" +
              esc((app(config.links[k]) || {}).name || "Не выбрано") +
              "</small>",
            btn("pick:" + k, "Выбрать"),
          ),
        )
        .join("") +
      row(
        "GPS во время работы Harrier OS",
        btn("gps", D.enabled() ? "Отключить" : "Включить"),
      ) +
      row("Управление музыкой", btn("access", "Доступ")) +
      row("Harrier OS 0.1.0", btn("info", "Диагностика")) +
      row("Android", btn("system", "Настройки Android") + btn("exit", "Выйти"));
  } else if (v === "cards" || v === "edit") {
    let cards = v === "cards",
      items = cards ? config.cards : config.dock;
    let available = (
      cards ? ["trip", "tpms", "battery", "music"] : ["nav", "music", "phone"]
    ).filter((k) => !items.includes(k));
    stage.innerHTML =
      title(cards ? "Карточки" : "Настроить док") +
      items
        .map((k, i) =>
          row(
            esc(label(k)),
            (i ? btn("left:" + i, "←") : "") +
              (i < items.length - 1 ? btn("right:" + i, "→") : "") +
              ((
                cards
                  ? items.length > 1
                  : !["home", "apps", "settings"].includes(k)
              )
                ? btn("remove:" + i, "Убрать")
                : ""),
          ),
        )
        .join("") +
      (cards || items.length < 8
        ? available
            .map((k) => row(names[k], btn("add:" + k, "Добавить")))
            .join("") + (cards ? "" : btn("pick:add", "+ Приложение"))
        : "");
  } else if (v === "info") {
    let matches = apps.filter((a) =>
      /teyes|tpms|hybrid|canbus|syu|fyt|carinfo|давлен|шин|автомоб|гибрид|машин/i.test(
        a.id + a.name,
      ),
    );
    stage.innerHTML =
      title("Диагностика") +
      "<h3>" +
      esc(D.info()) +
      "</h3><small>Приложения TEYES и автомобиля · по названию</small>" +
      (matches.length
        ? matches
            .map((a) =>
              row(
                esc(a.name) + "<small>" + esc(a.id) + "</small>",
                btn("app:" + a.id, "Открыть"),
              ),
            )
            .join("")
        : "<p>Совпадений нет</p>") +
      "<details><summary>Все приложения (" +
      apps.length +
      ")</summary>" +
      apps
        .map(
          (a) => "<p>" + esc(a.name) + "<small>" + esc(a.id) + "</small></p>",
        )
        .join("") +
      "</details>";
  } else if (v === "access") {
    stage.innerHTML =
      title("Управление музыкой", origin) +
      "<p>Для управления плеером Android запрашивает доступ ко всем уведомлениям. Harrier OS использует только медиасессии. Тексты уведомлений не сохраняются.</p>" +
      btn("grant", "Открыть настройки доступа");
  }
  dock();
}
function choose(k) {
  origin = view;
  pick = k;
  page = 0;
  screen("pick");
}
function card(i) {
  config.card = config.cards[(i + config.cards.length) % config.cards.length];
  save();
  screen("home");
}
function run(a) {
  let pos = a.indexOf(":"),
    op = pos < 0 ? a : a.slice(0, pos),
    k = a.slice(pos + 1),
    i = Number(k);
  let items = view === "cards" ? config.cards : config.dock;
  switch (op) {
    case "dock":
      if (k === "music") {
        if (!config.cards.includes(k)) config.cards.push(k);
        card(config.cards.indexOf(k));
        active = "music";
        dock();
        return;
      }
      if (k === "nav" || k === "phone") return run("link:" + k);
      if (app(k)) return D.launch(k);
      if (["home", "apps", "settings"].includes(k)) {
        page = 0;
        screen(k);
      } else screen("edit");
      return;
    case "link":
      return app(config.links[k]) ? D.launch(config.links[k]) : choose(k);
    case "pick":
      return choose(k);
    case "app":
      if (view !== "pick") return D.launch(k);
      if (pick === "add") {
        if (!config.dock.includes(k) && config.dock.length < 8)
          config.dock.push(k);
      } else config.links[pick] = k;
      save();
      page = 0;
      screen(origin);
      return;
    case "prev":
    case "next":
      page += op === "prev" ? -1 : 1;
      screen(view);
      return;
    case "card":
      return card(i);
    case "ctrl":
      D.control(k);
      return;
    case "gps":
      D.action("gps");
      setTimeout(() => {
        if (view === "settings") screen(view);
        else drawCard();
      }, 350);
      return;
    case "grant":
      D.action("media");
      return;
    case "system":
      D.action("settings");
      return;
    case "exit":
      D.action("exit");
      return;
    case "remove":
      items.splice(i, 1);
      break;
    case "left":
    case "right":
      items.splice(i + (op === "left" ? -1 : 1), 0, items.splice(i, 1)[0]);
      break;
    case "add":
      items.push(k);
      break;
    case "access":
      origin = view;
      screen(op);
      return;
    default:
      screen(op);
      return;
  }
  if (!config.cards.includes(config.card)) config.card = config.cards[0];
  save();
  let scroll = stage.scrollTop;
  screen(view);
  stage.scrollTop = scroll;
}
window.goBack = () => {
  if (view === "home") D.action("exit");
  else
    screen(
      view === "pick" || view === "access"
        ? origin
        : ["edit", "cards", "info"].includes(view)
          ? "settings"
          : "home",
    );
};
document.addEventListener("contextmenu", (e) => e.preventDefault());
document.addEventListener("pointerdown", (e) => {
  held = false;
  down = { x: e.clientX, y: e.clientY, panel: !!e.target.closest(".panel") };
  let dest = e.target.closest("nav") ? "edit" : down.panel ? "cards" : "";
  if (dest === "edit") {
    down.slot = Array.from($("dock").querySelectorAll("button")).indexOf(
      e.target.closest("button"),
    );
  }
  if (dest)
    timer = setTimeout(() => {
      held = true;
      screen(dest);
    }, 680);
});
document.addEventListener("pointermove", (e) => {
  if (down && down.slot >= 0 && Math.abs(e.clientX - down.x) > 15) {
    held = true;
    clearTimeout(timer);
    let list = Array.from($("dock").querySelectorAll("button"));
    down.to = list.indexOf(
      (document.elementFromPoint(e.clientX, e.clientY) || stage).closest(
        "button",
      ),
    );
    list.forEach((b, j) => b.classList.toggle("target", j === down.to));
  }
  if (down && Math.abs(e.clientX - down.x) + Math.abs(e.clientY - down.y) > 12)
    clearTimeout(timer);
});
document.addEventListener("pointercancel", () => {
  clearTimeout(timer);
  down = null;
});
document.addEventListener("pointerup", (e) => {
  clearTimeout(timer);
  if (down && down.slot >= 0 && down.to !== undefined) {
    if (down.to >= 0) {
      config.dock.splice(down.to, 0, config.dock.splice(down.slot, 1)[0]);
      save();
    }
    down = null;
    dock();
    return;
  }
  if (!down || held) return;
  let dx = e.clientX - down.x;
  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY - down.y)) {
    held = true;
    if (down.panel) card(config.cards.indexOf(config.card) + (dx < 0 ? 1 : -1));
    else if (view === "apps" || view === "pick") run(dx < 0 ? "next" : "prev");
  }
  down = null;
});
document.addEventListener("click", (e) => {
  let b = e.target.closest("button");
  if (!held && b) run(b.dataset.a);
});
function tick() {
  if (document.hidden) return;
  let d = new Date();
  $("clock").textContent =
    ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
  $("status").textContent = d.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
  });
  drawCard();
}
screen("home");
tick();
setInterval(tick, 1000);
