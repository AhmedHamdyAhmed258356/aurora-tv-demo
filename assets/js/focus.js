/* Aurora TV — spatial focus engine.

   Two rules, in this order:

   1. Movement stays inside the region the viewer is in. A region is a row of
      cards, the rail, the guide grid, the on-screen keyboard, a settings list,
      a menu. Only at a region's edge does focus hand over to the neighbouring
      region in the direction pressed.
   2. Movement is reversible. Every move is recorded, and pressing the opposite
      arrow returns to the element the viewer came from, exactly.

   Focus is tracked by a stable id, so it survives a re-render and returns to
   the same item when a screen is revisited. */
(function (global) {
  "use strict";

  var DIRS = {
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 },
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 }
  };

  var Focus = {
    enabled: true,
    current: null,
    scope: null,
    memory: {},
    screenKey: "home",
    _listener: null,

    init: function () {
      if (this._listener) return;
      this._listener = this.onKeyDown.bind(this);
      document.addEventListener("keydown", this._listener, true);
    },

    /* ------------------------------------------------------------ listing */

    isVisible: function (el) {
      if (!el || el.disabled) return false;
      if (el.hasAttribute("data-focus-skip")) return false;
      if (el.closest("[hidden]")) return false;
      var rect = el.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return false;
      var style = global.getComputedStyle(el);
      if (style.visibility === "hidden" || style.display === "none") return false;
      if (style.opacity === "0") return false;

      /* Containers marked strict clip their children: a programme outside the
         guide's visible time window must not receive focus. Ordinary rows are
         not strict, so off-screen cards stay reachable and scroll in. */
      var node = el.parentElement;
      while (node && node !== document.body) {
        if (node.getAttribute && node.getAttribute("data-focus-clip") === "strict") {
          var box = node.getBoundingClientRect();
          if (rect.right <= box.left + 2 || rect.left >= box.right - 2) return false;
          if (rect.bottom <= box.top + 2 || rect.top >= box.bottom - 2) return false;
        }
        node = node.parentElement;
      }
      return true;
    },

    list: function (scope) {
      var root = scope || this.scope || document;
      var nodes = Array.prototype.slice.call(root.querySelectorAll("[data-focusable]"));
      if (root.getAttribute && root.getAttribute("data-focusable") !== null) nodes.unshift(root);
      var self = this;
      return nodes.filter(function (el) {
        return self.isVisible(el);
      });
    },

    /* -------------------------------------------------------------- state */

    set: function (el, opts) {
      if (!el) return;
      if (this.current === el) {
        if (!opts || opts.scroll !== false) this.scrollTo(el);
        return;
      }
      if (this.current) {
        this.current.classList.remove("is-focused");
        this.current.removeAttribute("data-focused");
      }
      this.current = el;
      el.classList.add("is-focused");
      el.setAttribute("data-focused", "true");
      this.rememberCurrent();
      if (!opts || opts.scroll !== false) this.scrollTo(el);
    },

    clear: function () {
      if (this.current) {
        this.current.classList.remove("is-focused");
        this.current.removeAttribute("data-focused");
      }
      this.current = null;
      this.history = [];
    },

    scrollTo: function (el) {
      if (!el || !el.scrollIntoView) return;

      /* Inside the guide the sticky channel column sits on top of the
         scroller, so the browser's own "nearest" scroll can leave the focused
         programme half hidden behind it. Scroll by hand, keeping that width
         clear on the left. */
      var scroller = el.closest ? el.closest(".epg-scroll") : null;
      if (scroller) {
        var column = scroller.querySelector(".epg-channel");
        var inset = column ? column.getBoundingClientRect().width : 0;
        var box = scroller.getBoundingClientRect();
        var rect = el.getBoundingClientRect();
        if (rect.left < box.left + inset) {
          scroller.scrollLeft += rect.left - (box.left + inset) - 8;
        } else if (rect.right > box.right - 8) {
          scroller.scrollLeft += rect.right - (box.right - 8);
        }
        return;
      }

      var reduce = global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches;
      try {
        el.scrollIntoView({
          block: "nearest",
          inline: "nearest",
          behavior: reduce ? "auto" : "smooth"
        });
      } catch (e) {
        el.scrollIntoView();
      }
    },

    idOf: function (el) {
      return el ? el.getAttribute("data-focus-id") : null;
    },

    rememberCurrent: function () {
      var id = this.idOf(this.current);
      if (id && this.screenKey) this.memory[this.screenKey] = id;
    },

    restore: function (key, fallbackScope) {
      var id = this.memory[key || this.screenKey];
      var target = null;
      if (id) target = document.querySelector('[data-focus-id="' + id.replace(/"/g, '\\"') + '"]');
      if (target && this.isVisible(target) && (!this.scope || this.scope.contains(target))) {
        this.set(target, { scroll: false });
        this.scrollTo(target);
        return target;
      }
      var list = this.list(fallbackScope);
      if (list.length) {
        this.set(list[0], { scroll: false });
        this.scrollTo(list[0]);
        return list[0];
      }
      return null;
    },

    revalidate: function () {
      if (this.current && document.contains(this.current) && this.isVisible(this.current)) return;
      this.current = null;
      this.restore();
    },

    /* ---------------------------------------------------------- movement */

    score: function (cur, cand, dir) {
      var vector = DIRS[dir];
      var cx = cur.left + cur.width / 2;
      var cy = cur.top + cur.height / 2;
      var nx = cand.left + cand.width / 2;
      var ny = cand.top + cand.height / 2;
      var dx = nx - cx;
      var dy = ny - cy;
      var primary;
      var secondary;
      var overlap;

      if (dir === "left") {
        if (dx > -4) return null;
        primary = -dx;
        secondary = Math.abs(dy);
        overlap = Math.min(cur.bottom, cand.bottom) - Math.max(cur.top, cand.top);
      } else if (dir === "right") {
        if (dx < 4) return null;
        primary = dx;
        secondary = Math.abs(dy);
        overlap = Math.min(cur.bottom, cand.bottom) - Math.max(cur.top, cand.top);
      } else if (dir === "up") {
        if (dy > -4) return null;
        primary = -dy;
        secondary = Math.abs(dx);
        overlap = Math.min(cur.right, cand.right) - Math.max(cur.left, cand.left);
      } else {
        if (dy < 4) return null;
        primary = dy;
        secondary = Math.abs(dx);
        overlap = Math.min(cur.right, cand.right) - Math.max(cur.left, cand.left);
      }

      var aligned = overlap > 0;
      var penalty = secondary * (aligned ? 0.55 : 2.4);
      var bonus = aligned ? Math.min(overlap, 240) * 0.45 : 0;
      /* A small nudge keeps same-row cards preferred over diagonal ones. */
      if (vector.x !== 0 && aligned && secondary < 4) penalty = 0;
      return primary + penalty - bonus;
    },

    /* A region is the nearest container that groups controls a viewer thinks
       of as one thing: a row, a grid, the rail, the guide, a keyboard. */
    REGION_SELECTOR:
      ".rail, .row-track, .grid, .settings, .epg-scroll, .keyboard, .chips, #searchResults, .dialog, .player-menu-list, .player-controls, .detail-actions, .hero-actions",

    regionOf: function (el) {
      if (!el || !el.closest) return null;
      return el.closest(this.REGION_SELECTOR) || el.parentElement;
    },

    regionBox: function (region, members) {
      var box = null;
      members.forEach(function (el) {
        var rect = el.getBoundingClientRect();
        if (!box) {
          box = { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
        } else {
          box.left = Math.min(box.left, rect.left);
          box.right = Math.max(box.right, rect.right);
          box.top = Math.min(box.top, rect.top);
          box.bottom = Math.max(box.bottom, rect.bottom);
        }
      });
      return box;
    },

    /* The opposite of a direction, for the reversibility rule. */
    opposite: { left: "right", right: "left", up: "down", down: "up" },

    move: function (dir) {
      var list = this.list();
      if (!list.length) return false;
      if (!this.current || list.indexOf(this.current) === -1) {
        this.set(list[0]);
        return true;
      }

      var self = this;
      var currentId = this.idOf(this.current);

      /* Rule 2: an immediate reversal returns to where the viewer came from. */
      this.history = this.history || [];
      var last = this.history[this.history.length - 1];
      if (last && last.dir === this.opposite[dir] && last.to === currentId) {
        var back = document.querySelector('[data-focus-id="' + last.from.replace(/"/g, '\\"') + '"]');
        if (back && back !== this.current && this.isVisible(back)) {
          this.history.pop();
          this.set(back);
          return true;
        }
      }

      /* Rule 1: move inside the current region first. */
      var region = this.regionOf(this.current);
      var inside = list.filter(function (el) {
        return self.regionOf(el) === region;
      });
      var target = this.pick(inside, dir);

      if (!target) {
        /* The edge of the region: hand over to the neighbouring region. */
        var regions = new Map();
        list.forEach(function (el) {
          var key = self.regionOf(el);
          if (!regions.has(key)) regions.set(key, []);
          regions.get(key).push(el);
        });
        var curRect = this.current.getBoundingClientRect();
        var bestRegion = null;
        var bestRegionScore = Infinity;
        regions.forEach(function (members, key) {
          if (key === region) return;
          var box = self.regionBox(key, members);
          if (!box) return;
          var score = self.score(curRect, box, dir);
          if (score !== null && score < bestRegionScore) {
            bestRegionScore = score;
            bestRegion = members;
          }
        });
        if (bestRegion) target = this.pick(bestRegion, dir) || bestRegion[0];
      }

      if (!target) target = this.pick(list, dir);

      if (!target) return false;

      var fromId = currentId;
      var toId = this.idOf(target);
      if (fromId && toId) {
        this.history.push({ from: fromId, to: toId, dir: dir });
        if (this.history.length > 300) this.history.shift();
      }
      this.set(target);
      return true;
    },

    /* A screen may hand focus to another element itself (settings rows leave
       for the rail at their first value). Going through this records the move,
       so the opposite arrow comes back to the row. */
    leaveTo: function (el, dir) {
      if (!el || el === this.current) return false;
      this.history = this.history || [];
      var fromId = this.idOf(this.current);
      var toId = this.idOf(el);
      if (fromId && toId) {
        this.history.push({ from: fromId, to: toId, dir: dir || "left" });
        if (this.history.length > 300) this.history.shift();
      }
      this.set(el);
      return true;
    },

    /* The best element in a set for a direction, by the same geometry score
       used everywhere else. */
    pick: function (candidates, dir) {
      if (!candidates || !candidates.length) return null;
      var cur = this.current.getBoundingClientRect();
      var best = null;
      var bestScore = Infinity;
      for (var i = 0; i < candidates.length; i++) {
        var candidate = candidates[i];
        if (candidate === this.current) continue;
        var score = this.score(cur, candidate.getBoundingClientRect(), dir);
        if (score !== null && score < bestScore) {
          bestScore = score;
          best = candidate;
        }
      }
      return best;
    },

    activate: function () {
      var el = this.current;
      if (!el) return false;
      if (typeof el.click === "function") {
        el.click();
        return true;
      }
      return false;
    },

    /* ------------------------------------------------------------- scopes */

    pushScope: function (container) {
      this._scopeStack = this._scopeStack || [];
      this._scopeStack.push({ scope: this.scope, current: this.current });
      this.scope = container;
      var list = this.list(container);
      if (list.length) this.set(list[0], { scroll: false });
    },

    popScope: function () {
      if (!this._scopeStack || !this._scopeStack.length) {
        this.scope = null;
        return;
      }
      var prev = this._scopeStack.pop();
      this.scope = prev.scope;
      if (prev.current && document.contains(prev.current)) {
        this.set(prev.current, { scroll: false });
      } else {
        this.revalidate();
      }
    },

    /* ------------------------------------------------------------ keyboard */

    onKeyDown: function (event) {
      if (!this.enabled) return;
      var key = event.key;
      var code = event.keyCode;
      var handled = true;

      if (
        (key === "ArrowLeft" || key === "ArrowRight") &&
        this.current &&
        this.current.getAttribute("data-focus-horizontal") === "own"
      ) {
        this.current.dispatchEvent(
          new CustomEvent("focus-adjust", {
            detail: { dir: key === "ArrowLeft" ? "left" : "right" },
            bubbles: true
          })
        );
      } else if (key === "ArrowLeft") this.move("left");
      else if (key === "ArrowRight") this.move("right");
      else if (key === "ArrowUp") this.move("up");
      else if (key === "ArrowDown") this.move("down");
      else if (key === "Enter" || key === " " || code === 13) this.activate();
      else if (key === "Tab") this.move(event.shiftKey ? "left" : "right");
      else if (this.isBackKey(event)) this.emitBack();
      else handled = false;

      if (handled) {
        event.preventDefault();
        event.stopPropagation();
      }
    },

    isBackKey: function (event) {
      var code = event.keyCode;
      return (
        event.key === "Escape" ||
        event.key === "Backspace" ||
        event.key === "GoBack" ||
        event.key === "BrowserBack" ||
        code === 8 ||
        code === 27 ||
        code === 10009 || /* Tizen */
        code === 461 || /* webOS */
        code === 166 /* older webOS */
      );
    },

    onBack: null,

    emitBack: function () {
      if (typeof this.onBack === "function") this.onBack();
    }
  };

  global.Focus = Focus;
})(window);
