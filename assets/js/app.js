/* Aurora TV — the shell: boot, routing, the rail, the clock and the back key.
   Routes are hash-based so the whole app runs from static files. */
(function (global) {
  "use strict";

  var ROUTES = [
    { id: "home", hash: "#/home", label: "nav.home", icon: "home" },
    { id: "live", hash: "#/live", label: "nav.live", icon: "live" },
    { id: "guide", hash: "#/guide", label: "nav.guide", icon: "guide" },
    { id: "library", hash: "#/library", label: "nav.library", icon: "library" },
    { id: "search", hash: "#/search", label: "nav.search", icon: "search" },
    { id: "favourites", hash: "#/favourites", label: "nav.favourites", icon: "heart" },
    { id: "settings", hash: "#/settings", label: "nav.settings", icon: "settings" }
  ];

  var App = {
    screen: null,
    cleanup: null,
    depth: 0,
    clockTimer: null,

    boot: function () {
      var self = this;
      Store.load();
      I18N.setLang(Store.state.lang || (global.TV_CONFIG.defaults.lang || "en"));

      Dialog.init();
      Player.init();
      Focus.init();
      Focus.onBack = function () {
        self.back();
      };

      this.paintRail();
      this.paintChrome();

      /* Nothing may leave the viewer on the boot screen. If the data source
         has not answered in nine seconds, boot on the catalogue that ships
         inside the bundle and say so in the rail. */
      var settled = false;
      var finishBoot = function () {
        settled = true;
        self.startClock();
        self.paintChrome();
        self.render();
        var boot = U.$("#boot");
        boot.classList.add("is-done");
        setTimeout(function () {
          boot.hidden = true;
        }, 320);
      };

      var watchdog = setTimeout(function () {
        if (settled) return;
        settled = true;
        try {
          Api.data = Dataset.build(Dataset.fallback(), new Date());
          Api.fallbackUsed = true;
          finishBoot();
        } catch (error) {
          self.bootError(error);
        }
      }, 9000);

      Api.init(global.TV_CONFIG)
        .then(function () {
          if (settled) return;
          clearTimeout(watchdog);
          finishBoot();
        })
        .catch(function (error) {
          if (settled) return;
          clearTimeout(watchdog);
          /* A broken data source still should not be a black screen: fall back
             to the bundled catalogue and report the failure in the console. */
          try {
            Api.data = Dataset.build(Dataset.fallback(), new Date());
            Api.fallbackUsed = true;
            if (global.console) console.warn("Aurora TV: data source failed, using the bundled sample.", error);
            finishBoot();
          } catch (inner) {
            self.bootError(error);
          }
        });

      document.addEventListener("click", function (event) {
        var target = event.target.closest ? event.target.closest("[data-action]") : null;
        if (!target) return;
        self.onAction(target, event);
      });

      global.addEventListener("popstate", function () {
        self.depth = Math.max(0, self.depth - 1);
        self.render();
      });

      global.addEventListener("resize", U.debounce(function () {
        if (self.screen && (self.screen.key === "guide" || self.screen.key.indexOf("library") === 0)) self.render();
      }, 250));
    },

    startClock: function () {
      var self = this;
      var paint = function () {
        var clock = U.$("#clock");
        if (clock) clock.textContent = U.fmtClock(new Date());
        var sub = U.$("#screenSub");
        if (sub && self.screen) sub.textContent = self.screen.sub || "";
      };
      paint();
      this.clockTimer = setInterval(paint, 20000);
    },

    paintChrome: function () {
      var chip = U.$("#langChip");
      if (chip) chip.textContent = I18N.lang === "ar" ? "AR" : "EN";
      var status = U.$("#railStatus");
      if (status) status.classList.toggle("is-demo", Api.mode === "demo");
      var statusText = U.$("#railStatusText");
      if (statusText) {
        statusText.textContent = Api.fallbackUsed
          ? I18N.t("settings.modeFallback")
          : Api.mode === "demo"
            ? I18N.t("settings.modeDemo")
            : I18N.t("settings.modeLive");
      }
      var version = U.$("#railVersion");
      if (version) version.textContent = "v" + global.TV_CONFIG.version;
    },

    paintRail: function () {
      var nav = U.$("#railNav");
      if (!nav) return;
      nav.innerHTML = ROUTES.map(function (route) {
        return (
          '<button type="button" class="rail-item" data-focusable data-focus-id="nav-' + route.id + '"' +
          ' data-action="route" data-route="' + route.hash + '">' +
          U.icon(route.icon) +
          "<span>" + U.esc(I18N.t(route.label)) + "</span></button>"
        );
      }).join("");
    },

    parse: function (hash) {
      var value = hash || "#/home";
      var parts = value.replace(/^#\/?/, "").split("/");
      var name = parts[0] || "home";
      if (name === "video") return { name: "detail", params: { id: parts[1] } };
      return { name: name, params: {} };
    },

    go: function (hash, opts) {
      if (location.hash === hash) {
        this.render();
        return;
      }
      if (opts && opts.replace) {
        history.replaceState(null, "", hash);
      } else {
        history.pushState(null, "", hash);
        this.depth++;
      }
      this.render();
    },

    back: function () {
      if (Dialog.isOpen()) {
        Dialog.cancel();
        return;
      }
      if (Player.isOpen()) {
        Player.back();
        return;
      }
      if (this.depth > 0) {
        history.back();
      }
    },

    rerender: function () {
      this.render();
    },

    render: function () {
      var parsed = this.parse(location.hash);
      var factory = Screens[parsed.name] || Screens.home;
      if (typeof this.cleanup === "function") {
        this.cleanup();
        this.cleanup = null;
      }
      var screen;
      try {
        screen = factory(parsed.params);
      } catch (error) {
        this.showFatal(error);
        return;
      }
      this.screen = screen;

      var host = U.$("#screen");
      U.$("#app").hidden = false;
      host.innerHTML = screen.html;
      host.classList.remove("is-entering");
      /* force reflow so the animation replays on every route */
      void host.offsetWidth;
      host.classList.add("is-entering");

      var hintKeys = {
        home: "hint.list",
        live: "hint.list",
        library: "hint.list",
        favourites: "hint.list",
        detail: "hint.list",
        search: "hint.nav",
        guide: "hint.guide",
        settings: "hint.settings",
        server: "hint.server"
      };
      var hintEl = U.$("#hintLine");
      if (hintEl) hintEl.textContent = I18N.t(hintKeys[parsed.name] || "hint.list");

      U.$("#screenTitle").textContent = screen.title;
      U.$("#screenSub").textContent = screen.sub || "";
      document.title = "Aurora TV · " + screen.title;

      U.$$(".rail-item").forEach(function (item) {
        var route = item.getAttribute("data-route");
        var active = route === "#/" + parsed.name || (parsed.name === "detail" && route === "#/library");
        item.classList.toggle("is-active", active);
      });

      Focus.scope = null;
      Focus.clear();
      Focus.screenKey = screen.key;

      if (screen.mount) screen.mount(host);

      Focus.restore(screen.key, host);
      if (!Focus.current) {
        var first = Focus.list(host)[0];
        if (first) Focus.set(first, { scroll: false });
      }
    },

    setLanguage: function (lang) {
      Store.setLang(lang);
      I18N.setLang(lang);
      this.paintRail();
      this.paintChrome();
      this.render();
      Focus.set(U.$('[data-focus-id="set-language"]'), { scroll: false });
    },

    onAction: function (target, event) {
      var action = target.getAttribute("data-action");
      var id = target.getAttribute("data-id");

      if (action === "route") {
        this.go(target.getAttribute("data-route"));
      } else if (action === "video") {
        this.go("#/video/" + id);
      } else if (action === "play-video") {
        var video = Api.video(id);
        if (video) Player.openVideo(video);
      } else if (action === "channel") {
        var channel = Api.channel(id);
        if (channel) Player.openChannel(channel);
      } else if (action === "programme") {
        this.showProgramme(id);
      } else if (action === "fav") {
        this.toggleFavourite(target);
      } else if (action === "clear-history") {
        Store.clearProgress();
        Toast.show(I18N.t("settings.cleared"));
      } else if (action === "edit-server") {
        this.go("#/server");
      } else if (action === "open-admin") {
        global.location.href = "admin.html";
      } else if (action === "retry-boot") {
        global.location.reload();
      }
    },

    toggleFavourite: function (button) {
      var type = button.getAttribute("data-type");
      var id = button.getAttribute("data-id");
      var added = Store.toggleFavourite(type, id);
      if (button.classList.contains("btn")) {
        button.innerHTML =
          U.icon(added ? "check" : "plus") +
          "<span>" + U.esc(added ? I18N.t("detail.inFav") : I18N.t("detail.addFav")) + "</span>";
      }
      Toast.show(added ? I18N.t("fav.added") : I18N.t("fav.removed"));
    },

    showProgramme: function (programmeId) {
      var data = Api.data;
      var programme = null;
      for (var i = 0; i < data.epg.length; i++) {
        if (data.epg[i].id === programmeId) {
          programme = data.epg[i];
          break;
        }
      }
      if (!programme) return;
      var channel = Api.channel(programme.channelId);
      var start = new Date(programme.startsAt);
      var end = new Date(programme.endsAt);
      Dialog.open({
        place: "corner",
        title: I18N.pick(programme.title),
        body: I18N.pick(programme.description),
        facts: [
          channel ? I18N.pick(channel.name) : "",
          U.fmtDayTime(start, I18N.lang) + " – " + U.fmtDayTime(end, I18N.lang),
          U.fmtDuration((end - start) / 1000),
          programme.rating || ""
        ].filter(Boolean),
        actions: [
          {
            label: I18N.t("guide.watchChannel"),
            variant: "primary",
            icon: "play",
            onSelect: function () {
              if (channel) Player.openChannel(channel);
            }
          },
          { label: I18N.t("common.close") }
        ]
      });
    },

    onPlayerClosed: function () {
      Focus.revalidate();
    },

    bootError: function (error) {
      var boot = U.$("#boot");
      boot.hidden = true;
      U.$("#app").hidden = false;
      var host = U.$("#screen");
      host.innerHTML =
        '<div class="empty" style="margin-top:3rem"><h3>' + U.esc(I18N.t("error.title")) + "</h3>" +
        "<p>" + U.esc(I18N.t("error.catalog")) + "</p>" +
        '<p class="mono" style="margin-top:.8rem">' + U.esc((error && error.message) || "") + "</p>" +
        '<div class="dialog-actions" style="justify-content:center"><button type="button" class="btn btn-primary" data-focusable data-focus-id="retry-boot" data-action="retry-boot">' +
        U.esc(I18N.t("error.retry")) + "</button></div></div>";
      U.$("#screenTitle").textContent = I18N.t("error.title");
      U.$("#screenSub").textContent = "";
      Focus.screenKey = "error";
      Focus.restore("error");
    },

    showFatal: function (error) {
      this.bootError(error);
    }
  };

  global.App = App;

  document.addEventListener("DOMContentLoaded", function () {
    App.boot();
  });
})(window);
