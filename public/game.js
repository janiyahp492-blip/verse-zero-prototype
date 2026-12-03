// ==========================================
// ONE PIECE — ARCADE BATTLE (App Lab script)
//
// Drop-in replacement for the project's code file. It only uses App Lab APIs,
// so it runs in App Lab unchanged and in this repo's local preview harness
// (public/applab-runtime.js).
//
// Fixes are marked with  // FIX:  so they are easy to find and review.
// ==========================================

// ==========================================
// 1. HEALTH BAR CONFIGURATIONS
// ==========================================
var zoroBar = {
  track: "image32",
  red: "",
  yellow: "image33",
  green: "image34",
  frame: "",
  maxWidth: 110,
  height: 16,
  yellowHp: 100,
  draining: false,
  loopId: null,
  delayTimer: null
};

var luffyBar = {
  track: "LuffyHP1",
  red: "LuffyHP2",
  yellow: "LuffyHP3",
  green: "LuffyHP4",
  frame: "",
  maxWidth: 110,
  height: 16,
  yellowHp: 100,
  draining: false,
  loopId: null,
  delayTimer: null
};

// ==========================================
// 2. TRACK ACTIVE SCREEN & LAYER DEPTHS
// ==========================================
var activeScreen = "start";
var battleEnded = false;
var movingLeft = false;
var movingRight = false;
var leftKeyTime = 0;
var rightKeyTime = 0;

// FIX: the old code dropped the movement flag 200 ms after the last keydown,
// which stuttered because the OS key-repeat delay is longer than that. A held
// key now survives until keyup, with a generous watchdog as a safety net.
var KEY_HOLD_TIMEOUT = 1200;

var luffyStandTimer = null;
var lockLuffyStand = false;
var luffyScreen7StandTimer = null;
var luffyCanAttack = true;
var zoroAttackAnimTimer = null;
var zoroCooldownTimer = null;

function showLuffyStandingPose() {
  luffyAttacking = false;

  hideElement("Luffyframe1");
  hideElement("Luffyframe2");
  hideElement("Luffyframe3");
  hideElement("Luffypunch1");
  hideElement("Luffypunch2");
  hideElement("SunGod1");
  hideElement("SunGod2");

  if (luffyHp > 0) {
    showElement("luffyStand");
    setPosition("luffyStand", luffyX, luffyY);
  }
}

function startLuffyStandForOneMinute() {
  if (luffyStandTimer !== null) {
    clearTimeout(luffyStandTimer);
    luffyStandTimer = null;
  }

  lockLuffyStand = true;
  showLuffyStandingPose();

  luffyStandTimer = setTimeout(function() {
    lockLuffyStand = false;
    luffyStandTimer = null;
  }, 60000);
}

function startLuffyScreen7Stand() {
  if (luffyScreen7StandTimer !== null) {
    clearTimeout(luffyScreen7StandTimer);
    luffyScreen7StandTimer = null;
  }

  luffyCanAttack = false;
  showLuffyStandingPose();

  luffyScreen7StandTimer = setTimeout(function() {
    luffyScreen7StandTimer = null;

    if (activeScreen === "screen7" &&
        luffyHp > 0 &&
        zoroHp > 0) {
      luffyCanAttack = true;
    }
  }, 3000);
}

function setActiveScreen(screenName) {
  activeScreen = screenName;

  if (screenName === "screen7") {
    koPlayed = false;
    startBattleMusic();
    startLuffyScreen7Stand();
  } else {
    stopBattleMusic();
    luffyCanAttack = true;
    movingLeft = false;
    movingRight = false;

    if (luffyScreen7StandTimer !== null) {
      clearTimeout(luffyScreen7StandTimer);
      luffyScreen7StandTimer = null;
    }
  }
}

function finishBattle(resultScreen) {
  if (battleEnded) {
    return;
  }

  battleEnded = true;
  movingLeft = false;
  movingRight = false;

  // FIX: stop everything that would keep running on the result screen.
  stopFoodDrops();
  resetCombo();
  stopDamagePopup();

  stopBattleMusic();
  setActiveScreen(resultScreen);
  setScreen(resultScreen);
}

function applyBarLayerOrder(bar) {
  setStyle(bar.track, "z-index: 20;");
  if (bar.red !== "") {
    setStyle(bar.red, "z-index: 21;");
  }
  setStyle(bar.yellow, "z-index: 22;");
  setStyle(bar.green, "z-index: 23;");
  if (bar.frame !== "") {
    setStyle(bar.frame, "z-index: 24;");
  }
}

function setupScreenLayers() {
  var fighters = [
    "Walkingframe1", "Walkingframe2", "Walkingframe3",
    "ZoroSlash", "ZoroSlash2", "ZoroSlash3",
    "OG1", "OG2", "OG3",
    "luffyStand", "Luffyframe1", "Luffyframe2", "Luffyframe3",
    "Luffypunch1", "Luffypunch2", "SunGod1", "SunGod2"
  ];

  for (var i = 0; i < fighters.length; i++) {
    setStyle(fighters[i], "z-index: 10;");
  }

  var foods = ["meat1", "meat2", "bento1", "bento2"];

  for (var j = 0; j < foods.length; j++) {
    setStyle(foods[j], "z-index: 15;");
  }

  applyBarLayerOrder(zoroBar);
  applyBarLayerOrder(luffyBar);

  setStyle("specialTrack", "z-index: 20;");
  setStyle("specialFill", "z-index: 21;");
  setStyle("comboLabel", "z-index: 30;");
  setStyle("damagePopup", "z-index: 30;");
}

// ==========================================
// 3. NAVIGATION, AUDIO & SFX CONTROLS
// ==========================================
var screenTimer = null;
var charTimer1 = null;
var charTimer2 = null;
var audioTimer = null;
var foodDropTimer = null;
var currentSound = "";

var bgMusicUrl = "battle-theme.mp3";
var isBgMusicPlaying = false;
var koPlayed = false;

var sfx = {
  zoroSlash: "sword-slash.mp3",
  zoroOG: "sword-heavy.mp3",
  luffyPunch: "punch-hit.mp3",
  sunGod: "explosion-heavy.mp3",
  foodPickup: "heal-chime.mp3",
  ko: "ko-bell.mp3"
};

var screenQueue = ["ChooseChar", "screen4", "screen6"];
var queueIndex = 0;

function playSFX(soundFile) {
  if (soundFile && soundFile !== "") {
    playSound(soundFile, false);
  }
}

function startBattleMusic() {
  if (!isBgMusicPlaying && bgMusicUrl !== "") {
    isBgMusicPlaying = true;
    playSound(bgMusicUrl, true);
  }
}

function stopBattleMusic() {
  if (isBgMusicPlaying && bgMusicUrl !== "") {
    stopSound(bgMusicUrl);
    isBgMusicPlaying = false;
  }
}

function stopActiveAudio() {
  if (audioTimer !== null) {
    clearTimeout(audioTimer);
    audioTimer = null;
  }

  if (currentSound !== "") {
    stopSound(currentSound);
    currentSound = "";
  }
}

function playExclusiveSound(soundUrl, delayMs) {
  stopActiveAudio();

  var startClip = function() {
    currentSound = soundUrl;
    playSound(soundUrl, false);
  };

  if (delayMs && delayMs > 0) {
    audioTimer = setTimeout(function() {
      audioTimer = null;
      startClip();
    }, delayMs);
  } else {
    startClip();
  }
}

function clearAllTimers() {
  if (screenTimer !== null) {
    clearTimeout(screenTimer);
    screenTimer = null;
  }

  if (charTimer1 !== null) {
    clearTimeout(charTimer1);
    charTimer1 = null;
  }

  if (charTimer2 !== null) {
    clearTimeout(charTimer2);
    charTimer2 = null;
  }

  if (audioTimer !== null) {
    clearTimeout(audioTimer);
    audioTimer = null;
  }
}

// ==========================================
// 3B. SCREEN 6 AUDIO SEQUENCE
// ==========================================
var narratorLine2 = "soundtools-tts-am_onyx-1796001615245.mp3";
var luffyLine1 = "Wait-wait-Ill-take-it-from-here-Se.mp3";
var zoroLine1 = "Hmph-I-think-theyve-figured-that-much.mp3";
var luffyLine2 = "Anyway-every-fighter-has-stronger-techn.mp3";

var luffyLine3 = "Thats-the-spirit-Youve-got-movement.mp3";
var zoroLine2 = "Not-bad-Though-Id-rather-demonstrate-i.mp3";
var narratorLine3 = "soundtools-tts-am_onyx-1796002421674.mp3";
var luffyLine4 = "Your-job.mp3";
var zoroLine3 = "You-were-taking-too-long.mp3";
var narratorLine4 = "soundtools-tts-am_onyx-1796005161885.mp3";

var screen6AudioQueue = [
  { speaker: "Narrator", sound: narratorLine2, durationMs: 14000 },
  { speaker: "Luffy", sound: luffyLine1, durationMs: 15000 },
  { speaker: "Zoro", sound: zoroLine1, durationMs: 5000 },
  { speaker: "Luffy", sound: luffyLine2, durationMs: 12000 },
  { speaker: "Luffy", sound: luffyLine3, durationMs: 7000 },
  { speaker: "Zoro", sound: zoroLine2, durationMs: 4000 },
  { speaker: "Narrator", sound: narratorLine3, durationMs: 5000 },
  { speaker: "Luffy", sound: luffyLine4, durationMs: 3000 },
  { speaker: "Zoro", sound: zoroLine3, durationMs: 3000 },
  { speaker: "Narrator", sound: narratorLine4, durationMs: 5000 }
];

var screen6AudioIndex = 0;

function playNextScreen6Line() {
  if (activeScreen !== "screen6" ||
      screen6AudioIndex >= screen6AudioQueue.length) {
    return;
  }

  var step = screen6AudioQueue[screen6AudioIndex];
  screen6AudioIndex++;

  if (step.sound !== "") {
    playExclusiveSound(step.sound, 0);

    charTimer1 = setTimeout(function() {
      playNextScreen6Line();
    }, step.durationMs);
  } else {
    playNextScreen6Line();
  }
}

function runScreen6Sequence() {
  screen6AudioIndex = 0;
  playNextScreen6Line();
}

function getScreenHoldDurationMs(screenId) {
  if (screenId === "ChooseChar" || screenId === "screen4") {
    return 15000;
  }
  return 10000;
}

function runNextInQueue() {
  clearAllTimers();

  var current = screenQueue[queueIndex];
  setActiveScreen(current);
  setScreen(current);

  if (current === "ChooseChar") {
    playExclusiveSound("soundtools-tts-am_onyx-1795986042837.mp3", 0);
  } else if (current === "screen4") {
    playExclusiveSound("soundtools-tts-am_onyx-1795992277921.mp3", 0);
  } else if (current === "screen6") {
    stopActiveAudio();
    runScreen6Sequence();
  }

  queueIndex++;

  if (queueIndex < screenQueue.length) {
    var holdMs = getScreenHoldDurationMs(current);

    screenTimer = setTimeout(function() {
      if (activeScreen === current) {
        runNextInQueue();
      }
    }, holdMs);
  }
}

onEvent("PlayButton", "click", function() {
  queueIndex = 0;
  battleEnded = false;
  startLuffyStandForOneMinute();
  runNextInQueue();
});

onEvent("NextScreen", "click", function() {
  // FIX: always enter the arena through startZoroBattle() so HP, positions and
  // food are initialised no matter which screen the player arrived from.
  startZoroBattle();
});

// ==========================================
// 3C. CHARACTER SELECT & BATTLE LAUNCHER
// ==========================================
function resetBattleState() {
  clearAllTimers();
  resetCombo();
  stopDamagePopup();
  stopFoodDrops();
  clearZoroAttackTimer();

  if (zoroCooldownTimer !== null) {
    clearTimeout(zoroCooldownTimer);
    zoroCooldownTimer = null;
  }
  zoroCooldown = false;

  var bars = [zoroBar, luffyBar];

  for (var i = 0; i < bars.length; i++) {
    var bar = bars[i];

    if (bar.delayTimer !== null) {
      clearTimeout(bar.delayTimer);
      bar.delayTimer = null;
    }

    if (bar.loopId !== null) {
      stopTimedLoop(bar.loopId);
      bar.loopId = null;
    }

    bar.draining = false;
  }

  zoroAttacking = false;
  luffyAttacking = false;
  frame = 1;
  luffyFrame = 1;
}

function startZoroBattle() {
  resetBattleState();

  battleEnded = false;
  koPlayed = false;

  luffyHp = luffyMaxHp;
  luffyX = 115;
  luffyY = 105;
  luffyCanAttack = true;

  zoroHp = zoroMaxHp;
  zoroSpecial = 0;
  updateSpecialBar();

  // FIX: the trailing "damage" layer of each bar must start full again.
  zoroBar.yellowHp = zoroHp;
  luffyBar.yellowHp = luffyHp;

  x = -15;
  y = 145;
  movingLeft = false;
  movingRight = false;

  hideElement("Walkingframe2");
  hideElement("Walkingframe3");
  showElement("Walkingframe1");
  setPosition("Walkingframe1", x, y);

  setActiveScreen("screen7");
  setScreen("screen7");

  updateHealthBars();
  startFoodDrops();
}

onEvent("selectZoroBtn", "click", function() {
  startZoroBattle();
});

// ==========================================
// 4. HEALTH & CHARACTER VARIABLES
// ==========================================
var zoroMaxHp = 100;
var zoroHp = 100;

var luffyMaxHp = 100;
var luffyHp = 100;

// Zoro
var x = -15;
var y = 145;
var frame = 1;
var zoroAttacking = false;
var zoroCooldown = false;
var zoroMinX = -120;
var zoroMaxX = 260;

// Luffy
var luffyX = 115;
var luffyY = 105;
var luffyFrame = 1;
var luffyAttacking = false;

// ==========================================
// 5. HIDE SPRITES AT START
// ==========================================
hideElement("ZoroSlash");
hideElement("ZoroSlash2");
hideElement("ZoroSlash3");

hideElement("OG1");
hideElement("OG2");
hideElement("OG3");

hideElement("Walkingframe2");
hideElement("Walkingframe3");

hideElement("Luffyframe1");
hideElement("Luffyframe2");
hideElement("Luffyframe3");

hideElement("Luffypunch1");
hideElement("Luffypunch2");
hideElement("SunGod1");
hideElement("SunGod2");

showElement("luffyStand");
setPosition("luffyStand", luffyX, luffyY);

hideElement("meat1");
hideElement("meat2");
hideElement("bento1");
hideElement("bento2");

hideElement("comboLabel");
hideElement("damagePopup");

setupScreenLayers();

// ==========================================
// 6. HEALTH BARS, SPECIAL METER & COMBO UI
// ==========================================
var zoroSpecial = 0;
var zoroMaxSpecial = 100;
var specialBarWidth = 110;
var specialBarHeight = 8;

var comboCount = 0;
var comboResetTimer = null;
var popupAnimLoop = null;
var popupHideTimer = null;

function updateSpecialBar() {
  zoroSpecial = Math.max(
    0,
    Math.min(zoroMaxSpecial, zoroSpecial)
  );

  var fillWidth =
    (zoroSpecial / zoroMaxSpecial) * specialBarWidth;

  if (zoroSpecial <= 0) {
    setSize("specialFill", 0, specialBarHeight);
    hideElement("specialFill");
  } else {
    showElement("specialFill");
    setSize("specialFill", fillWidth, specialBarHeight);
  }
}

function addZoroSpecial(amount) {
  zoroSpecial += amount;
  updateSpecialBar();
}

function registerComboHit() {
  comboCount++;

  if (comboCount >= 2) {
    setText("comboLabel", comboCount + " HIT COMBO!");
    showElement("comboLabel");
  }

  if (comboResetTimer !== null) {
    clearTimeout(comboResetTimer);
  }

  comboResetTimer = setTimeout(function() {
    comboCount = 0;
    hideElement("comboLabel");
    comboResetTimer = null;
  }, 2000);
}

function resetCombo() {
  comboCount = 0;

  if (comboResetTimer !== null) {
    clearTimeout(comboResetTimer);
    comboResetTimer = null;
  }

  hideElement("comboLabel");
}

function stopDamagePopup() {
  if (popupAnimLoop !== null) {
    stopTimedLoop(popupAnimLoop);
    popupAnimLoop = null;
  }

  if (popupHideTimer !== null) {
    clearTimeout(popupHideTimer);
    popupHideTimer = null;
  }

  hideElement("damagePopup");
}

function showDamagePopup(amount, targetX, targetY) {
  stopDamagePopup();

  var popX = targetX + 35;
  var popY = targetY - 10;

  setText("damagePopup", "-" + amount);
  setPosition("damagePopup", popX, popY);
  showElement("damagePopup");

  popupAnimLoop = timedLoop(30, function() {
    popY -= 2;
    setPosition("damagePopup", popX, popY);
  });

  popupHideTimer = setTimeout(function() {
    stopDamagePopup();
  }, 500);
}

function updateArcadeBar(bar, currentHp, maxHp) {
  var targetWidth = (currentHp / maxHp) * bar.maxWidth;
  var isLowHp = currentHp <= maxHp * 0.25;

  // FIX: a dead fighter must stop every bar animation, otherwise a draining
  // loop keeps running into the next battle and corrupts the bar.
  if (currentHp <= 0) {
    if (bar.delayTimer !== null) {
      clearTimeout(bar.delayTimer);
      bar.delayTimer = null;
    }

    if (bar.loopId !== null) {
      stopTimedLoop(bar.loopId);
      bar.loopId = null;
    }

    bar.draining = false;
    bar.yellowHp = 0;

    setSize(bar.green, 0, bar.height);
    hideElement(bar.green);

    if (bar.red !== "") {
      setSize(bar.red, 0, bar.height);
      hideElement(bar.red);
    }

    setSize(bar.yellow, 0, bar.height);
    hideElement(bar.yellow);

    return;
  }

  if (isLowHp && bar.red !== "") {
    setSize(bar.green, 0, bar.height);
    hideElement(bar.green);

    showElement(bar.red);
    setSize(bar.red, targetWidth, bar.height);
  } else {
    showElement(bar.green);
    setSize(bar.green, targetWidth, bar.height);

    if (bar.red !== "") {
      showElement(bar.red);
      setSize(bar.red, targetWidth, bar.height);
    }
  }

  if (bar.yellowHp <= currentHp) {
    bar.yellowHp = currentHp;

    showElement(bar.yellow);
    setSize(bar.yellow, targetWidth, bar.height);

    return;
  }

  if (bar.frame !== "") {
    shakeBarFrame(bar.frame);
  }

  if (bar.delayTimer !== null) {
    clearTimeout(bar.delayTimer);
    bar.delayTimer = null;
  }

  // FIX: never call stopTimedLoop with a stale/null id.
  if (bar.loopId !== null) {
    stopTimedLoop(bar.loopId);
    bar.loopId = null;
  }
  bar.draining = false;

  bar.delayTimer = setTimeout(function() {
    bar.delayTimer = null;
    bar.draining = true;

    bar.loopId = timedLoop(20, function() {
      if (bar.yellowHp > currentHp) {
        bar.yellowHp--;

        var yWidth =
          (bar.yellowHp / maxHp) * bar.maxWidth;

        showElement(bar.yellow);
        setSize(bar.yellow, yWidth, bar.height);
      } else {
        bar.yellowHp = currentHp;

        if (bar.loopId !== null) {
          stopTimedLoop(bar.loopId);
          bar.loopId = null;
        }

        bar.draining = false;
      }
    });
  }, 300);
}

function shakeBarFrame(frameId) {
  var startX = getXPosition(frameId);
  var startY = getYPosition(frameId);

  setPosition(frameId, startX + 3, startY);

  setTimeout(function() {
    setPosition(frameId, startX - 3, startY);
  }, 50);

  setTimeout(function() {
    setPosition(frameId, startX, startY);
  }, 100);
}

function updateHealthBars() {
  zoroHp = Math.max(0, Math.min(zoroMaxHp, zoroHp));
  luffyHp = Math.max(0, Math.min(luffyMaxHp, luffyHp));

  updateArcadeBar(zoroBar, zoroHp, zoroMaxHp);
  updateArcadeBar(luffyBar, luffyHp, luffyMaxHp);

  if ((zoroHp === 0 || luffyHp === 0) &&
      !koPlayed) {
    koPlayed = true;
    playSFX(sfx.ko);
  }

  if (zoroHp === 0) {
    zoroAttacking = false;
    zoroSpecial = 0;
    updateSpecialBar();
    resetCombo();

    clearZoroAttackTimer();

    hideElement("Walkingframe1");
    hideElement("Walkingframe2");
    hideElement("Walkingframe3");
    hideElement("ZoroSlash");
    hideElement("ZoroSlash2");
    hideElement("ZoroSlash3");
    hideElement("OG1");
    hideElement("OG2");
    hideElement("OG3");

    movingLeft = false;
    movingRight = false;

    if (luffyHp > 0) {
      showLuffyStandingPose();
    }

    finishBattle("Loser!");
    return;
  }

  if (luffyHp === 0) {
    lockLuffyStand = false;
    luffyCanAttack = false;
    resetCombo();

    if (luffyStandTimer !== null) {
      clearTimeout(luffyStandTimer);
      luffyStandTimer = null;
    }

    if (luffyScreen7StandTimer !== null) {
      clearTimeout(luffyScreen7StandTimer);
      luffyScreen7StandTimer = null;
    }

    hideElement("luffyStand");
    hideElement("Luffyframe1");
    hideElement("Luffyframe2");
    hideElement("Luffyframe3");
    hideElement("Luffypunch1");
    hideElement("Luffypunch2");
    hideElement("SunGod1");
    hideElement("SunGod2");

    movingLeft = false;
    movingRight = false;

    finishBattle("Winner!");
  }
}

function dealDamageToLuffy(amount, knockback, chargesSpecial) {
  if (battleEnded || activeScreen !== "screen7") {
    return;
  }

  if (Math.abs(luffyX - x) <= 60 && luffyHp > 0) {
    luffyHp -= amount;

    if (luffyX >= x) {
      luffyX = Math.min(260, luffyX + knockback);
    } else {
      luffyX = Math.max(-120, luffyX - knockback);
    }

    // FIX: move Luffy's sprites immediately so the knockback is visible on the
    // frame the hit lands instead of on the next AI tick.
    syncLuffySpritePositions();

    if (chargesSpecial) {
      addZoroSpecial(25);
    }

    registerComboHit();
    showDamagePopup(amount, luffyX, luffyY);
    updateHealthBars();
  }
}

function applyHitFromLuffy(targetX, currentHp, amount) {
  if (battleEnded) {
    return currentHp;
  }

  if (Math.abs(luffyX - targetX) <= 60 && currentHp > 0) {
    if (activeScreen === "screen7") {
      resetCombo();
      showDamagePopup(amount, x, y);
    }

    return currentHp - amount;
  }

  return currentHp;
}

updateHealthBars();
updateSpecialBar();

// ==========================================
// 7. WALKING ANIMATIONS
// ==========================================
function zoroWalking() {
  hideElement("Walkingframe1");
  hideElement("Walkingframe2");
  hideElement("Walkingframe3");

  showElement("Walkingframe" + frame);

  setPosition("Walkingframe1", x, y);
  setPosition("Walkingframe2", x, y);
  setPosition("Walkingframe3", x, y);
}

function LuffyWalking() {
  hideElement("luffyStand");
  hideElement("Luffyframe1");
  hideElement("Luffyframe2");
  hideElement("Luffyframe3");
  hideElement("Luffypunch1");
  hideElement("Luffypunch2");
  hideElement("SunGod1");
  hideElement("SunGod2");

  showElement("Luffyframe" + luffyFrame);

  setPosition("Luffyframe1", luffyX, luffyY);
  setPosition("Luffyframe2", luffyX, luffyY);
  setPosition("Luffyframe3", luffyX, luffyY);
}

function syncLuffySpritePositions() {
  var luffySprites = [
    "luffyStand",
    "Luffyframe1", "Luffyframe2", "Luffyframe3",
    "Luffypunch1", "Luffypunch2",
    "SunGod1", "SunGod2"
  ];

  for (var i = 0; i < luffySprites.length; i++) {
    setPosition(luffySprites[i], luffyX, luffyY);
  }
}

// ==========================================
// 8. ZORO CONTROLS & ATTACKS
// ==========================================
function syncZoroSpritePositions() {
  var zoroSprites = [
    "Walkingframe1", "Walkingframe2", "Walkingframe3",
    "ZoroSlash", "ZoroSlash2", "ZoroSlash3",
    "OG1", "OG2", "OG3"
  ];

  for (var i = 0; i < zoroSprites.length; i++) {
    setPosition(zoroSprites[i], x, y);
  }
}

onEvent("screen7", "keydown", function(event) {
  if (activeScreen !== "screen7" || battleEnded) {
    return;
  }

  if (zoroHp <= 0) {
    return;
  }

  var now = getTime();

  if (event.key == "Left" ||
      event.key == "ArrowLeft") {
    movingLeft = true;
    movingRight = false;
    leftKeyTime = now;
  }

  if (event.key == "Right" ||
      event.key == "ArrowRight") {
    movingRight = true;
    movingLeft = false;
    rightKeyTime = now;
  }

  if ((event.key == "a" || event.key == "A") &&
      !zoroAttacking) {
    zoroSlash();
  }

  if ((event.key == "d" || event.key == "D") &&
      !zoroAttacking) {
    zoroOG();
  }
});

onEvent("screen7", "keyup", function(event) {
  if (event.key == "Left" ||
      event.key == "ArrowLeft") {
    movingLeft = false;
  }

  if (event.key == "Right" ||
      event.key == "ArrowRight") {
    movingRight = false;
  }
});

timedLoop(100, function() {
  if (activeScreen !== "screen7" ||
      battleEnded ||
      zoroHp <= 0 ||
      zoroAttacking) {
    return;
  }

  var now = getTime();

  if (movingLeft && now - leftKeyTime > KEY_HOLD_TIMEOUT) {
    movingLeft = false;
  }

  if (movingRight && now - rightKeyTime > KEY_HOLD_TIMEOUT) {
    movingRight = false;
  }

  if (movingLeft && !movingRight) {
    x = Math.max(zoroMinX, x - 5);

    frame++;
    if (frame > 3) {
      frame = 1;
    }

    zoroWalking();
  } else if (movingRight && !movingLeft) {
    x = Math.min(zoroMaxX, x + 5);

    frame++;
    if (frame > 3) {
      frame = 1;
    }

    zoroWalking();
  } else {
    frame = 1;

    hideElement("Walkingframe2");
    hideElement("Walkingframe3");
    showElement("Walkingframe1");
    setPosition("Walkingframe1", x, y);
  }
});

function clearZoroAttackTimer() {
  if (zoroAttackAnimTimer !== null) {
    clearTimeout(zoroAttackAnimTimer);
    zoroAttackAnimTimer = null;
  }
}

function startZoroCooldown() {
  zoroCooldown = true;

  if (zoroCooldownTimer !== null) {
    clearTimeout(zoroCooldownTimer);
  }

  zoroCooldownTimer = setTimeout(function() {
    zoroCooldownTimer = null;
    zoroCooldown = false;
  }, 450);
}

function zoroSlash() {
  if (battleEnded ||
      activeScreen !== "screen7" ||
      zoroHp <= 0 ||
      zoroCooldown) {
    return;
  }

  startZoroCooldown();

  playSFX(sfx.zoroSlash);
  clearZoroAttackTimer();
  zoroAttacking = true;

  hideElement("Walkingframe1");
  hideElement("Walkingframe2");
  hideElement("Walkingframe3");
  hideElement("ZoroSlash2");
  hideElement("ZoroSlash3");
  hideElement("OG1");
  hideElement("OG2");
  hideElement("OG3");

  showElement("ZoroSlash");
  syncZoroSpritePositions();
  dealDamageToLuffy(10, 15, true);

  setTimeout(function() {
    if (battleEnded) {
      return;
    }

    if (zoroAttacking && zoroHp > 0) {
      hideElement("ZoroSlash");
      showElement("ZoroSlash2");
      syncZoroSpritePositions();
    }
  }, 120);

  setTimeout(function() {
    if (battleEnded) {
      return;
    }

    if (zoroAttacking && zoroHp > 0) {
      hideElement("ZoroSlash2");
      showElement("ZoroSlash3");
      syncZoroSpritePositions();
    }
  }, 240);

  zoroAttackAnimTimer = setTimeout(function() {
    zoroAttackAnimTimer = null;

    hideElement("ZoroSlash");
    hideElement("ZoroSlash2");
    hideElement("ZoroSlash3");

    if (!battleEnded && zoroHp > 0) {
      frame = 1;
      showElement("Walkingframe1");
      setPosition("Walkingframe1", x, y);
    }

    zoroAttacking = false;
  }, 360);
}

function zoroOG() {
  if (battleEnded ||
      activeScreen !== "screen7" ||
      zoroHp <= 0 ||
      zoroSpecial < zoroMaxSpecial) {
    return;
  }

  zoroSpecial = 0;
  updateSpecialBar();

  playSFX(sfx.zoroOG);
  clearZoroAttackTimer();
  zoroAttacking = true;

  hideElement("Walkingframe1");
  hideElement("Walkingframe2");
  hideElement("Walkingframe3");
  hideElement("OG2");
  hideElement("OG3");
  hideElement("ZoroSlash");
  hideElement("ZoroSlash2");
  hideElement("ZoroSlash3");

  showElement("OG1");
  syncZoroSpritePositions();
  dealDamageToLuffy(20, 30, false);

  setTimeout(function() {
    if (battleEnded) {
      return;
    }

    if (zoroAttacking && zoroHp > 0) {
      hideElement("OG1");
      showElement("OG2");
      syncZoroSpritePositions();
    }
  }, 100);

  setTimeout(function() {
    if (battleEnded) {
      return;
    }

    if (zoroAttacking && zoroHp > 0) {
      hideElement("OG2");
      showElement("OG3");
      syncZoroSpritePositions();
    }
  }, 260);

  zoroAttackAnimTimer = setTimeout(function() {
    zoroAttackAnimTimer = null;

    hideElement("OG1");
    hideElement("OG2");
    hideElement("OG3");

    if (!battleEnded && zoroHp > 0) {
      frame = 1;
      showElement("Walkingframe1");
      setPosition("Walkingframe1", x, y);
    }

    zoroAttacking = false;
  }, 360);
}

// ==========================================
// 9. LUFFY ATTACKS & AI
// ==========================================
function gumgumPistol() {
  playSFX(sfx.luffyPunch);

  hideElement("luffyStand");
  hideElement("Luffyframe1");
  hideElement("Luffyframe2");
  hideElement("Luffyframe3");
  hideElement("Luffypunch2");
  hideElement("SunGod1");
  hideElement("SunGod2");

  showElement("Luffypunch1");
  setPosition("Luffypunch1", luffyX, luffyY);

  setTimeout(function() {
    hideElement("Luffypunch1");
    showElement("Luffypunch2");
    setPosition("Luffypunch2", luffyX, luffyY);
  }, 150);

  setTimeout(function() {
    hideElement("Luffypunch1");
    hideElement("Luffypunch2");

    if (!battleEnded && luffyHp > 0) {
      showElement("luffyStand");
      setPosition("luffyStand", luffyX, luffyY);
    }
  }, 450);
}

function sunGodAttack() {
  playSFX(sfx.sunGod);

  hideElement("luffyStand");
  hideElement("Luffyframe1");
  hideElement("Luffyframe2");
  hideElement("Luffyframe3");
  hideElement("Luffypunch1");
  hideElement("Luffypunch2");
  hideElement("SunGod2");

  showElement("SunGod1");
  setPosition("SunGod1", luffyX, luffyY);

  setTimeout(function() {
    hideElement("SunGod1");
    showElement("SunGod2");
    setPosition("SunGod2", luffyX, luffyY);
  }, 150);

  setTimeout(function() {
    hideElement("SunGod1");
    hideElement("SunGod2");

    if (!battleEnded && luffyHp > 0) {
      showElement("luffyStand");
      setPosition("luffyStand", luffyX, luffyY);
    }
  }, 450);
}

timedLoop(150, function() {
  if (battleEnded ||
      luffyHp <= 0 ||
      activeScreen !== "screen7") {
    return;
  }

  if (zoroHp <= 0 || !luffyCanAttack) {
    showElement("luffyStand");
    setPosition("luffyStand", luffyX, luffyY);
    return;
  }

  if (luffyX > x + 40 && !luffyAttacking) {
    // FIX: keep Luffy on the stage instead of walking past the left edge.
    luffyX = Math.max(-100, luffyX - 4);
    luffyFrame++;

    if (luffyFrame > 3) {
      luffyFrame = 1;
    }

    LuffyWalking();
  } else if (luffyX < x - 40 && !luffyAttacking) {
    luffyX = Math.min(270, luffyX + 4);
    luffyFrame++;

    if (luffyFrame > 3) {
      luffyFrame = 1;
    }

    LuffyWalking();
  } else {
    hideElement("Luffyframe1");
    hideElement("Luffyframe2");
    hideElement("Luffyframe3");

    if (!luffyAttacking) {
      luffyAttacking = true;

      var attackChoice = randomNumber(1, 2);
      var attackDamage = 10;

      if (attackChoice === 1) {
        gumgumPistol();
      } else {
        sunGodAttack();
        attackDamage = 20;
      }

      zoroHp = applyHitFromLuffy(
        x,
        zoroHp,
        attackDamage
      );

      updateHealthBars();

      setTimeout(function() {
        luffyAttacking = false;
      }, 1200);
    }
  }
});

// ==========================================
// 10. FALLING FOOD SYSTEM
// ==========================================
var foodList = ["meat1", "meat2", "bento1", "bento2"];
var activeFoods = [];

function hideAllFood() {
  for (var i = 0; i < foodList.length; i++) {
    hideElement(foodList[i]);
    setPosition(foodList[i], 0, -50);
  }

  activeFoods = [];
}

function stopFoodDrops() {
  if (foodDropTimer !== null) {
    clearTimeout(foodDropTimer);
    foodDropTimer = null;
  }

  hideAllFood();
}

function startFoodDrops() {
  stopFoodDrops();
  dropRandomFood();
}

function dropRandomFood() {
  foodDropTimer = null;

  // FIX: the drop chain stops when the fight is over instead of rescheduling
  // itself forever in the background.
  if (activeScreen !== "screen7" || battleEnded) {
    return;
  }

  var availableFood = [];

  for (var i = 0; i < foodList.length; i++) {
    if (activeFoods.indexOf(foodList[i]) === -1) {
      availableFood.push(foodList[i]);
    }
  }

  if (availableFood.length > 0) {
    var randomIndex =
      randomNumber(0, availableFood.length - 1);

    var chosenFood = availableFood[randomIndex];
    var randomX = randomNumber(10, 270);

    setPosition(chosenFood, randomX, -50);
    showElement(chosenFood);
    activeFoods.push(chosenFood);
  }

  var nextDropTime = randomNumber(500, 2500);
  foodDropTimer = setTimeout(
    dropRandomFood,
    nextDropTime
  );
}

timedLoop(30, function() {
  if (activeScreen !== "screen7" || battleEnded) {
    return;
  }

  for (var i = activeFoods.length - 1; i >= 0; i--) {
    var foodId = activeFoods[i];
    var currentX = getXPosition(foodId);
    var currentY = getYPosition(foodId);
    var newY = currentY + 5;

    setPosition(foodId, currentX, newY);

    if (Math.abs(currentX - x) < 40 &&
        Math.abs(newY - y) < 40 &&
        zoroHp > 0) {
      zoroHp += 15;
      zoroHp = Math.min(zoroHp, zoroMaxHp);

      addZoroSpecial(15);
      playSFX(sfx.foodPickup);
      updateHealthBars();

      hideElement(foodId);
      setPosition(foodId, currentX, -50);
      activeFoods.splice(i, 1);
      continue;
    }

    if (newY > 450) {
      hideElement(foodId);
      setPosition(foodId, currentX, -50);
      activeFoods.splice(i, 1);
    }
  }
});
