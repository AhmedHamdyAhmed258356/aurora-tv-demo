/* Aurora TV — every screen. Each returns { key, title, sub, html, mount }.
   Screens are plain functions of Api + Store, so a server change needs no
   screen change. */
(function (global) {
  "use strict";

  var Screens = {};

  /* ------------------------------------------------------------- helpers */

  function esc(value) {
    return U.esc(value);
  }

  function pick(obj) {
    return I18N.pick(obj);
  }

  function metaLine(video) {
    var bits = [];
    if (video.year) bits.push(video.year);
    if (video.durationSec) bits.push(U.fmtDuration(video.durationSec));
    if (video.rating) bits.push(video.rating);
    return bits.join(" · ");
  }

  function videoCard(video) {
    var progress = Store.getProgress(video.id);
    var pct = progress && progress.duration ? Math.min(100, (progress.t / progress.duration) * 100) : 0;
    var title = pick(video.title);
    return (
      '<button type="button" class="card" data-focusable data-focus-id="video-' + esc(video.id) + '"' +
      ' data-action="video" data-id="' + esc(video.id) + '">' +
      '<span class="card-art"><img src="' + esc(video.backdrop || video.poster) + '" alt="" loading="lazy">' +
      (pct
        ? '<span class="card-progress"><span style="width:' + pct.toFixed(1) + '%"></span></span>'
        : "") +
      "</span>" +
      '<span class="card-body"><span class="card-title">' + esc(title) + "</span>" +
      '<span class="card-sub">' + esc(metaLine(video)) + "</span></span>" +
      "</button>"
    );
  }

  function channelTile(channel) {
    var pair = Api.nowNext(channel.id, new Date());
    var nowTitle = pair.now ? pick(pair.now.title) : I18N.t("common.live");
    var pct = 0;
    var timeRange = "";
    if (pair.now) {
      timeRange = U.fmtDayTime(new Date(pair.now.startsAt), I18N.lang) + " – " + U.fmtDayTime(new Date(pair.now.endsAt), I18N.lang);
      var start = new Date(pair.now.startsAt).getTime();
      var end = new Date(pair.now.endsAt).getTime();
      pct = Math.max(2, Math.min(100, ((Date.now() - start) / (end - start)) * 100));
    }
    return (
      '<button type="button" class="channel-tile" data-focusable data-focus-id="channel-' + esc(channel.id) + '"' +
      ' data-action="channel" data-id="' + esc(channel.id) + '">' +
      '<span class="tile-top" style="background:linear-gradient(150deg,' + esc(channel.color) + '33,' + esc(channel.color) + '0d 60%, #0d1118)">' +
      '<span class="tile-num">' + esc(channel.number) + "</span>" +
      '<span class="tile-live">' + esc(I18N.t("common.live")) + "</span>" +
      '<span class="tile-logo" style="background:' + esc(channel.color) + '">' + esc(channel.logoText) + "</span>" +
      "</span>" +
      '<span class="tile-body"><span class="tile-name">' + esc(pick(channel.name)) + "</span>" +
      '<span class="tile-now">' + esc(nowTitle) + "</span>" +
      '<span class="tile-time">' + esc(timeRange) + "</span>" +
      '<span class="tile-bar"><span style="width:' + pct.toFixed(1) + '%"></span></span></span>' +
      "</button>"
    );
  }

  function rowHtml(id, title, cards, hint) {
    if (!cards) return "";
    return (
      '<section class="row" id="' + esc(id) + '">' +
      '<div class="row-head"><h2 class="row-title">' + esc(title) + "</h2>" +
      (hint ? '<span class="row-hint">' + esc(hint) + "</span>" : "") +
      "</div>" +
      '<div class="row-track">' + cards + "</div></section>"
    );
  }

  function findChannel(id) {
    return Api.channel(id);
  }

  /* ---------------------------------------------------------------- home */

  Screens.home = function () {
    var videos = Api.videos();
    var channels = Api.channels();
    var featured = videos.filter(function (v) {
      return v.featured;
    })[0] || videos[0];

    var continueIds = Store.continueWatching().filter(function (id) {
      return !!Api.video(id);
    });
    var continueCards = continueIds
      .slice(0, 10)
      .map(function (id) {
        return videoCard(Api.video(id));
      })
      .join("");

    var liveCards = channels
      .slice(0, 10)
      .map(channelTile)
      .join("");

    function byCategory(category, limit) {
      return videos
        .filter(function (v) {
          return v.category === category;
        })
        .slice(0, limit || 10)
        .map(videoCard)
        .join("");
    }

    var favVideos = Store.favourites("videos")
      .map(function (id) {
        return Api.video(id);
      })
      .filter(Boolean)
      .map(videoCard)
      .join("");

    var html = "";
    if (featured) {
      html +=
        '<section class="hero">' +
        '<div class="hero-art"><img src="' + esc(featured.backdrop || featured.poster) + '" alt=""></div>' +
        '<div class="hero-body">' +
        '<p class="eyebrow">' + esc(I18N.t("home.featured")) + " · " + esc(pick(Api.categoryName(featured.category))) + "</p>" +
        '<h2 class="hero-title">' + esc(pick(featured.title)) + "</h2>" +
        '<div class="meta"><span>' + esc(metaLine(featured)) + "</span></div>" +
        '<p class="hero-desc">' + esc(pick(featured.description)) + "</p>" +
        '<div class="hero-actions">' +
        '<button type="button" class="btn btn-primary" data-focusable data-focus-id="hero-play" data-action="play-video" data-id="' + esc(featured.id) + '">' +
        U.icon("play") + "<span>" + esc(I18N.t("home.watchNow")) + "</span></button>" +
        '<button type="button" class="btn" data-focusable data-focus-id="hero-info" data-action="video" data-id="' + esc(featured.id) + '">' +
        U.icon("info") + "<span>" + esc(I18N.t("home.moreInfo")) + "</span></button>" +
        "</div>" +
        '<div class="hero-poster"><img src="' + esc(featured.poster) + '" alt=""></div>' +
        "</section>";
    }

    html += rowHtml("row-continue", I18N.t("home.continue"), continueCards);
    html += rowHtml("row-live", I18N.t("home.liveNow"), liveCards, I18N.t("home.liveHint"));
    /* One row per category that has enough in it to read as a shelf; a small
       catalogue gets a single row of everything instead of three rows of one. */
    var categoryRows = [
      { id: "movies", label: "home.films" },
      { id: "animation", label: "home.animation" },
      { id: "family", label: "home.family" }
    ].filter(function (entry) {
      return videos.filter(function (v) {
        return v.category === entry.id;
      }).length >= 2;
    });

    if (categoryRows.length) {
      categoryRows.forEach(function (entry) {
        html += rowHtml("row-" + entry.id, I18N.t(entry.label), byCategory(entry.id, 10));
      });
      if (videos.length <= 8) {
        html += rowHtml("row-all", I18N.t("home.allTitles"), videos.map(videoCard).join(""));
      }
    } else {
      html += rowHtml("row-all", I18N.t("home.allTitles"), videos.map(videoCard).join(""));
    }
    html += rowHtml("row-mylist", I18N.t("home.mylist"), favVideos);

    return {
      key: "home",
      title: I18N.t("nav.home"),
      sub: I18N.t("home.sub"),
      html: html
    };
  };

  /* ---------------------------------------------------------------- live */

  Screens.live = function () {
    var channels = Api.channels();
    var html =
      '<div class="chips">' +
      '<button type="button" class="chip" data-focusable data-focus-id="live-guide" data-action="route" data-route="#/guide">' +
      esc(I18N.t("live.openGuide")) + "</button></div>" +
      '<div class="grid grid-channels">' +
      channels.map(channelTile).join("") +
      "</div>";
    return {
      key: "live",
      title: I18N.t("nav.live"),
      sub: I18N.t("live.sub"),
      html: html
    };
  };

  /* --------------------------------------------------------------- guide */

  function guideWindow() {
    var now = new Date();
    var start = new Date(now.getTime() - 120 * 60000);
    start.setMinutes(Math.floor(start.getMinutes() / 30) * 30, 0, 0);
    var end = new Date(start.getTime() + 12 * 3600 * 1000);
    return { start: start, end: end, now: now };
  }

  function pxPerMinute() {
    var root = parseFloat(global.getComputedStyle(document.documentElement).fontSize) || 20;
    return root * 0.26;
  }

  Screens.guide = function () {
    var win = guideWindow();
    var channels = Api.channels();
    var scale = pxPerMinute();
    var rootPx = parseFloat(global.getComputedStyle(document.documentElement).fontSize) || 20;
    var channelCol = rootPx * 14;
    var totalMinutes = (win.end.getTime() - win.start.getTime()) / 60000;
    var width = totalMinutes * scale;

    var ruler = "";
    for (var m = 0; m < totalMinutes; m += 30) {
      var slot = new Date(win.start.getTime() + m * 60000);
      ruler +=
        '<span class="slot" style="left:' + (m * scale).toFixed(1) + "px;width:" + (30 * scale).toFixed(1) + 'px">' +
        esc(U.fmtDayTime(slot, I18N.lang)) + "</span>";
    }

    var rows = channels
      .map(function (channel) {
        var programmes = Api.programmes(channel.id, win.start, win.end);
        var blocks = programmes
          .map(function (programme) {
            var start = new Date(programme.startsAt).getTime();
            var end = new Date(programme.endsAt).getTime();
            /* A programme already in progress when the window opens is drawn
               from the window's left edge, never from behind the channel
               column, so no cell is half hidden. */
            var left = Math.max(0, ((start - win.start.getTime()) / 60000) * scale);
            var right = ((end - win.start.getTime()) / 60000) * scale;
            var blockWidth = Math.max(30, right - left - 4);
            var isNow = start <= win.now.getTime() && end > win.now.getTime();
            var isPast = end <= win.now.getTime();
            return (
              '<button type="button" class="epg-program' + (isNow ? " is-now" : "") + (isPast ? " is-past" : "") + '"' +
              ' data-focusable data-focus-id="prog-' + esc(programme.id) + '" data-action="programme" data-id="' + esc(programme.id) + '"' +
              ' style="left:' + left.toFixed(1) + "px;width:" + blockWidth.toFixed(1) + 'px">' +
              '<span class="p-title">' + esc(pick(programme.title)) + "</span>" +
              '<span class="p-time">' + esc(U.fmtDayTime(new Date(programme.startsAt), I18N.lang)) + " · " +
              esc(U.fmtDuration((end - start) / 1000)) + "</span></button>"
            );
          })
          .join("");
        return (
          '<div class="epg-row">' +
          '<div class="epg-channel"><span class="tile-logo" style="background:' + esc(channel.color) + '">' + esc(channel.logoText) + "</span>" +
          '<span class="epg-channel-name">' + esc(pick(channel.name)) + "</span>" +
          '<span class="epg-channel-num">' + esc(channel.number) + "</span></div>" +
          '<div class="epg-track" style="width:' + width.toFixed(1) + 'px">' + blocks + "</div></div>"
        );
      })
      .join("");

    var nowLeft = ((win.now.getTime() - win.start.getTime()) / 60000) * scale;

    var html =
      '<div class="epg">' +
      '<div class="epg-scroll" id="epgScroll">' +
      '<div class="epg-grid" style="width:' + (channelCol + width).toFixed(1) + 'px">' +
      '<div class="epg-ruler"><div class="epg-ruler-label">' + esc(I18N.t("guide.channel")) + "</div>" +
      '<div class="epg-ruler-track" style="width:' + width.toFixed(1) + 'px">' + ruler + "</div></div>" +
      rows +
      '<div class="epg-nowline" style="left:' + (channelCol + nowLeft).toFixed(1) + 'px"></div>' +
      "</div></div></div>" +
      '<div class="epg-legend"><span><i style="background:rgba(91,140,255,.6)"></i>' + esc(I18N.t("guide.onNow")) + "</span>" +
      '<span><i style="background:rgba(255,255,255,.18)"></i>' + esc(I18N.t("guide.past")) + "</span></div>";

    return {
      key: "guide",
      title: I18N.t("nav.guide"),
      sub: I18N.t("guide.sub"),
      html: html,
      mount: function (root) {
        /* The window already starts two hours before "now", so the grid opens
           at the left edge with the now-line visible instead of mid-programme. */
        var scroller = U.$("#epgScroll", root);
        if (scroller) scroller.scrollLeft = 0;
      }
    };
  };

  /* ------------------------------------------------------------- library */

  Screens.library = function (params) {
    var videos = Api.videos();
    var categories = Api.categories();
    var active = (params && params.category) || "all";

    function gridHtml(category) {
      var list = videos.filter(function (video) {
        return category === "all" || video.category === category;
      });
      if (!list.length) {
        return '<div class="empty"><h3>' + esc(I18N.t("common.empty")) + "</h3></div>";
      }
      return '<div class="grid">' + list.map(videoCard).join("") + "</div>";
    }

    var used = {};
    videos.forEach(function (video) {
      used[video.category] = true;
    });
    categories = categories.filter(function (category) {
      return used[category.id];
    });

    var chips =
      '<button type="button" class="chip' + (active === "all" ? " is-active" : "") + '" data-focusable data-focus-id="chip-all" data-action="chip" data-category="all">' +
      esc(I18N.t("common.all")) + "</button>" +
      categories
        .map(function (category) {
          return (
            '<button type="button" class="chip' + (active === category.id ? " is-active" : "") + '" data-focusable data-focus-id="chip-' + esc(category.id) + '" data-action="chip" data-category="' + esc(category.id) + '">' +
            esc(pick(category.name)) + "</button>"
          );
        })
        .join("");

    var html = '<div class="chips">' + chips + '</div><div id="libraryGrid">' + gridHtml(active) + "</div>";

    return {
      key: "library" + (active !== "all" ? "-" + active : ""),
      title: I18N.t("nav.library"),
      sub: I18N.t("library.sub"),
      html: html,
      mount: function (root) {
        var container = U.$("#libraryGrid", root);
        U.$$("[data-action='chip']", root).forEach(function (chip) {
          chip.addEventListener("click", function () {
            var category = chip.getAttribute("data-category");
            U.$$("[data-action='chip']", root).forEach(function (other) {
              other.classList.toggle("is-active", other === chip);
            });
            container.innerHTML = gridHtml(category);
            Focus.set(chip, { scroll: false });
          });
        });
      }
    };
  };

  /* -------------------------------------------------------------- detail */

  Screens.detail = function (params) {
    var video = Api.video(params.id);
    if (!video) {
      return {
        key: "detail-missing",
        title: I18N.t("error.title"),
        sub: "",
        html: '<div class="empty"><h3>' + esc(I18N.t("common.empty")) + "</h3></div>"
      };
    }
    var favourite = Store.isFavourite("videos", video.id);
    var progress = Store.getProgress(video.id);
    var related = Api.videos()
      .filter(function (other) {
        return other.id !== video.id && other.category === video.category;
      })
      .slice(0, 8)
      .map(videoCard)
      .join("");

    var resumeBlock = "";
    if (progress && progress.duration) {
      var pct = Math.min(100, (progress.t / progress.duration) * 100);
      resumeBlock =
        '<div class="progress-resume"><span class="bar"><span style="width:' + pct.toFixed(1) + '%"></span></span>' +
        "<span>" + esc(I18N.t("detail.resumeAt")) + " " + esc(U.fmtTime(progress.t)) + "</span></div>";
    }

    var html =
      '<div class="detail">' +
      '<div class="detail-art"><img src="' + esc(video.poster) + '" alt=""></div>' +
      "<div>" +
      '<p class="eyebrow">' + esc(pick(Api.categoryName(video.category))) + "</p>" +
      '<h2 class="detail-title">' + esc(pick(video.title)) + "</h2>" +
      '<div class="meta"><span>' + esc(metaLine(video)) + "</span></div>" +
      resumeBlock +
      '<p class="detail-desc">' + esc(pick(video.description)) + "</p>" +
      '<div class="detail-actions">' +
      '<button type="button" class="btn btn-primary" data-focusable data-focus-id="detail-play" data-action="play-video" data-id="' + esc(video.id) + '">' +
      U.icon("play") + "<span>" + esc(progress ? I18N.t("common.resume") : I18N.t("common.play")) + "</span></button>" +
      '<button type="button" class="btn" data-focusable data-focus-id="detail-fav" data-action="fav" data-type="videos" data-id="' + esc(video.id) + '">' +
      U.icon(favourite ? "check" : "plus") + "<span>" + esc(favourite ? I18N.t("detail.inFav") : I18N.t("detail.addFav")) + "</span></button>" +
      "</div>" +
      '<div class="detail-facts">' +
      '<div class="detail-fact"><div class="k">' + esc(I18N.t("detail.year")) + '</div><div class="v">' + esc(video.year || "—") + "</div></div>" +
      '<div class="detail-fact"><div class="k">' + esc(I18N.t("detail.duration")) + '</div><div class="v">' + esc(U.fmtDuration(video.durationSec)) + "</div></div>" +
      '<div class="detail-fact"><div class="k">' + esc(I18N.t("detail.rating")) + '</div><div class="v">' + esc(video.rating || "—") + "</div></div>" +
      '<div class="detail-fact"><div class="k">' + esc(I18N.t("detail.category")) + '</div><div class="v">' + esc(pick(Api.categoryName(video.category))) + "</div></div>" +
      "</div>" +
      "</div></div>" +
      rowHtml("row-related", I18N.t("detail.more"), related);

    return {
      key: "detail-" + video.id,
      title: pick(video.title),
      sub: pick(Api.categoryName(video.category)),
      html: html
    };
  };

  /* -------------------------------------------------------------- search */

  var KEY_ROWS = ["1234567890", "QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];

  Screens.search = function () {
    var query = "";

    function resultsHtml() {
      var term = query.trim().toLowerCase();
      if (!term) {
        var popular = Api.videos()
          .filter(function (video) {
            return video.featured;
          })
          .concat(Api.videos())
          .slice(0, 6);
        return (
          '<div class="search-results-head"><h2>' + esc(I18N.t("search.popular")) + "</h2></div>" +
          '<div class="search-list">' +
          popular
            .map(function (video) {
              return (
                '<button type="button" class="search-item" data-focusable data-focus-id="s-video-' + esc(video.id) + '" data-action="video" data-id="' + esc(video.id) + '">' +
                '<img src="' + esc(video.backdrop || video.poster) + '" alt="">' +
                '<span><span class="s-title">' + esc(pick(video.title)) + "</span>" +
                '<span class="s-sub">' + esc(metaLine(video)) + "</span></span>" +
                '<span class="tag">' + esc(pick(Api.categoryName(video.category))) + "</span></button>"
              );
            })
            .join("") +
          "</div>"
        );
      }
      var channels = Api.channels().filter(function (channel) {
        return (pick(channel.name) + " " + channel.name.en + " " + channel.number).toLowerCase().indexOf(term) !== -1;
      });
      var videos = Api.videos().filter(function (video) {
        return (
          (pick(video.title) + " " + video.title.en + " " + video.title.ar + " " + pick(video.description)).toLowerCase().indexOf(term) !== -1
        );
      });

      if (!channels.length && !videos.length) {
        return (
          '<div class="empty"><h3>' + esc(I18N.t("search.noResults")) + "</h3><p>" + esc(I18N.t("search.noResultsHint")) + "</p></div>"
        );
      }

      var channelItems = channels
        .map(function (channel) {
          return (
            '<button type="button" class="search-item" data-focusable data-focus-id="s-channel-' + esc(channel.id) + '" data-action="channel" data-id="' + esc(channel.id) + '">' +
            '<span class="tile-logo" style="background:' + esc(channel.color) + ';width:9.5rem;height:5.4rem;border-radius:.45rem;font-size:1.4rem">' + esc(channel.logoText) + "</span>" +
            '<span><span class="s-title">' + esc(pick(channel.name)) + "</span>" +
            '<span class="s-sub">' + esc(I18N.t("live.channel") + " " + channel.number + " · " + pick(channel.description)) + "</span></span>" +
            '<span class="tag is-live">' + esc(I18N.t("common.live")) + "</span></button>"
          );
        })
        .join("");

      var videoItems = videos
        .map(function (video) {
          return (
            '<button type="button" class="search-item" data-focusable data-focus-id="s-video-' + esc(video.id) + '" data-action="video" data-id="' + esc(video.id) + '">' +
            '<img src="' + esc(video.backdrop || video.poster) + '" alt="">' +
            '<span><span class="s-title">' + esc(pick(video.title)) + "</span>" +
            '<span class="s-sub">' + esc(pick(video.description)) + "</span></span>" +
            '<span class="tag">' + esc(pick(Api.categoryName(video.category))) + "</span></button>"
          );
        })
        .join("");

      return (
        '<div class="search-results-head"><h2>' + esc(I18N.t("search.heading")) + "</h2>" +
        "<span>" + (channels.length + videos.length) + " " + esc(channels.length + videos.length === 1 ? I18N.t("search.result") : I18N.t("search.results")) + "</span></div>" +
        '<div class="search-list">' + channelItems + videoItems + "</div>"
      );
    }

    var keyboard = KEY_ROWS.map(function (row) {
      return (
        '<div class="kb-row">' +
        row
          .split("")
          .map(function (letter) {
            return (
              '<button type="button" class="key" data-focusable data-focus-id="key-' + letter + '" data-action="key" data-key="' + letter + '">' + letter + "</button>"
            );
          })
          .join("") +
        "</div>"
      );
    }).join("");

    keyboard +=
      '<div class="kb-row">' +
      '<button type="button" class="key wide" data-focusable data-focus-id="key-space" data-action="key" data-key=" ">' + esc(I18N.t("search.space")) + "</button>" +
      '<button type="button" class="key wide" data-focusable data-focus-id="key-del" data-action="key" data-key="__del__">' + esc(I18N.t("search.delete")) + "</button>" +
      '<button type="button" class="key wide" data-focusable data-focus-id="key-clear" data-action="key" data-key="__clear__">' + esc(I18N.t("search.clear")) + "</button>" +
      '<button type="button" class="key wide key-accent" data-focusable data-focus-id="key-results" data-action="key" data-key="__results__">' + esc(I18N.t("search.heading")) + " ›</button>" +
      "</div>";

    var html =
      '<div class="search">' +
      '<div class="search-panel">' +
      '<div class="search-query" id="searchQuery"><span class="placeholder">' + esc(I18N.t("search.placeholder")) + '</span><span class="caret"></span></div>' +
      '<div class="keyboard">' + keyboard + "</div>" +
      '<p class="search-hint">' + esc(I18N.t("search.hint")) + "</p>" +
      "</div>" +
      '<div id="searchResults">' + resultsHtml() + "</div>" +
      "</div>";

    return {
      key: "search",
      title: I18N.t("nav.search"),
      sub: I18N.t("search.sub"),
      html: html,
      mount: function (root) {
        var queryEl = U.$("#searchQuery", root);
        var resultsEl = U.$("#searchResults", root);
        var focusedInResults = false;

        function paintQuery() {
          if (!query.length) {
            queryEl.innerHTML = '<span class="placeholder">' + esc(I18N.t("search.placeholder")) + '</span><span class="caret"></span>';
          } else {
            queryEl.innerHTML = "<span>" + esc(query) + '</span><span class="caret"></span>';
          }
        }

        function refresh() {
          resultsEl.innerHTML = resultsHtml();
          if (focusedInResults) {
            var first = U.$("[data-focusable]", resultsEl);
            if (first) Focus.set(first, { scroll: false });
            else Focus.revalidate();
          }
        }

        function type(text) {
          if (query.length > 34) return;
          query += text;
          paintQuery();
          refresh();
        }

        function backspace() {
          query = query.slice(0, -1);
          paintQuery();
          refresh();
        }

        root.addEventListener("click", function (event) {
          var key = event.target.closest("[data-action='key']");
          if (!key) return;
          var value = key.getAttribute("data-key");
          if (value === "__results__") {
            var firstResult = U.$("[data-focusable]", resultsEl);
            if (firstResult) Focus.set(firstResult);
            return;
          }
          if (value === "__del__") backspace();
          else if (value === "__clear__") {
            query = "";
            paintQuery();
            refresh();
          } else type(value);
        });

        /* A physical keyboard works too — useful on a laptop or a TV with one. */
        function onText(event) {
          if (Dialog.isOpen() || Player.isOpen()) return;
          if (event.target && /input|textarea/i.test(event.target.tagName)) return;
          if (event.key === "Backspace") {
            backspace();
            event.preventDefault();
          } else if (event.key.length === 1 && /[a-zA-Z0-9 ]/.test(event.key)) {
            type(event.key);
            event.preventDefault();
          }
        }
        document.addEventListener("keydown", onText);
        App.cleanup = function () {
          document.removeEventListener("keydown", onText);
        };

        root.addEventListener("focusin", function (event) {
          focusedInResults = !!(event.target.closest && event.target.closest("#searchResults"));
        });

        paintQuery();
      }
    };
  };


  /* -------------------------------------------------------- server address */

  Screens.server = function () {
    var current = Api.mode === "live" ? Api.serverUrl : "";
    var value = current;

    function keys() {
      return KEY_ROWS.map(function (row) {
        return (
          '<div class="kb-row">' +
          row
            .split("")
            .map(function (letter) {
              return (
                '<button type="button" class="key" data-focusable data-focus-id="srv-' + letter + '" data-action="srv-key" data-key="' + letter + '">' + letter + "</button>"
              );
            })
            .join("") +
          "</div>"
        );
      }).join("");
    }

    var html =
      '<div class="search server-setup">' +
      '<div class="search-panel">' +
      '<p class="section-label">' + esc(I18N.t("settings.server")) + "</p>" +
      '<div class="search-query" id="serverValue"><span class="placeholder">http://localhost:8080</span><span class="caret"></span></div>' +
      '<div class="keyboard">' + keys() +
      '<div class="kb-row">' +
      '<button type="button" class="key wide" data-focusable data-focus-id="srv-colon" data-action="srv-key" data-key=":">:</button>' +
      '<button type="button" class="key wide" data-focusable data-focus-id="srv-slash" data-action="srv-key" data-key="/">/</button>' +
      '<button type="button" class="key wide" data-focusable data-focus-id="srv-dot" data-action="srv-key" data-key=".">.</button>' +
      '<button type="button" class="key wide" data-focusable data-focus-id="srv-del" data-action="srv-key" data-key="__del__">' + esc(I18N.t("search.delete")) + "</button>" +
      "</div>" +
      '<div class="kb-row">' +
      '<button type="button" class="key wide" data-focusable data-focus-id="srv-clear" data-action="srv-key" data-key="__clear__">' + esc(I18N.t("search.clear")) + "</button>" +
      '<button type="button" class="key wide key-accent" data-focusable data-focus-id="srv-save" data-action="srv-save">' + esc(I18N.t("common.save")) + "</button>" +
      '<button type="button" class="key wide" data-focusable data-focus-id="srv-cancel" data-action="route" data-route="#/settings">' + esc(I18N.t("common.cancel")) + "</button>" +
      "</div></div>" +
      '<p class="search-hint" id="serverHint">' + esc(I18N.t("settings.serverHint")) + "</p>" +
      "</div></div>";

    return {
      key: "server",
      title: I18N.t("settings.server"),
      sub: I18N.t("settings.serverHint"),
      html: html,
      mount: function (root) {
        var valueEl = U.$("#serverValue", root);
        var hintEl = U.$("#serverHint", root);

        function paint() {
          valueEl.innerHTML = value
            ? U.esc(value) + '<span class="caret"></span>'
            : '<span class="placeholder">http://localhost:8080</span><span class="caret"></span>';
        }

        function type(text) {
          value += text;
          paint();
        }

        function backspace() {
          value = value.slice(0, -1);
          paint();
        }

        root.addEventListener("click", function (event) {
          var key = event.target.closest("[data-action='srv-key']");
          if (key) {
            var pressed = key.getAttribute("data-key");
            if (pressed === "__del__") backspace();
            else if (pressed === "__clear__") {
              value = "";
              paint();
            } else type(pressed);
            return;
          }
          var save = event.target.closest("[data-action='srv-save']");
          if (save) {
            var address = value.trim().replace(/\/+$/, "");
            if (!address) {
              hintEl.textContent = I18N.t("settings.serverEmpty");
              return;
            }
            hintEl.textContent = I18N.t("settings.serverChecking");
            Api.checkServer(address)
              .then(function (ok) {
                if (!ok) {
                  hintEl.textContent = I18N.t("settings.serverUnreachable");
                  return;
                }
                Api.setServerUrl(address);
                Toast.show(I18N.t("settings.serverSaved"));
                global.location.hash = "#/settings";
                global.location.reload();
              })
              .catch(function () {
                hintEl.textContent = I18N.t("settings.serverUnreachable");
              });
          }
        });

        function onText(event) {
          if (Dialog.isOpen() || Player.isOpen()) return;
          if (event.key === "Backspace") {
            backspace();
            event.preventDefault();
          } else if (event.key.length === 1 && /[a-zA-Z0-9 :./-]/.test(event.key)) {
            type(event.key);
            event.preventDefault();
          }
        }
        document.addEventListener("keydown", onText);
        App.cleanup = function () {
          document.removeEventListener("keydown", onText);
        };

        paint();
      }
    };
  };

  /* ----------------------------------------------------------- favourites */

  Screens.favourites = function () {
    var channels = Store.favourites("channels")
      .map(findChannel)
      .filter(Boolean);
    var videos = Store.favourites("videos")
      .map(function (id) {
        return Api.video(id);
      })
      .filter(Boolean);

    var html = "";
    if (!channels.length && !videos.length) {
      var starters = Api.videos().slice(0, 5).map(videoCard).join("");
      html =
        '<div class="empty"><h3>' + esc(I18N.t("fav.empty")) + "</h3><p>" + esc(I18N.t("fav.emptyHint")) + "</p></div>" +
        rowHtml("row-suggest", I18N.t("fav.suggest"), starters);
    } else {
      if (channels.length) {
        html += rowHtml("row-fav-channels", I18N.t("fav.channels"), channels.map(channelTile).join(""));
      }
      if (videos.length) {
        html += '<section class="row"><div class="row-head"><h2 class="row-title">' + esc(I18N.t("fav.titles")) + "</h2></div>" +
          '<div class="grid">' + videos.map(videoCard).join("") + "</div></section>";
      }
    }

    return {
      key: "favourites",
      title: I18N.t("nav.favourites"),
      sub: I18N.t("fav.sub"),
      html: html
    };
  };

  /* ------------------------------------------------------------- settings */

  Screens.settings = function () {
    var qualityOptions = ["auto", "1080", "720", "480"];
    var qualityLabels = {
      auto: I18N.t("common.auto"),
      1080: "1080p",
      720: "720p",
      480: "480p"
    };

    function valueRow(id, label, hint, value, action, extra) {
      return (
        '<button type="button" class="setting" data-focusable data-focus-id="' + esc(id) + '" data-focus-horizontal="own" data-action="' + esc(action) + '"' +
        (extra || "") + ">" +
        '<span><span class="setting-label">' + esc(label) + "</span>" +
        '<span class="setting-hint">' + esc(hint) + "</span></span>" +
        '<span class="setting-value"><span class="arrow">‹</span><span>' + esc(value) + '</span><span class="arrow">›</span></span>' +
        "</button>"
      );
    }

    var lang = I18N.lang === "ar" ? "العربية" : "English";
    var quality = qualityLabels[Store.state.quality] || qualityLabels.auto;
    var subs = Store.state.subtitles === "on" ? I18N.t("common.on") : I18N.t("common.off");
    var serverText = Api.mode === "live" ? Api.serverUrl : I18N.t("settings.modeDemo");

    var html =
      '<div class="settings">' +
      '<p class="section-label">' + esc(I18N.t("settings.language")) + "</p>" +
      valueRow("set-language", I18N.t("settings.language"), I18N.t("settings.languageHint"), lang, "lang") +
      '<p class="section-label">' + esc(I18N.t("player.quality")) + "</p>" +
      valueRow("set-quality", I18N.t("settings.quality"), I18N.t("settings.qualityHint"), quality, "quality") +
      valueRow("set-subs", I18N.t("settings.subtitles"), I18N.t("settings.subtitlesHint"), subs, "subs-pref") +
      '<p class="section-label">' + esc(I18N.t("settings.server")) + "</p>" +
      '<button type="button" class="setting" data-focusable data-focus-id="set-server" data-action="edit-server">' +
      '<span><span class="setting-label">' + esc(I18N.t("settings.server")) + "</span>" +
      '<span class="setting-hint">' + esc(I18N.t("settings.serverHint")) + "</span>" +
      '<span class="mono" style="display:block;margin-top:.45rem">' + esc(serverText) + "</span></span>" +
      '<span class="setting-value"><span class="arrow">‹</span><span>' + esc(Api.mode === "live" ? I18N.t("settings.modeLive") : I18N.t("settings.modeDemo")) + '</span><span class="arrow">›</span></span></button>' +
      '<p class="section-label">' + esc(I18N.t("settings.storage")) + "</p>" +
      '<button type="button" class="setting" data-focusable data-focus-id="set-clear" data-action="clear-history">' +
      '<span><span class="setting-label">' + esc(I18N.t("settings.storage")) + "</span>" +
      '<span class="setting-hint">' + esc(I18N.t("settings.storageHint")) + "</span></span>" +
      '<span class="setting-value is-static">' + esc(I18N.t("settings.clear")) + "</span></button>" +
      '<p class="section-label">' + esc(I18N.t("settings.admin")) + "</p>" +
      '<button type="button" class="setting" data-focusable data-focus-id="set-admin" data-action="open-admin">' +
      '<span><span class="setting-label">' + esc(I18N.t("settings.admin")) + "</span>" +
      '<span class="setting-hint">' + esc(I18N.t("settings.adminHint")) + "</span></span>" +
      '<span class="setting-value is-static">' + esc(I18N.t("settings.openAdmin")) + "</span></button>" +
      '<p class="section-label">' + esc(I18N.t("settings.about")) + "</p>" +
      '<div class="setting"><span><span class="setting-label">' + esc(I18N.t("settings.version")) + "</span>" +
      '<span class="setting-hint">Aurora TV · ' + esc(global.TV_CONFIG.version) + " · " + esc(Api.mode) + "</span></span>" +
      '<span class="setting-value is-static">' + esc((Api.data && Api.data.server && Api.data.server.name) || "Aurora TV") + "</span></div>" +
      "</div>";

    return {
      key: "settings",
      title: I18N.t("nav.settings"),
      sub: I18N.t("settings.sub"),
      html: html,
      mount: function (root) {
        if (root.getAttribute("data-settings-bound") === "true") return;
        root.setAttribute("data-settings-bound", "true");
        /* OK on a value row advances it, so a viewer who presses OK instead of
           an arrow still gets a result rather than nothing. */
        root.addEventListener("click", function (event) {
          var row = event.target.closest && event.target.closest(".setting");
          if (!row) return;
          var action = row.getAttribute("data-action");
          if (action === "lang") {
            App.setLanguage(I18N.lang === "ar" ? "en" : "ar");
          } else if (action === "quality") {
            var order = ["auto", "1080", "720", "480"];
            var at = order.indexOf(Store.state.quality);
            Store.setQuality(order[(at + 1) % order.length]);
            App.rerender();
          } else if (action === "subs-pref") {
            Store.setSubtitles(Store.state.subtitles === "on" ? "off" : "on");
            App.rerender();
          }
        });

        root.addEventListener("focus-adjust", function (event) {
          var row = event.target.closest(".setting");
          if (!row) return;
          var dir = event.detail.dir === "right" ? 1 : -1;
          var action = row.getAttribute("data-action");

          /* Pressing left at the first value leaves the list and returns to the
             rail, so the settings screen is never a keyboard trap. */
          var atFirst =
            (action === "lang" && I18N.lang === "en") ||
            (action === "quality" && (qualityOptions.indexOf(Store.state.quality) <= 0)) ||
            (action === "subs-pref" && Store.state.subtitles !== "on");
          if (dir < 0 && atFirst) {
            /* Nothing to change at the first value, so let the engine move:
               it knows the way back to whatever we came from. */
            Focus.move("left");
            return;
          }

          if (action === "lang") {
            App.setLanguage(I18N.lang === "ar" ? "en" : "ar");
          } else if (action === "quality") {
            var index = qualityOptions.indexOf(Store.state.quality);
            if (index === -1) index = 0;
            index = (index + dir + qualityOptions.length) % qualityOptions.length;
            Store.setQuality(qualityOptions[index]);
            App.rerender();
          } else if (action === "subs-pref") {
            Store.setSubtitles(Store.state.subtitles === "on" ? "off" : "on");
            App.rerender();
          }
        });
      }
    };
  };

  global.Screens = Screens;
})(window);
