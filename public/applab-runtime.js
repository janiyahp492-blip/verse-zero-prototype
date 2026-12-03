/*
 * applab-runtime.js — local preview harness.
 *
 * This file is NOT part of the game. It is a small stand-in for the Code.org
 * App Lab design-mode API so the game script (public/game.js) can be played in a
 * normal browser without a Code.org project. It provides:
 *
 *   showElement / hideElement / setPosition / setSize / setStyle / setText
 *   getXPosition / getYPosition / setScreen / onEvent
 *   playSound / stopSound (silent — the App Lab project's mp3s are not here)
 *   timedLoop / stopTimedLoop / randomNumber / getTime
 *
 * Unknown element ids throw, exactly like App Lab does, so a typo in the game
 * script surfaces immediately instead of being swallowed.
 *
 * The rectangles below are placeholder art for the App Lab design-mode elements.
 * Replace them with real sprites once the art exists.
 */
(function () {
  "use strict";

  var STAGE_WIDTH = 320;
  var STAGE_HEIGHT = 450;
  var SCREEN_ORDER = ["start", "ChooseChar", "screen4", "screen6", "screen7", "Winner!", "Loser!"];

  var SPRITE_W = 72;
  var SPRITE_H = 86;

  function sprite(id, cls, label) {
    return { id: id, screen: "screen7", x: 0, y: 0, w: SPRITE_W, h: SPRITE_H, cls: "sprite " + cls, text: label };
  }

  function bar(id, x, y, w, h, cls) {
    return { id: id, screen: "screen7", x: x, y: y, w: w, h: h, cls: "bar " + cls };
  }

  function food(id, label) {
    return { id: id, screen: "screen7", x: 0, y: -50, w: 28, h: 28, cls: "food", text: label };
  }

  var DEFS = [
    // ---- start -------------------------------------------------------
    { id: "startTitle", screen: "start", x: 20, y: 110, w: 280, h: 70, cls: "title", text: "ONE PIECE<br>ARCADE BATTLE" },
    { id: "startSub", screen: "start", x: 20, y: 190, w: 280, h: 20, cls: "subtitle", text: "ZORO  VS  LUFFY" },
    { id: "PlayButton", screen: "start", x: 95, y: 250, w: 130, h: 46, cls: "btn", text: "PLAY" },

    // ---- character select --------------------------------------------
    { id: "chooseTitle", screen: "ChooseChar", x: 20, y: 100, w: 280, h: 40, cls: "title", text: "CHOOSE YOUR FIGHTER" },
    { id: "selectZoroBtn", screen: "ChooseChar", x: 95, y: 220, w: 130, h: 46, cls: "btn", text: "ZORO" },

    // ---- cutscene screens --------------------------------------------
    { id: "s4copy", screen: "screen4", x: 20, y: 150, w: 280, h: 90, cls: "copy", text: "The arena falls quiet.<br>Two swordsmen step forward." },
    { id: "s6copy", screen: "screen6", x: 20, y: 120, w: 280, h: 90, cls: "copy", text: "LUFFY: Wait, wait —<br>I'll take it from here." },
    { id: "NextScreen", screen: "screen6", x: 95, y: 330, w: 130, h: 46, cls: "btn", text: "NEXT" },

    // ---- battle ------------------------------------------------------
    { id: "stageBg", screen: "screen7", x: 0, y: 0, w: STAGE_WIDTH, h: STAGE_HEIGHT, cls: "bg" },
    { id: "ground", screen: "screen7", x: 0, y: 231, w: STAGE_WIDTH, h: 16, cls: "ground" },

    bar("image32", 10, 10, 110, 16, "track"),
    bar("image33", 10, 10, 110, 16, "yellow"),
    bar("image34", 10, 10, 110, 16, "green"),
    bar("LuffyHP1", 200, 10, 110, 16, "track"),
    bar("LuffyHP2", 200, 10, 110, 16, "red"),
    bar("LuffyHP3", 200, 10, 110, 16, "yellow"),
    bar("LuffyHP4", 200, 10, 110, 16, "green"),

    bar("specialTrack", 10, 34, 110, 8, "special-track"),
    bar("specialFill", 10, 34, 110, 8, "special-fill"),

    { id: "comboLabel", screen: "screen7", x: 100, y: 48, w: 120, h: 22, cls: "combo", text: "" },
    { id: "damagePopup", screen: "screen7", x: 0, y: 0, w: 60, h: 22, cls: "popup", text: "" },

    sprite("Walkingframe1", "zoro zoro-frame-1", "ZORO"),
    sprite("Walkingframe2", "zoro zoro-frame-2", "ZORO"),
    sprite("Walkingframe3", "zoro zoro-frame-3", "ZORO"),
    sprite("ZoroSlash", "zoro-slash", "SLASH"),
    sprite("ZoroSlash2", "zoro-slash", "SLASH"),
    sprite("ZoroSlash3", "zoro-slash", "SLASH"),
    sprite("OG1", "zoro-og", "ONIGIRI"),
    sprite("OG2", "zoro-og", "ONIGIRI"),
    sprite("OG3", "zoro-og", "ONIGIRI"),

    sprite("luffyStand", "luffy", "LUFFY"),
    sprite("Luffyframe1", "luffy", "LUFFY"),
    sprite("Luffyframe2", "luffy", "LUFFY"),
    sprite("Luffyframe3", "luffy", "LUFFY"),
    sprite("Luffypunch1", "luffy-punch", "PUNCH"),
    sprite("Luffypunch2", "luffy-punch", "PUNCH"),
    sprite("SunGod1", "luffy-god", "GEAR 5"),
    sprite("SunGod2", "luffy-god", "GEAR 5"),

    food("meat1", "🍖"),
    food("meat2", "🍖"),
    food("bento1", "🍱"),
    food("bento2", "🍱"),

    // ---- results -----------------------------------------------------
    { id: "winnerText", screen: "Winner!", x: 20, y: 190, w: 280, h: 50, cls: "result", text: "YOU WIN!" },
    { id: "loserText", screen: "Loser!", x: 20, y: 190, w: 280, h: 50, cls: "result", text: "YOU LOSE" }
  ];

  var screens = {};
  var elements = {};
  var currentScreen = null;
  var startedAt = Date.now();
  var loopSeq = 1;
  var loops = {};

  function element(id) {
    var node = elements[id];
    if (!node) {
      throw new Error('[applab] no element named "' + id + '" exists on any screen');
    }
    return node;
  }

  function numberFrom(node, prop) {
    var value = parseFloat(node.style[prop]);
    return isNaN(value) ? 0 : value;
  }

  function build(stage) {
    stage.innerHTML = "";

    SCREEN_ORDER.forEach(function (name) {
      var node = document.createElement("div");
      node.className = "screen";
      node.dataset.screen = name;
      stage.appendChild(node);
      screens[name] = node;
    });

    DEFS.forEach(function (def) {
      var node = document.createElement("div");
      node.id = def.id;
      node.className = "el " + (def.cls || "");
      node.style.left = def.x + "px";
      node.style.top = def.y + "px";
      node.style.width = def.w + "px";
      node.style.height = def.h + "px";
      if (def.text) {
        node.innerHTML = def.text;
      }
      screens[def.screen].appendChild(node);
      elements[def.id] = node;
    });

    window.setScreen(SCREEN_ORDER[0]);
  }

  // ---- design-mode API ------------------------------------------------

  window.showElement = function (id) {
    element(id).classList.remove("is-hidden");
  };

  window.hideElement = function (id) {
    element(id).classList.add("is-hidden");
  };

  window.setPosition = function (id, x, y) {
    var node = element(id);
    node.style.left = x + "px";
    node.style.top = y + "px";
  };

  window.getXPosition = function (id) {
    return numberFrom(element(id), "left");
  };

  window.getYPosition = function (id) {
    return numberFrom(element(id), "top");
  };

  window.setSize = function (id, width, height) {
    var node = element(id);
    node.style.width = Math.max(0, width) + "px";
    node.style.height = Math.max(0, height) + "px";
  };

  window.setStyle = function (id, css) {
    var node = element(id);
    String(css)
      .split(";")
      .forEach(function (declaration) {
        var split = declaration.indexOf(":");
        if (split < 0) {
          return;
        }
        var property = declaration.slice(0, split).trim();
        var value = declaration.slice(split + 1).trim();
        if (property && value) {
          node.style.setProperty(property, value);
        }
      });
  };

  window.setText = function (id, text) {
    element(id).textContent = String(text);
  };

  window.setScreen = function (name) {
    if (!screens[name]) {
      throw new Error('[applab] no screen named "' + name + '" exists');
    }
    currentScreen = name;
    Object.keys(screens).forEach(function (key) {
      screens[key].classList.toggle("is-active", key === name);
    });
  };

  window.onEvent = function (id, type, handler) {
    if (screens[id]) {
      document.addEventListener(type, function (event) {
        if (currentScreen !== id) {
          return;
        }
        if (type === "keydown" && /^Arrow/.test(event.key || "")) {
          event.preventDefault();
        }
        handler(event);
      });
      return;
    }

    element(id).addEventListener(type, handler);
  };

  // ---- audio (the App Lab project's mp3 files are not in this repo) ----

  window.playSound = function () {};
  window.stopSound = function () {};

  // ---- timing & math ---------------------------------------------------

  window.timedLoop = function (ms, callback) {
    var id = loopSeq++;
    loops[id] = setInterval(callback, ms);
    return id;
  };

  window.stopTimedLoop = function (id) {
    if (id === undefined || id === null) {
      Object.keys(loops).forEach(function (key) {
        clearInterval(loops[key]);
      });
      loops = {};
      return;
    }

    if (loops[id]) {
      clearInterval(loops[id]);
      delete loops[id];
    }
  };

  window.randomNumber = function (min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  };

  window.getTime = function () {
    return Date.now() - startedAt;
  };

  build(document.getElementById("stage"));

  window.__applab = {
    stageWidth: STAGE_WIDTH,
    stageHeight: STAGE_HEIGHT,
    currentScreen: function () {
      return currentScreen;
    }
  };
})();
