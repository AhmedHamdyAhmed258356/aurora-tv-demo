/* Aurora TV — data access.
   One interface, two transports:
     • demo  — the bundled dataset (localStorage-backed so admin edits stick)
     • live  — the same JSON contract over HTTP against TV_CONFIG.serverUrl
   Screens never touch either transport directly; they call Api. */
(function (global) {
  "use strict";

  var DATASET_KEY = "auroratv.dataset.v1";
  var TOKEN_KEY = "auroratv.admin.token";

  function todayKey() {
    return U.startOfDay(new Date()).toISOString().slice(0, 10);
  }

  function delay(ms) {
    return new Promise(function (resolve) {
      setTimeout(resolve, ms);
    });
  }

  function fail(status, message) {
    var err = new Error(message || "Request failed");
    err.status = status;
    return err;
  }

  var Api = {
    mode: "demo",
    serverUrl: "",
    config: null,
    data: null,
    token: null,
    _syncTimer: null,

    init: function (config) {
      var self = this;
      this.config = config;
      var stored = U.storage.get("auroratv.server.v1", "");
      this.serverUrl = String(stored || config.serverUrl || "").replace(/\/$/, "");
      this.mode = this.serverUrl ? "live" : "demo";
      this.token = U.storage.get(TOKEN_KEY, null);

      if (this.mode === "live") {
        return this.fetchCatalog().then(function (data) {
          self.data = data;
          return data;
        });
      }

      /* No server configured: if this build is served by the reference server,
         it answers /api/health on the same origin and we go live automatically. */
      return this.probeSameOrigin().then(function (live) {
        if (live) {
          self.mode = "live";
          self.serverUrl = location.origin;
          return self.fetchCatalog().then(function (data) {
            self.data = data;
            return data;
          });
        }
        return self.loadDemo().then(function () {
          return self.data;
        });
      });
    },

    probeSameOrigin: function () {
      if (location.protocol !== "http:" && location.protocol !== "https:") return Promise.resolve(false);
      var controller = global.AbortController ? new global.AbortController() : null;
      var timer = setTimeout(function () {
        if (controller) controller.abort();
      }, 1500);
      return fetch("/api/health", {
        cache: "no-store",
        signal: controller ? controller.signal : undefined
      })
        .then(function (response) {
          clearTimeout(timer);
          if (!response.ok) return false;
          return response.json().then(function (payload) {
            return !!(payload && payload.ok);
          });
        })
        .catch(function () {
          clearTimeout(timer);
          return false;
        });
    },

    /* ---------------------------------------------------------------- demo */

    /* One fetch with a deadline. A stalled request must not hold the app on
       its boot screen: the viewer gets the bundled sample catalogue instead,
       and the rail says so. */
    fetchJson: function (url, timeoutMs) {
      var controller = global.AbortController ? new global.AbortController() : null;
      var timer = setTimeout(function () {
        if (controller) controller.abort();
      }, timeoutMs || 6000);
      return fetch(url, { cache: "no-store", signal: controller ? controller.signal : undefined }).then(
        function (response) {
          clearTimeout(timer);
          if (!response.ok) throw fail(response.status, "Could not load " + url);
          return response.json();
        },
        function (error) {
          clearTimeout(timer);
          throw error;
        }
      );
    },

    loadDemo: function () {
      var self = this;
      var saved = U.storage.get(DATASET_KEY, null);
      if (saved && saved.builtAt === todayKey() && saved.data) {
        self.data = saved.data;
        return Promise.resolve(self.data);
      }
      return this.fetchJson(self.config.catalogPath, 6000)
        .then(function (catalog) {
          self.data = Dataset.build(catalog, new Date());
          U.storage.set(DATASET_KEY, { builtAt: self.data.builtAt, data: self.data });
          return self.data;
        })
        .catch(function () {
          /* Offline, stalled or blocked: boot on the bundled catalogue. */
          self.data = Dataset.build(Dataset.fallback(), new Date());
          self.fallbackUsed = true;
          return self.data;
        });
    },

    saveDemo: function () {
      if (this.mode !== "demo" || !this.data) return;
      U.storage.set(DATASET_KEY, { builtAt: this.data.builtAt || todayKey(), data: this.data });
    },

    regenerateDemo: function () {
      U.storage.remove(DATASET_KEY);
      return this.loadDemo();
    },

    /* ---------------------------------------------------------------- live */

    request: function (method, path, body, auth) {
      var headers = { "Content-Type": "application/json" };
      if (auth && this.token) headers.Authorization = "Bearer " + this.token;
      return fetch(this.serverUrl + path, {
        method: method,
        headers: headers,
        body: body ? JSON.stringify(body) : undefined
      }).then(function (response) {
        return response.text().then(function (text) {
          var payload = null;
          if (text) {
            try {
              payload = JSON.parse(text);
            } catch (e) {
              payload = null;
            }
          }
          if (!response.ok) {
            throw fail(response.status, (payload && payload.error) || "Request failed");
          }
          return payload;
        });
      });
    },

    fetchCatalog: function () {
      return this.request("GET", "/api/catalog").then(function (payload) {
        if (!payload || !payload.channels) throw fail(500, "Malformed catalog");
        return payload;
      });
    },

    refresh: function () {
      var self = this;
      if (this.mode === "demo") {
        this.saveDemo();
        return Promise.resolve(this.data);
      }
      return this.fetchCatalog().then(function (data) {
        self.data = data;
        return data;
      });
    },

    /* ------------------------------------------------------------- reads */

    channels: function (includeDisabled) {
      var list = (this.data && this.data.channels) || [];
      return includeDisabled
        ? list
        : list.filter(function (c) {
            return c.enabled !== false;
          });
    },

    videos: function (includeDisabled) {
      var list = (this.data && this.data.videos) || [];
      return includeDisabled
        ? list
        : list.filter(function (v) {
            return v.enabled !== false;
          });
    },

    channel: function (id) {
      return this.channels(true).filter(function (c) {
        return c.id === id;
      })[0] || null;
    },

    video: function (id) {
      return this.videos(true).filter(function (v) {
        return v.id === id;
      })[0] || null;
    },

    categories: function () {
      return (this.data && this.data.categories) || [];
    },

    categoryName: function (id) {
      var match = this.categories().filter(function (c) {
        return c.id === id;
      })[0];
      return match ? match.name : { en: id, ar: id };
    },

    programmes: function (channelId, from, to) {
      return Dataset.programmesFor(this.data, channelId, from, to);
    },

    nowNext: function (channelId, at) {
      return Dataset.nowNext(this.data, channelId, at);
    },

    users: function () {
      return (this.data && this.data.users) || [];
    },

    /* --------------------------------------------------- profile sync */

    getUserState: function (userId) {
      if (this.mode === "demo") return Promise.resolve(Store.state);
      return this.request("GET", "/api/users/" + encodeURIComponent(userId) + "/state").catch(function () {
        return Store.state;
      });
    },

    putUserState: function (userId, state) {
      if (this.mode === "demo") return Promise.resolve(true);
      return this.request("PUT", "/api/users/" + encodeURIComponent(userId) + "/state", state).catch(function () {
        return false;
      });
    },

    /* Debounced so a seek every few seconds does not hammer the server. */
    queueProfileSync: function () {
      if (this.mode !== "live") return;
      var self = this;
      clearTimeout(this._syncTimer);
      this._syncTimer = setTimeout(function () {
        self.putUserState(self.config.profileId, Store.state);
      }, 1500);
    },

    /* ------------------------------------------------------------- admin */

    adminLogin: function (user, pass) {
      var self = this;
      if (this.mode === "demo") {
        return delay(120).then(function () {
          var demo = self.config.demoAdmin;
          if (user === demo.user && pass === demo.pass) {
            self.token = "demo-session";
            return { token: self.token, user: { name: "Admin", role: "admin" } };
          }
          throw fail(401, "Wrong username or password");
        });
      }
      return this.request("POST", "/api/auth/login", { username: user, password: pass }).then(function (payload) {
        self.token = payload.token;
        return payload;
      });
    },

    setToken: function (token) {
      this.token = token;
      if (token) U.storage.set(TOKEN_KEY, token);
      else U.storage.remove(TOKEN_KEY);
    },

    isAdmin: function () {
      return !!this.token;
    },

    adminLogout: function () {
      this.setToken(null);
    },

    list: function (resource) {
      if (this.mode === "demo") {
        if (resource === "channels") return Promise.resolve(this.channels(true));
        if (resource === "videos") return Promise.resolve(this.videos(true));
        if (resource === "users") return Promise.resolve(this.users());
        if (resource === "epg") return Promise.resolve((this.data.epg || []).slice());
        return Promise.resolve([]);
      }
      return this.request("GET", "/api/admin/" + resource, null, true);
    },

    create: function (resource, item) {
      var self = this;
      if (this.mode === "demo") {
        return delay(60).then(function () {
          self._demoBucket(resource).push(item);
          self.saveDemo();
          return item;
        });
      }
      return this.request("POST", "/api/admin/" + resource, item, true).then(function (payload) {
        return payload;
      });
    },

    update: function (resource, id, item) {
      var self = this;
      if (this.mode === "demo") {
        return delay(60).then(function () {
          var bucket = self._demoBucket(resource);
          for (var i = 0; i < bucket.length; i++) {
            if (bucket[i].id === id) {
              bucket[i] = item;
              self.saveDemo();
              return item;
            }
          }
          throw fail(404, "Not found");
        });
      }
      return this.request("PUT", "/api/admin/" + resource + "/" + encodeURIComponent(id), item, true);
    },

    remove: function (resource, id) {
      var self = this;
      if (this.mode === "demo") {
        return delay(60).then(function () {
          var bucket = self._demoBucket(resource);
          var index = -1;
          for (var i = 0; i < bucket.length; i++) {
            if (bucket[i].id === id) index = i;
          }
          if (index === -1) throw fail(404, "Not found");
          bucket.splice(index, 1);
          if (resource === "channels") {
            self.data.epg = (self.data.epg || []).filter(function (entry) {
              return entry.channelId !== id;
            });
          }
          self.saveDemo();
          return true;
        });
      }
      return this.request("DELETE", "/api/admin/" + resource + "/" + encodeURIComponent(id), null, true);
    },

    reorder: function (resource, ids) {
      var self = this;
      if (this.mode === "demo") {
        return delay(40).then(function () {
          var bucket = self._demoBucket(resource);
          var byId = {};
          bucket.forEach(function (item) {
            byId[item.id] = item;
          });
          var ordered = ids.map(function (id) {
            return byId[id];
          }).filter(Boolean);
          bucket.forEach(function (item) {
            if (ids.indexOf(item.id) === -1) ordered.push(item);
          });
          self.data[resource] = ordered;
          self.saveDemo();
          return ordered;
        });
      }
      return this.request("POST", "/api/admin/" + resource + "/order", { ids: ids }, true);
    },

    _demoBucket: function (resource) {
      if (resource === "epg") {
        this.data.epg = this.data.epg || [];
        return this.data.epg;
      }
      if (!this.data[resource]) this.data[resource] = [];
      return this.data[resource];
    }
  };

  /* The settings screen needs two small pieces of the live-server path: a
     reachability check before an address is saved, and the save itself. */
  Api.checkServer = function (url) {
    var address = String(url || "").replace(/\/$/, "");
    if (!address) return Promise.resolve(false);
    var controller = global.AbortController ? new global.AbortController() : null;
    var timer = global.setTimeout(function () {
      if (controller) controller.abort();
    }, 6000);
    return fetch(address + "/api/health", controller ? { signal: controller.signal } : {})
      .then(function (res) {
        global.clearTimeout(timer);
        if (!res.ok) return false;
        return res.json().then(function (body) {
          return !!(body && body.ok !== false);
        }).catch(function () {
          return true;
        });
      })
      .catch(function () {
        global.clearTimeout(timer);
        return false;
      });
  };

  Api.setServerUrl = function (url) {
    var address = String(url || "").replace(/\/$/, "");
    U.storage.set("auroratv.server.v1", address);
    this.serverUrl = address;
    this.mode = address ? "live" : "demo";
    return address;
  };

  global.Api = Api;
})(window);
