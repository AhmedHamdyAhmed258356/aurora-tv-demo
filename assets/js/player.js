/* Aurora TV — the player.
   HLS through hls.js where MSE exists, native HLS where it does not (Tizen,
   webOS and Android TV all ship one of the two). Quality is a real rendition
   switch, not a label; subtitles come from the stream or a sidecar VTT. */
(function (global) {
  "use strict";

  var Player = {
    root: null,
    video: null,
    refs: {},
    hls: null,
    native: false,
    open: false,
    type: "vod",
    item: null,
    channel: null,
    levels: [],
    levelIndex: -1,
    subtitles: [],
    subtitleIndex: -1,
    ui: "hidden",
    menu: null,
    focusItems: [],
    focusIndex: 0,
    timer: null,
    saveTimer: null,
    errorVisible: false,
    startAt: 0,
    _bound: false,

    init: function () {
      var self = this;
      this.root = U.$("#player");
      this.video = U.$("#video");
      this.refs = {
        title: U.$("#playerTitle"),
        kicker: U.$("#playerKicker"),
        nowNext: U.$("#playerNowNext"),
        liveBadge: U.$("#playerLiveBadge"),
        qualityBadge: U.$("#playerQualityBadge"),
        controls: U.$("#playerControls"),
        big: U.$("#playerBig"),
        progressWrap: U.$("#progressWrap"),
        played: U.$("#progressPlayed"),
        buffer: U.$("#progressBuffer"),
        knob: U.$("#progressKnob"),
        timeCurrent: U.$("#timeCurrent"),
        timeRemaining: U.$("#timeRemaining"),
        play: U.$("#ctlPlay"),
        playLabel: U.$("#ctlPlayLabel"),
        quality: U.$("#ctlQuality"),
        qualityLabel: U.$("#ctlQualityLabel"),
        subs: U.$("#ctlSubs"),
        subsLabel: U.$("#ctlSubsLabel"),
        subsOverlay: U.$("#playerSubs"),
        menu: U.$("#playerMenu"),
        menuTitle: U.$("#playerMenuTitle"),
        menuList: U.$("#playerMenuList"),
        error: U.$("#playerError"),
        errorTitle: U.$("#playerErrorTitle"),
        errorMessage: U.$("#playerErrorMessage"),
        retry: U.$("#playerRetry"),
        back: U.$("#playerBack")
      };

      this.refs.play.addEventListener("click", function () {
        self.togglePlay();
      });
      this.refs.big.addEventListener("click", function () {
        self.togglePlay();
      });
      U.$("#ctlBack10").addEventListener("click", function () {
        self.seek(-10);
      });
      U.$("#ctlFwd10").addEventListener("click", function () {
        self.seek(10);
      });
      this.refs.quality.addEventListener("click", function () {
        self.openMenu("quality");
      });
      this.refs.subs.addEventListener("click", function () {
        self.openMenu("subtitles");
      });
      this.refs.retry.addEventListener("click", function () {
        self.retry();
      });
      this.refs.back.addEventListener("click", function () {
        self.close();
      });

      U.$("#progressWrap").addEventListener("click", function (event) {
        if (self.type === "channel" || !isFinite(self.video.duration)) return;
        var rect = this.getBoundingClientRect();
        var ratio = (event.clientX - rect.left) / rect.width;
        self.video.currentTime = Math.max(0, Math.min(self.video.duration, ratio * self.video.duration));
        self.showUI();
      });

      this.bindVideo();

      if (!this._bound) {
        this._bound = true;
        document.addEventListener("keydown", this.onKeyDown.bind(this), true);
      }
    },

    bindVideo: function () {
      var self = this;
      var video = this.video;
      /* A seek can land inside a cue without a cuechange event, so the
         overlay is repainted on seek and on time updates too. */
      video.addEventListener("seeked", function () {
        if (self.subtitleTrack) self.paintCues();
      });
      video.addEventListener("timeupdate", function () {
        if (self.subtitleTrack) self.paintCues();
      });

      video.addEventListener("play", function () {
        self.root.classList.add("is-playing");
        self.root.classList.remove("is-paused");
        self.refs.playLabel.textContent = I18N.t("player.paused");
      });
      video.addEventListener("pause", function () {
        self.root.classList.remove("is-playing");
        self.root.classList.add("is-paused");
        self.refs.playLabel.textContent = I18N.t("player.playing");
      });
      video.addEventListener("timeupdate", function () {
        self.updateProgress();
        var now = Date.now();
        if (self.type === "vod" && now - self.saveTimer > 5000) {
          self.saveTimer = now;
          Store.setProgress(self.item.id, video.currentTime, video.duration);
        }
      });
      video.addEventListener("progress", function () {
        self.updateBuffer();
      });
      video.addEventListener("loadedmetadata", function () {
        self.buildSubtitleList();
        if (self.type === "vod" && self.startAt > 0 && self.startAt < video.duration - 5) {
          try {
            video.currentTime = self.startAt;
          } catch (e) {}
        }
        self.updateProgress();
      });
      video.addEventListener("ended", function () {
        if (self.type === "vod" && self.item) Store.clearProgress(self.item.id);
        self.showUI();
        self.setBarFocus(0);
      });
      video.addEventListener("error", function () {
        if (!self.hls) self.showError();
      });
    },

    /* ------------------------------------------------------------- opening */

    openVideo: function (video) {
      var self = this;
      var progress = Store.getProgress(video.id);
      var canResume =
        progress &&
        progress.t > ((global.TV_CONFIG && global.TV_CONFIG.resumeThresholdSec) || 8) &&
        (!progress.duration || progress.t < progress.duration - 20);

      if (canResume) {
        Dialog.open({
          title: I18N.t("player.resumeTitle"),
          body: I18N.t("player.resumeBody", U.fmtTime(progress.t)),
          facts: [video.title[I18N.lang] || video.title.en, U.fmtDuration(video.durationSec)],
          actions: [
            {
              label: I18N.t("common.resume") + " · " + U.fmtTime(progress.t),
              variant: "primary",
              onSelect: function () {
                self.start({ type: "vod", item: video, startAt: progress.t });
              }
            },
            {
              label: I18N.t("common.startOver"),
              onSelect: function () {
                self.start({ type: "vod", item: video, startAt: 0 });
              }
            }
          ],
          onCancel: function () {
            self.start({ type: "vod", item: video, startAt: 0 });
          }
        });
        return;
      }
      this.start({ type: "vod", item: video, startAt: 0 });
    },

    openChannel: function (channel) {
      this.start({ type: "channel", item: channel, startAt: 0 });
    },

    start: function (opts) {
      this.open = true;
      this.type = opts.type;
      this.item = opts.item;
      this.channel = opts.type === "channel" ? opts.item : null;
      this.startAt = opts.startAt || 0;
      this.ui = "hidden";
      this.menu = null;
      this.errorVisible = false;
      this.refs.error.hidden = true;
      this.refs.menu.hidden = true;
      this.levels = [];
      this.levelIndex = -1;
      this.subtitles = [];
      this.subtitleIndex = -1;

      Focus.enabled = false;
      Focus.clear();

      this.root.hidden = false;
      this.root.classList.remove("is-live", "is-vod");
      this.root.classList.add(this.type === "channel" ? "is-live" : "is-vod");
      this.root.classList.remove("is-ui", "is-playing");
      this.root.classList.add("is-paused");

      this.paintHeader();
      this.clearTextTracks();
      this.applySidecarSubtitles();
      this.initStream();
      this.updateQualityBadge();
      this.updateSubsLabel();
      this.updateProgress();
      this.setBarFocus(0);
      this.showUI();
      this.scheduleHide();
    },

    paintHeader: function () {
      var item = this.item;
      if (this.type === "channel") {
        this.refs.kicker.textContent = I18N.t("player.channel", item.number) + " · " + I18N.pick(Api.categoryName(item.category));
        this.refs.title.textContent = I18N.pick(item.name);
        var pair = Api.nowNext(item.id, new Date());
        var nowText = pair.now ? I18N.pick(pair.now.title) : "";
        var nextText = pair.next ? I18N.t("player.upNext", I18N.pick(pair.next.title)) : "";
        this.refs.nowNext.textContent = nowText ? nowText + (nextText ? "  ·  " + nextText : "") : nextText;
        this.refs.liveBadge.hidden = false;
      } else {
        this.refs.kicker.textContent = I18N.pick(Api.categoryName(item.category));
        this.refs.title.textContent = I18N.pick(item.title);
        this.refs.nowNext.textContent = [item.year, U.fmtDuration(item.durationSec), item.rating].filter(Boolean).join("  ·  ");
        this.refs.liveBadge.hidden = true;
      }
    },

    streamUrl: function () {
      var stream = (this.item && this.item.stream) || {};
      return stream.hls || stream.url || "";
    },

    initStream: function () {
      var self = this;
      this.destroyStream();
      this.native = false;
      var url = this.streamUrl();
      if (!url) {
        this.showError(I18N.t("player.errorBody"));
        return;
      }

      if (global.Hls && global.Hls.isSupported()) {
        this.hls = new global.Hls({
          enableWorker: true,
          lowLatencyMode: false,
          backBufferLength: 90,
          maxBufferLength: 24
        });
        this.hls.on(global.Hls.Events.MANIFEST_PARSED, function () {
          self.buildLevels();
          self.applyDefaultQuality();
          self.play();
        });
        this.hls.on(global.Hls.Events.LEVEL_SWITCHED, function (event, data) {
          self.updateQualityBadge(data.level);
        });
        this.hls.on(global.Hls.Events.SUBTITLE_TRACKS_UPDATED, function () {
          self.buildSubtitleList();
        });
        this.hls.on(global.Hls.Events.ERROR, function (event, data) {
          if (data && data.fatal) self.onFatal(data);
        });
        this.hls.loadSource(url);
        this.hls.attachMedia(this.video);
      } else if (this.video.canPlayType("application/vnd.apple.mpegurl")) {
        this.native = true;
        this.video.src = url;
        this.video.load();
        this.play();
      } else {
        this.showError(I18N.t("player.errorBody"));
      }
    },

    destroyStream: function () {
      if (this.hls) {
        try {
          this.hls.destroy();
        } catch (e) {}
        this.hls = null;
      }
      try {
        this.video.removeAttribute("src");
        this.video.load();
      } catch (e) {}
    },

    play: function () {
      var self = this;
      var promise = this.video.play();
      if (promise && promise.catch) {
        promise.catch(function () {
          self.root.classList.remove("is-playing");
          self.root.classList.add("is-paused");
        });
      }
    },

    onFatal: function (data) {
      if (data.type === global.Hls.ErrorTypes.NETWORK_ERROR && this.hls) {
        this.hls.startLoad();
        return;
      }
      if (data.type === global.Hls.ErrorTypes.MEDIA_ERROR && this.hls) {
        this.hls.recoverMediaError();
        return;
      }
      this.showError(I18N.t("player.errorBody"));
    },

    showError: function (message) {
      this.errorVisible = true;
      this.refs.errorTitle.textContent = I18N.t("player.errorTitle");
      this.refs.errorMessage.textContent = message || I18N.t("player.errorBody");
      this.refs.error.hidden = false;
      this.root.classList.add("is-ui");
      this.focusItems = [this.refs.retry, this.refs.back];
      this.focusIndex = 0;
      this.paintFocus();
    },

    retry: function () {
      this.errorVisible = false;
      this.refs.error.hidden = true;
      this.initStream();
      this.showUI();
    },

    /* ------------------------------------------------------------- quality */

    buildLevels: function () {
      var self = this;
      if (!this.hls || !this.hls.levels) {
        this.levels = [];
        return;
      }
      this.levels = this.hls.levels
        .map(function (level, index) {
          return {
            index: index,
            height: level.height || 0,
            bitrate: level.bitrate || 0,
            label: self.levelLabel(level)
          };
        })
        .sort(function (a, b) {
          return b.height - a.height || b.bitrate - a.bitrate;
        });
    },

    levelLabel: function (level) {
      var parts = [];
      if (level.height) parts.push(level.height + "p");
      if (level.bitrate) parts.push((level.bitrate / 1000000).toFixed(1) + " Mbps");
      return parts.length ? parts.join(" · ") : "Level " + (level.index + 1);
    },

    applyDefaultQuality: function () {
      var pref = Store.state.quality || "auto";
      if (!this.hls) return;
      if (pref === "auto") {
        this.hls.currentLevel = -1;
        this.levelIndex = -1;
      } else {
        var target = parseInt(pref, 10);
        var best = null;
        this.levels.forEach(function (level) {
          if (level.height && level.height <= target) {
            if (!best || level.height > best.height) best = level;
          }
        });
        if (best) {
          this.hls.currentLevel = best.index;
          this.levelIndex = best.index;
        } else {
          this.hls.currentLevel = -1;
          this.levelIndex = -1;
        }
      }
      this.updateQualityBadge();
    },

    updateQualityBadge: function (switchedLevel) {
      var label = I18N.t("player.auto");
      if (this.hls) {
        var index = this.hls.currentLevel;
        if (index === undefined || index === null) index = -1;
        if (index >= 0 && this.hls.levels[index]) {
          label = this.hls.levels[index].height ? this.hls.levels[index].height + "p" : label;
        } else {
          var auto = this.hls.autoLevelEnabled ? this.hls.loadLevel : switchedLevel;
          if (auto !== undefined && auto !== null && this.hls.levels[auto]) {
            var level = this.hls.levels[auto];
            label = I18N.t("player.auto") + (level.height ? " " + level.height + "p" : "");
          }
        }
      } else if (this.native) {
        label = I18N.t("player.auto");
      }
      this.refs.qualityBadge.textContent = label;
      this.refs.qualityLabel.textContent = I18N.t("player.quality");
    },

    /* ----------------------------------------------------------- subtitles */

    clearTextTracks: function () {
      var tracks = U.$$("track", this.video);
      tracks.forEach(function (track) {
        if (track.parentNode) track.parentNode.removeChild(track);
      });
      this.clearSubtitleOverlay();
    },

    applySidecarSubtitles: function () {
      var self = this;
      if (this.type !== "vod" || !this.item || !this.item.subtitles) return;
      this.item.subtitles.forEach(function (sub, index) {
        var track = document.createElement("track");
        track.kind = "subtitles";
        track.label = I18N.pick(sub.label) || sub.lang;
        track.srclang = sub.lang;
        track.src = sub.src;
        if (sub.default && index === 0) track.default = true;
        self.video.appendChild(track);
      });
    },

    buildSubtitleList: function () {
      var list = [];
      /* Tracks the page itself attaches (sidecar WebVTT) come first: they are
         the ones a viewer can rely on. Stream-provided tracks follow. */
      var textTracks = this.video.textTracks || [];
      for (var i = 0; i < textTracks.length; i++) {
        list.push({
          label: textTracks[i].label || textTracks[i].language || "Track " + (i + 1),
          kind: "text",
          index: i
        });
      }
      if (this.hls && this.hls.subtitleTracks) {
        this.hls.subtitleTracks.forEach(function (track, index) {
          list.push({
            label: track.name || track.lang || "Track " + (index + 1),
            kind: "hls",
            index: index
          });
        });
      }
      this.subtitles = list;
      /* A stream with no text tracks says so on the control itself instead of
         opening an empty menu. */
      var hasTracks = list.length > 0;
      this.refs.subs.classList.toggle("is-empty", !hasTracks);
      this.refs.subs.setAttribute("aria-disabled", hasTracks ? "false" : "true");
      this.updateSubsLabel();
    },

    updateSubsLabel: function () {
      var label = I18N.t("common.off");
      if (this.subtitleIndex >= 0 && this.subtitles[this.subtitleIndex]) {
        label = this.subtitles[this.subtitleIndex].label;
      }
      this.refs.subsLabel.textContent = I18N.t("player.subtitles");
      this.refs.subs.setAttribute("data-subs", label);
    },

    /* Cues are drawn by the player itself: the browser's own rendering is
       sized for a laptop, cannot be kept clear of the controls, and gives no
       hook to assert against. Tracks run in "hidden" mode so their cue events
       still fire, and the text lands in #playerSubs. */
    paintCues: function () {
      var overlay = this.refs.subsOverlay;
      if (!overlay) return;
      var track = this.subtitleTrack || null;
      var text = "";
      var rtl = false;
      if (track && track.cues) {
        /* Pick the cue by time rather than reading activeCues: the browser
           only refreshes those while the media is playing, so a seek or a
           paused frame would otherwise show nothing. */
        var now = this.video.currentTime || 0;
        for (var i = 0; i < track.cues.length; i++) {
          var cue = track.cues[i];
          if (cue.startTime <= now && cue.endTime >= now) {
            text += (text ? "\n" : "") + cue.text;
          }
        }
        var lang = (track.language || "").toLowerCase();
        rtl = lang.indexOf("ar") === 0 || lang.indexOf("he") === 0 || /[\u0600-\u06FF]/.test(text);
      }
      text = text.replace(/<[^>]*>/g, "").trim();
      if (!text) {
        overlay.hidden = true;
        overlay.textContent = "";
        return;
      }
      overlay.textContent = text;
      overlay.dir = rtl ? "rtl" : "ltr";
      overlay.hidden = false;
    },

    clearSubtitleOverlay: function () {
      this.subtitleTrack = null;
      if (this.refs.subsOverlay) {
        this.refs.subsOverlay.hidden = true;
        this.refs.subsOverlay.textContent = "";
      }
    },

    applySubtitle: function (entryIndex) {
      var self = this;
      var textTracks = this.video.textTracks || [];
      for (var i = 0; i < textTracks.length; i++) {
        textTracks[i].mode = "disabled";
        textTracks[i].oncuechange = null;
      }
      if (this.hls) this.hls.subtitleTrack = -1;
      this.clearSubtitleOverlay();

      if (entryIndex < 0 || !this.subtitles[entryIndex]) {
        this.subtitleIndex = -1;
        this.updateSubsLabel();
        Toast.show(I18N.t("player.subsOff"));
        return;
      }
      var entry = this.subtitles[entryIndex];
      if (entry.kind === "hls" && this.hls) {
        this.hls.subtitleTrack = entry.index;
      } else if (textTracks[entry.index]) {
        var track = textTracks[entry.index];
        track.mode = "hidden";
        this.subtitleTrack = track;
        track.oncuechange = function () {
          self.paintCues();
        };
        /* The cue list arrives asynchronously; repaint when it does. */
        track.addEventListener("load", function () {
          self.paintCues();
        });
        self.paintCues();
        global.setTimeout(function () {
          if (self.subtitleTrack === track) self.paintCues();
        }, 300);
      }
      this.subtitleIndex = entryIndex;
      this.updateSubsLabel();
      Toast.show(I18N.t("player.subsOn", entry.label));
    },

    /* --------------------------------------------------------------- menu */

    openMenu: function (kind) {
      var self = this;
      if (kind === "subtitles" && !this.subtitles.length) {
        Toast.show(I18N.t("player.noSubs"));
        return;
      }
      this.menu = { kind: kind, items: [] };
      if (kind === "quality") {
        this.menu.items.push({
          label: I18N.t("player.auto"),
          selected: this.levelIndex === -1,
          apply: function () {
            if (self.hls) self.hls.currentLevel = -1;
            self.levelIndex = -1;
            self.updateQualityBadge();
            Toast.show(I18N.t("player.qualityChanged", I18N.t("player.auto")));
          }
        });
        if (!this.levels.length) {
          this.menu.items.push({
            label: I18N.t("player.noLevels"),
            disabled: true,
            selected: true
          });
        }
        this.levels.forEach(function (level) {
          self.menu.items.push({
            label: level.label,
            selected: self.levelIndex === level.index,
            apply: function () {
              if (self.hls) self.hls.currentLevel = level.index;
              self.levelIndex = level.index;
              self.updateQualityBadge();
              Toast.show(I18N.t("player.qualityChanged", level.label));
            }
          });
        });
        this.refs.menuTitle.textContent = I18N.t("player.quality");
      } else {
        this.menu.items.push({
          label: I18N.t("common.off"),
          selected: this.subtitleIndex === -1,
          apply: function () {
            self.applySubtitle(-1);
          }
        });
        if (!this.subtitles.length) {
          this.menu.items.push({
            label: I18N.t("player.noSubs"),
            disabled: true
          });
        }
        this.subtitles.forEach(function (entry, index) {
          self.menu.items.push({
            label: entry.label,
            selected: self.subtitleIndex === index,
            apply: function () {
              self.applySubtitle(index);
            }
          });
        });
        this.refs.menuTitle.textContent = I18N.t("player.subtitles");
      }

      this.refs.menuList.innerHTML = this.menu.items
        .map(function (item, index) {
          return (
            '<li class="player-menu-item' +
            (item.selected ? " is-selected" : "") +
            (item.disabled ? " is-disabled" : "") +
            '" data-menu-index="' + index + '"><span>' + U.esc(item.label) + '</span><span class="tick">✓</span></li>'
          );
        })
        .join("");

      var selectedIndex = 0;
      for (var i = 0; i < this.menu.items.length; i++) {
        if (this.menu.items[i].selected) {
          selectedIndex = i;
          break;
        }
      }
      this.refs.menu.hidden = false;
      this.ui = "menu";
      this.focusIndex = selectedIndex;
      this.focusItems = U.$$(".player-menu-item", this.refs.menuList);
      /* A pointer click is the same choice as OK on the remote. */
      this.focusItems.forEach(function (item, index) {
        item.addEventListener("click", function () {
          self.focusIndex = index;
          self.chooseMenuItem();
        });
      });
      this.paintFocus();
      this.root.classList.add("is-ui");
      this.cancelHide();
    },

    closeMenu: function () {
      this.menu = null;
      this.refs.menu.hidden = true;
      this.ui = "bar";
      this.setBarFocus(0);
      this.scheduleHide();
    },

    chooseMenuItem: function () {
      if (!this.menu) return;
      var item = this.menu.items[this.focusIndex];
      if (!item || item.disabled) return;
      if (item.apply) item.apply();
      this.closeMenu();
    },

    /* --------------------------------------------------------------- focus */

    setBarFocus: function (index) {
      /* Only the controls that do something for this source are focusable. */
      var live = this.type === "channel";
      this.focusItems = [
        this.refs.play
      ];
      if (!live) {
        this.focusItems.push(U.$("#ctlBack10"), U.$("#ctlFwd10"));
      }
      this.focusItems.push(this.refs.quality, this.refs.subs);
      this.focusIndex = Math.max(0, Math.min(index, this.focusItems.length - 1));
      this.paintFocus();
    },

    paintFocus: function () {
      var self = this;
      this.focusItems.forEach(function (el, index) {
        if (!el) return;
        if (index === self.focusIndex) el.classList.add("is-focused");
        else el.classList.remove("is-focused");
      });
    },

    /* ---------------------------------------------------------------- time */

    updateProgress: function () {
      var video = this.video;
      var duration = video.duration;
      var current = video.currentTime || 0;
      if (this.type === "channel") {
        this.refs.timeCurrent.textContent = I18N.t("common.live");
        this.refs.timeRemaining.textContent = "";
        return;
      }
      if (!isFinite(duration) || duration <= 0) return;
      var ratio = Math.min(1, current / duration);
      this.refs.played.style.width = ratio * 100 + "%";
      this.refs.knob.style.insetInlineStart = ratio * 100 + "%";
      this.refs.timeCurrent.textContent = U.fmtTime(current);
      this.refs.timeRemaining.textContent = "-" + U.fmtTime(duration - current);
    },

    updateBuffer: function () {
      var video = this.video;
      if (this.type === "channel" || !isFinite(video.duration) || !video.buffered.length) return;
      var end = video.buffered.end(video.buffered.length - 1);
      this.refs.buffer.style.width = Math.min(100, (end / video.duration) * 100) + "%";
    },

    /* ------------------------------------------------------------- actions */

    togglePlay: function () {
      if (this.video.paused) this.play();
      else this.video.pause();
      this.showUI();
      this.setBarFocus(0);
    },

    seek: function (delta) {
      if (this.type === "channel") return;
      var video = this.video;
      if (!isFinite(video.duration)) return;
      video.currentTime = Math.max(0, Math.min(video.duration - 1, video.currentTime + delta));
      this.showUI();
    },

    /* ------------------------------------------------------------- the UI */

    showUI: function () {
      this.ui = this.ui === "menu" ? "menu" : "bar";
      this.root.classList.add("is-ui");
      if (this.ui === "bar") {
        this.setBarFocus(this.focusIndex);
        this.scheduleHide();
      }
    },

    hideUI: function () {
      if (this.ui === "menu" || this.errorVisible) return;
      this.ui = "hidden";
      this.root.classList.remove("is-ui");
      this.focusItems.forEach(function (el) {
        if (el) el.classList.remove("is-focused");
      });
    },

    scheduleHide: function () {
      var self = this;
      this.cancelHide();
      this.timer = setTimeout(function () {
        if (self.ui === "bar" && !self.video.paused) self.hideUI();
      }, (global.TV_CONFIG && global.TV_CONFIG.controlsTimeoutMs) || 5000);
    },

    cancelHide: function () {
      if (this.timer) {
        clearTimeout(this.timer);
        this.timer = null;
      }
    },

    /* ------------------------------------------------------------ keyboard */

    onKeyDown: function (event) {
      if (!this.open) return;
      if (Dialog.isOpen()) return;

      var key = event.key;
      var code = event.keyCode;
      var handled = true;

      if (this.errorVisible) {
        if (key === "ArrowLeft" || key === "ArrowRight" || key === "ArrowUp" || key === "ArrowDown") {
          this.focusIndex = this.focusIndex === 0 ? 1 : 0;
          this.paintFocus();
        } else if (key === "Enter" || key === " " || code === 13) {
          this.focusItems[this.focusIndex].click();
        } else if (Focus.isBackKey(event)) {
          this.close();
        } else {
          handled = false;
        }
        if (handled) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
        return;
      }

      if (this.ui === "menu") {
        if (key === "ArrowUp" || key === "ArrowDown") {
          var step = key === "ArrowUp" ? -1 : 1;
          var next = this.focusIndex + step;
          if (next >= 0 && next < this.focusItems.length) {
            this.focusIndex = next;
            this.paintFocus();
          }
        } else if (key === "Enter" || key === " " || code === 13) {
          this.chooseMenuItem();
        } else if (Focus.isBackKey(event) || key === "ArrowLeft") {
          this.closeMenu();
        } else if (key === "ArrowRight") {
          /* nothing: the menu owns the right edge */
        } else {
          handled = false;
        }
        if (handled) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
        return;
      }

      if (this.ui === "bar") {
        if (key === "ArrowLeft" || key === "ArrowRight") {
          var delta = key === "ArrowLeft" ? -1 : 1;
          var index = this.focusIndex + delta;
          if (index >= 0 && index < this.focusItems.length) {
            this.focusIndex = index;
            this.paintFocus();
          }
          this.scheduleHide();
        } else if (key === "Enter" || key === " " || code === 13) {
          var focused = this.focusItems[this.focusIndex];
          if (focused) focused.click();
        } else if (key === "ArrowDown" || Focus.isBackKey(event)) {
          this.hideUI();
        } else if (key === "ArrowUp") {
          this.scheduleHide();
        } else {
          handled = false;
        }
        if (handled) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
        return;
      }

      /* no chrome on screen */
      if (key === "Enter" || key === " " || code === 13) {
        this.togglePlay();
      } else if (key === "ArrowLeft") {
        this.seek(-10);
      } else if (key === "ArrowRight") {
        this.seek(10);
      } else if (key === "ArrowUp") {
        this.showUI();
      } else if (key === "ArrowDown") {
        this.showUI();
      } else if (Focus.isBackKey(event)) {
        this.close();
      } else if (key === "MediaPlayPause" || code === 179 || code === 415) {
        this.togglePlay();
      } else {
        handled = false;
      }
      if (handled) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },

    /* --------------------------------------------------------------- close */

    back: function () {
      if (this.ui === "menu") this.closeMenu();
      else if (this.ui === "bar") this.hideUI();
      else this.close();
    },

    isOpen: function () {
      return this.open;
    },

    close: function () {
      if (!this.open) return;
      if (this.type === "vod" && this.item) {
        Store.setProgress(this.item.id, this.video.currentTime, this.video.duration);
      }
      this.cancelHide();
      this.destroyStream();
      this.clearTextTracks();
      this.open = false;
      this.item = null;
      this.channel = null;
      this.menu = null;
      this.errorVisible = false;
      this.refs.error.hidden = true;
      this.refs.menu.hidden = true;
      this.root.hidden = true;
      this.root.classList.remove("is-ui", "is-playing", "is-live", "is-vod");
      Focus.enabled = true;
      Focus.revalidate();
      if (global.App && App.onPlayerClosed) App.onPlayerClosed();
    }
  };

  global.Player = Player;
})(window);
