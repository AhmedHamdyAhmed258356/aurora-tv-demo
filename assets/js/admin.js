/* Aurora TV — admin panel.
   Manages channels, films, guide entries and users through the same JSON
   contract the player reads. Works on a keyboard: Tab and arrows move,
   Enter edits, Space toggles, Delete removes, Alt+Arrow reorders, N is new. */
(function (global) {
  "use strict";

  var CATEGORIES = [];

  function catOptions() {
    return CATEGORIES.map(function (category) {
      return { value: category.id, label: category.name.en + " / " + category.name.ar };
    });
  }

  function getPath(object, path) {
    return path.split(".").reduce(function (acc, key) {
      return acc && acc[key] !== undefined ? acc[key] : undefined;
    }, object);
  }

  function setPath(object, path, value) {
    var parts = path.split(".");
    var cursor = object;
    for (var i = 0; i < parts.length - 1; i++) {
      if (!cursor[parts[i]] || typeof cursor[parts[i]] !== "object") cursor[parts[i]] = {};
      cursor = cursor[parts[i]];
    }
    cursor[parts[parts.length - 1]] = value;
  }

  function esc(value) {
    return U.esc(value === undefined || value === null ? "" : value);
  }

  function isoLocal(date) {
    var pad = function (n) {
      return (n < 10 ? "0" : "") + n;
    };
    return (
      date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate()) +
      "T" + pad(date.getHours()) + ":" + pad(date.getMinutes())
    );
  }

  function fmtDateTime(iso) {
    var date = new Date(iso);
    return (
      date.toLocaleDateString("en-GB", { day: "2-digit", month: "short" }) +
      " · " +
      date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
    );
  }

  /* ------------------------------------------------------------ resources */

  var RESOURCES = {
    channels: {
      label: "Channels",
      title: "Channels",
      sub: "Every channel in the lineup, in the order viewers see them.",
      columns: [
        { label: "#", width: "4.5rem", render: function (row) { return '<span class="num">' + esc(row.number) + "</span>"; } },
        {
          label: "Channel",
          render: function (row) {
            return (
              '<div style="display:flex;align-items:center;gap:.6rem">' +
              '<span class="logo-chip" style="background:' + esc(row.color) + '">' + esc(row.logoText) + "</span>" +
              '<span><span class="name">' + esc(row.name.en) + '</span><span class="sub">' + esc(row.name.ar) + "</span></span></div>"
            );
          }
        },
        { label: "Category", render: function (row) { return esc(categoryLabel(row.category)); } },
        { label: "Language", render: function (row) { return esc(row.language); } },
        {
          label: "Stream",
          render: function (row) {
            return '<span class="truncate" style="display:block;max-width:20rem">' + esc(row.stream && row.stream.hls) + "</span>";
          }
        },
        { label: "Status", render: statusBadge }
      ],
      fields: [
        { path: "number", label: "Channel number", type: "number", required: true },
        { path: "name.en", label: "Name (English)", type: "text", required: true },
        { path: "name.ar", label: "Name (Arabic)", type: "text" },
        { path: "logoText", label: "Logo letters", type: "text", maxlength: 3 },
        { path: "color", label: "Logo colour", type: "color" },
        { path: "category", label: "Category", type: "select", options: catOptions },
        {
          path: "language",
          label: "Language",
          type: "select",
          options: function () {
            return [
              { value: "en", label: "English" },
              { value: "ar", label: "Arabic" }
            ];
          }
        },
        { path: "stream.hls", label: "HLS stream URL", type: "text", required: true, wide: true },
        { path: "description.en", label: "Description (English)", type: "textarea", wide: true },
        { path: "description.ar", label: "Description (Arabic)", type: "textarea", wide: true },
        { path: "enabled", label: "Enabled — visible in the player", type: "checkbox", wide: true }
      ],
      blank: function () {
        return {
          id: "",
          number: 100,
          name: { en: "", ar: "" },
          logoText: "TV",
          color: "#5b8cff",
          category: "news",
          language: "en",
          enabled: true,
          description: { en: "", ar: "" },
          stream: { hls: "" }
        };
      }
    },

    videos: {
      label: "Films",
      title: "Films and series",
      sub: "On-demand titles: poster, stream and metadata.",
      columns: [
        {
          label: "",
          width: "5rem",
          render: function (row) {
            return '<img class="thumb" src="' + esc(row.poster) + '" alt="">';
          }
        },
        {
          label: "Title",
          render: function (row) {
            return '<span class="name">' + esc(row.title.en) + '</span><span class="sub">' + esc(row.title.ar) + "</span>";
          }
        },
        { label: "Category", render: function (row) { return esc(categoryLabel(row.category)); } },
        { label: "Year", width: "5rem", render: function (row) { return esc(row.year); } },
        { label: "Length", width: "6rem", render: function (row) { return esc(U.fmtDuration(row.durationSec)); } },
        {
          label: "Flags",
          render: function (row) {
            return (row.featured ? '<span class="badge featured">Featured</span> ' : "") + statusBadge(row);
          }
        }
      ],
      fields: [
        { path: "title.en", label: "Title (English)", type: "text", required: true },
        { path: "title.ar", label: "Title (Arabic)", type: "text" },
        { path: "category", label: "Category", type: "select", options: catOptions },
        { path: "year", label: "Year", type: "number" },
        { path: "durationMin", label: "Length (minutes)", type: "number", virtual: true },
        { path: "rating", label: "Rating", type: "text" },
        { path: "poster", label: "Poster image URL", type: "text", wide: true },
        { path: "backdrop", label: "Backdrop image URL", type: "text", wide: true },
        { path: "stream.hls", label: "HLS stream URL", type: "text", required: true, wide: true },
        { path: "description.en", label: "Description (English)", type: "textarea", wide: true },
        { path: "description.ar", label: "Description (Arabic)", type: "textarea", wide: true },
        { path: "featured", label: "Featured on the home screen", type: "checkbox" },
        { path: "enabled", label: "Enabled — visible in the player", type: "checkbox" }
      ],
      blank: function () {
        return {
          id: "",
          title: { en: "", ar: "" },
          category: "movies",
          year: new Date().getFullYear(),
          durationSec: 3600,
          rating: "PG",
          poster: "assets/img/poster-last-signal.jpg",
          backdrop: "assets/img/backdrop-last-signal.jpg",
          featured: false,
          enabled: true,
          description: { en: "", ar: "" },
          stream: { hls: "" },
          subtitles: []
        };
      }
    },

    epg: {
      label: "Guide",
      title: "Programme guide",
      sub: "What is on, per channel. Entries drive the guide grid.",
      columns: [
        { label: "Starts", width: "11rem", render: function (row) { return '<span class="num">' + esc(fmtDateTime(row.startsAt)) + "</span>"; } },
        { label: "Ends", width: "11rem", render: function (row) { return '<span class="num">' + esc(fmtDateTime(row.endsAt)) + "</span>"; } },
        {
          label: "Channel",
          render: function (row) {
            var channel = Api.channel(row.channelId);
            return esc(channel ? channel.name.en : row.channelId);
          }
        },
        {
          label: "Programme",
          render: function (row) {
            return '<span class="name">' + esc(row.title.en) + '</span><span class="sub">' + esc(row.title.ar) + "</span>";
          }
        },
        { label: "Length", width: "6rem", render: function (row) { return esc(U.fmtDuration((new Date(row.endsAt) - new Date(row.startsAt)) / 1000)); } }
      ],
      fields: [
        {
          path: "channelId",
          label: "Channel",
          type: "select",
          required: true,
          options: function () {
            return Api.channels(true).map(function (channel) {
              return { value: channel.id, label: channel.number + " · " + channel.name.en };
            });
          }
        },
        { path: "title.en", label: "Title (English)", type: "text", required: true },
        { path: "title.ar", label: "Title (Arabic)", type: "text" },
        { path: "startsAtLocal", label: "Starts", type: "datetime-local", required: true, virtual: true },
        { path: "minutes", label: "Length (minutes)", type: "number", required: true, virtual: true },
        { path: "rating", label: "Rating", type: "text" },
        { path: "description.en", label: "Description (English)", type: "textarea", wide: true },
        { path: "description.ar", label: "Description (Arabic)", type: "textarea", wide: true }
      ],
      blank: function () {
        var start = new Date();
        start.setMinutes(0, 0, 0);
        return {
          id: "",
          channelId: (Api.channels()[0] || {}).id || "",
          title: { en: "", ar: "" },
          description: { en: "", ar: "" },
          startsAt: start.toISOString(),
          endsAt: new Date(start.getTime() + 3600000).toISOString(),
          rating: "PG",
          category: "news"
        };
      }
    },

    users: {
      label: "Users",
      title: "Users",
      sub: "Profiles that can use the player, and who can open this panel.",
      columns: [
        { label: "Name", render: function (row) { return '<span class="name">' + esc(row.name) + "</span>"; } },
        { label: "Role", render: function (row) { return esc(row.role); } },
        { label: "PIN", render: function (row) { return row.pin ? "••••" : "—"; } },
        { label: "Note", render: function (row) { return esc(row.note || ""); } },
        { label: "Status", render: statusBadge }
      ],
      fields: [
        { path: "name", label: "Name", type: "text", required: true },
        {
          path: "role",
          label: "Role",
          type: "select",
          options: function () {
            return [
              { value: "viewer", label: "Viewer" },
              { value: "admin", label: "Admin" }
            ];
          }
        },
        { path: "pin", label: "PIN (4 digits)", type: "text", maxlength: 4 },
        { path: "note", label: "Note", type: "text" },
        { path: "enabled", label: "Enabled", type: "checkbox" }
      ],
      blank: function () {
        return { id: "", name: "", role: "viewer", pin: "", enabled: true, note: "" };
      }
    }
  };

  function categoryLabel(id) {
    var match = CATEGORIES.filter(function (category) {
      return category.id === id;
    })[0];
    return match ? match.name.en : id;
  }

  function statusBadge(row) {
    if (row.enabled === false) return '<span class="badge off">Disabled</span>';
    return '<span class="badge on">Live</span>';
  }

  /* ------------------------------------------------------------------ app */

  var Admin = {
    resource: "channels",
    rows: [],
    filter: "",
    editing: null,
    editingId: null,

    boot: function () {
      var self = this;
      Api.init(global.TV_CONFIG).then(function () {
        CATEGORIES = Api.categories();
        U.$("#boot").hidden = true;
        self.paintVersion();
        if (Api.isAdmin()) self.enter();
        else self.showLogin();
      }).catch(function (error) {
        U.$("#boot").textContent = "Could not load data: " + (error.message || error);
      });

      U.$("#loginForm").addEventListener("submit", function (event) {
        event.preventDefault();
        self.login();
      });
      U.$("#logout").addEventListener("click", function () {
        Api.adminLogout();
        self.showLogin();
      });
      U.$("#newBtn").addEventListener("click", function () {
        self.openForm(null);
      });
      U.$("#filter").addEventListener("input", function (event) {
        self.filter = event.target.value;
        self.renderTable();
      });
      U.$("#modalForm").addEventListener("submit", function (event) {
        event.preventDefault();
        self.save();
      });
      U.$("#modalCancel").addEventListener("click", function () {
        self.closeForm();
      });
      U.$("#modalClose").addEventListener("click", function () {
        self.closeForm();
      });
      U.$("#tableBody").addEventListener("click", function (event) {
        self.onRowClick(event);
      });
      U.$("#tableBody").addEventListener("keydown", function (event) {
        self.onRowKey(event);
      });
      document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && !U.$("#modal").hidden) {
          self.closeForm();
          return;
        }
        var tag = (event.target.tagName || "").toLowerCase();
        if (tag === "input" || tag === "textarea" || tag === "select") return;
        if (event.key === "n" || event.key === "N") {
          event.preventDefault();
          self.openForm(null);
        }
      });
    },

    paintVersion: function () {
      U.$("#sideVersion").textContent = "Aurora TV " + global.TV_CONFIG.version + " · " + (Api.mode === "live" ? "live server" : "demo dataset");
      var pill = U.$("#dataPill");
      pill.textContent = Api.mode === "live" ? "Live server" : "Demo dataset";
      pill.classList.toggle("is-live", Api.mode === "live");
    },

    showLogin: function () {
      U.$("#login").hidden = false;
      U.$("#shell").hidden = true;
      U.$("#loginUser").focus();
    },

    enter: function () {
      U.$("#login").hidden = true;
      U.$("#shell").hidden = false;
      this.paintNav();
      this.select("channels");
    },

    login: function () {
      var self = this;
      var user = U.$("#loginUser").value.trim();
      var pass = U.$("#loginPass").value;
      var error = U.$("#loginError");
      error.hidden = true;
      Api.adminLogin(user, pass)
        .then(function (result) {
          Api.setToken(result.token);
          U.$("#loginPass").value = "";
          self.enter();
        })
        .catch(function (err) {
          error.textContent = err.status === 401 ? "Wrong username or password." : err.message || "Sign in failed.";
          error.hidden = false;
        });
    },

    paintNav: function () {
      var self = this;
      var items = [
        { id: "channels", label: "Channels", count: Api.channels(true).length },
        { id: "videos", label: "Films", count: Api.videos(true).length },
        { id: "epg", label: "Guide", count: (Api.data.epg || []).length },
        { id: "users", label: "Users", count: Api.users().length },
        { id: "data", label: "Data & export", count: null }
      ];
      U.$("#sideNav").innerHTML = items
        .map(function (item) {
          return (
            '<button type="button" class="nav-item' + (self.resource === item.id ? " is-active" : "") + '" data-resource="' + item.id + '">' +
            "<span>" + esc(item.label) + "</span>" +
            (item.count !== null ? '<span class="count">' + item.count + "</span>" : "") +
            "</button>"
          );
        })
        .join("");
      U.$$("#sideNav .nav-item").forEach(function (button) {
        button.addEventListener("click", function () {
          self.select(button.getAttribute("data-resource"));
        });
      });
    },

    select: function (resource) {
      this.resource = resource;
      this.filter = "";
      U.$("#filter").value = "";
      this.paintNav();
      if (resource === "data") {
        this.renderData();
        return;
      }
      U.$("#newBtn").hidden = false;
      this.load();
    },

    load: function () {
      var self = this;
      var resource = this.resource;
      Api.list(resource).then(function (rows) {
        self.rows = rows.slice();
        self.renderTable();
      }).catch(function (error) {
        self.toast("Could not load: " + error.message);
      });
    },

    renderTable: function () {
      var config = RESOURCES[this.resource];
      U.$("#pageTitle").textContent = config.title;
      U.$("#pageSub").textContent = config.sub;
      U.$("#table").hidden = false;
      U.$("#tableEmpty").hidden = true;

      U.$("#tableHead").innerHTML =
        "<tr>" +
        config.columns
          .map(function (column) {
            return '<th style="' + (column.width ? "width:" + column.width : "") + '">' + esc(column.label) + "</th>";
          })
          .join("") +
        '<th style="width:9rem"></th></tr>';

      var term = this.filter.trim().toLowerCase();
      var rows = this.rows.filter(function (row) {
        if (!term) return true;
        return JSON.stringify(row).toLowerCase().indexOf(term) !== -1;
      });

      if (!rows.length) {
        U.$("#tableEmpty").hidden = false;
        U.$("#tableEmpty").innerHTML = term
          ? "No matches for “" + esc(this.filter) + "”."
          : "Nothing here yet. Press <b>N</b> to add the first one.";
        U.$("#tableBody").innerHTML = "";
        return;
      }

      U.$("#tableBody").innerHTML = rows
        .map(function (row) {
          return (
            '<tr tabindex="0" data-id="' + esc(row.id) + '"' + (row.enabled === false ? ' class="is-off"' : "") + ">" +
            config.columns
              .map(function (column) {
                return "<td>" + column.render(row) + "</td>";
              })
              .join("") +
            '<td><div class="row-actions">' +
            '<button type="button" class="icon-btn" data-act="up" title="Move up (Alt+↑)">↑</button>' +
            '<button type="button" class="icon-btn" data-act="down" title="Move down (Alt+↓)">↓</button>' +
            '<button type="button" class="icon-btn" data-act="toggle" title="Enable or disable (Space)">' + (row.enabled === false ? "◻" : "◼") + "</button>" +
            '<button type="button" class="icon-btn danger" data-act="delete" title="Delete (Del)">✕</button>' +
            "</div></td></tr>"
          );
        })
        .join("");
    },

    onRowClick: function (event) {
      var row = event.target.closest("tr[data-id]");
      if (!row) return;
      var id = row.getAttribute("data-id");
      var action = event.target.closest("[data-act]");
      if (!action) {
        this.openForm(id);
        return;
      }
      var act = action.getAttribute("data-act");
      if (act === "up") this.move(id, -1);
      else if (act === "down") this.move(id, 1);
      else if (act === "toggle") this.toggle(id);
      else if (act === "delete") this.remove(id);
    },

    onRowKey: function (event) {
      var row = event.target.closest("tr[data-id]");
      if (!row) return;
      var id = row.getAttribute("data-id");
      if (event.key === "Enter") {
        event.preventDefault();
        this.openForm(id);
      } else if (event.key === " ") {
        event.preventDefault();
        this.toggle(id);
      } else if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        this.remove(id);
      } else if (event.altKey && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
        event.preventDefault();
        this.move(id, event.key === "ArrowUp" ? -1 : 1);
      }
    },

    /* -------------------------------------------------------------- forms */

    openForm: function (id) {
      var config = RESOURCES[this.resource];
      /* Pages without a create form (Data & export) have no config; the button
         is hidden there, and this keeps a stray call harmless. */
      if (!config) return;
      var item = id ? this.rows.filter(function (row) { return row.id === id; })[0] : null;
      this.editingId = id || null;
      this.editing = item ? JSON.parse(JSON.stringify(item)) : config.blank();

      if (this.resource === "videos") {
        this.editing.durationMin = Math.round((this.editing.durationSec || 0) / 60);
      }
      if (this.resource === "epg") {
        this.editing.startsAtLocal = isoLocal(new Date(this.editing.startsAt));
        this.editing.minutes = Math.round((new Date(this.editing.endsAt) - new Date(this.editing.startsAt)) / 60000);
      }

      U.$("#modalTitle").textContent = (id ? "Edit " : "New ") + config.label.toLowerCase().replace(/s$/, "");
      U.$("#modalBody").innerHTML = config.fields.map(this.fieldHtml.bind(this)).join("");
      U.$("#formError").hidden = true;
      U.$("#modal").hidden = false;
      var first = U.$("#modalBody input, #modalBody select, #modalBody textarea");
      if (first) first.focus();
    },

    fieldHtml: function (field) {
      var value = getPath(this.editing, field.path);
      if (value === undefined || value === null) value = "";
      var id = "f_" + field.path.replace(/\./g, "_");
      var control;

      if (field.type === "select") {
        var options = typeof field.options === "function" ? field.options() : field.options || [];
        control =
          '<select id="' + id + '" data-path="' + field.path + '">' +
          options
            .map(function (option) {
              return '<option value="' + esc(option.value) + '"' + (String(option.value) === String(value) ? " selected" : "") + ">" + esc(option.label) + "</option>";
            })
            .join("") +
          "</select>";
      } else if (field.type === "textarea") {
        control = '<textarea id="' + id + '" data-path="' + field.path + '">' + esc(value) + "</textarea>";
      } else if (field.type === "checkbox") {
        return (
          '<label class="field-check"><input type="checkbox" id="' + id + '" data-path="' + field.path + '" data-type="checkbox"' +
          (value ? " checked" : "") + "><span>" + esc(field.label) + "</span></label>"
        );
      } else {
        control =
          '<input id="' + id + '" data-path="' + field.path + '" type="' + (field.type || "text") + '"' +
          (field.maxlength ? ' maxlength="' + field.maxlength + '"' : "") +
          (field.type === "color" ? ' style="height:2.6rem;padding:.2rem"' : "") +
          ' value="' + esc(value) + '">';
      }

      return (
        '<label class="field"' + (field.wide ? ' style="grid-column:1/-1"' : "") + ">" +
        "<span>" + esc(field.label) + (field.required ? " *" : "") + "</span>" +
        control +
        "</label>"
      );
    },

    collect: function () {
      var config = RESOURCES[this.resource];
      var item = JSON.parse(JSON.stringify(this.editing));
      var error = "";

      config.fields.forEach(function (field) {
        var el = U.$('[data-path="' + field.path + '"]');
        if (!el) return;
        var value;
        if (field.type === "checkbox") value = el.checked;
        else if (field.type === "number") value = el.value === "" ? null : Number(el.value);
        else value = el.value;
        if (field.required && (value === "" || value === null)) error = error || field.label + " is required.";
        setPath(item, field.path, value);
      });

      if (error) return { error: error };

      if (this.resource === "videos") {
        item.durationSec = Math.max(0, Math.round((item.durationMin || 0) * 60));
        delete item.durationMin;
      }
      if (this.resource === "epg") {
        var start = new Date(item.startsAtLocal);
        if (isNaN(start.getTime())) return { error: "Start date is not valid." };
        var minutes = Number(item.minutes) || 0;
        if (minutes < 5) return { error: "Length must be at least 5 minutes." };
        item.startsAt = start.toISOString();
        item.endsAt = new Date(start.getTime() + minutes * 60000).toISOString();
        item.category = (Api.channel(item.channelId) || {}).category || "news";
        delete item.startsAtLocal;
        delete item.minutes;
      }

      if (!item.id) {
        item.id = (this.resource === "epg" ? "epg-" : this.resource.slice(0, 2) + "-") + Date.now().toString(36);
      }
      return { item: item };
    },

    save: function () {
      var self = this;
      var result = this.collect();
      if (result.error) {
        var box = U.$("#formError");
        box.textContent = result.error;
        box.hidden = false;
        return;
      }
      var item = result.item;
      var request = this.editingId
        ? Api.update(this.resource, this.editingId, item)
        : Api.create(this.resource, item);

      request
        .then(function () {
          self.closeForm();
          self.toast(self.editingId ? "Saved." : "Added.");
          self.load();
          self.paintNav();
        })
        .catch(function (error) {
          var box = U.$("#formError");
          box.textContent = error.message || "Could not save.";
          box.hidden = false;
        });
    },

    closeForm: function () {
      U.$("#modal").hidden = true;
      U.$("#modalBody").innerHTML = "";
      this.editing = null;
      this.editingId = null;
    },

    toggle: function (id) {
      var self = this;
      var row = this.rows.filter(function (item) { return item.id === id; })[0];
      if (!row) return;
      var next = JSON.parse(JSON.stringify(row));
      next.enabled = next.enabled === false;
      Api.update(this.resource, id, next).then(function () {
        self.toast(next.enabled ? "Enabled." : "Disabled.");
        self.load();
      });
    },

    remove: function (id) {
      var self = this;
      var row = this.rows.filter(function (item) { return item.id === id; })[0];
      if (!row) return;
      var name = row.name ? row.name.en : row.title ? row.title.en : row.id;
      if (!global.confirm("Delete “" + name + "”? This cannot be undone.")) return;
      Api.remove(this.resource, id).then(function () {
        self.toast("Deleted.");
        self.load();
        self.paintNav();
      }).catch(function (error) {
        self.toast("Could not delete: " + error.message);
      });
    },

    move: function (id, delta) {
      var self = this;
      var ids = this.rows.map(function (row) { return row.id; });
      var index = ids.indexOf(id);
      var target = index + delta;
      if (index === -1 || target < 0 || target >= ids.length) return;
      ids.splice(target, 0, ids.splice(index, 1)[0]);
      Api.reorder(this.resource, ids).then(function () {
        self.load();
      });
    },

    /* ---------------------------------------------------------- data page */

    renderData: function () {
      U.$("#pageTitle").textContent = "Data & export";
      U.$("#pageSub").textContent = "Where the content comes from, and how to move it to your own server.";
      U.$("#newBtn").hidden = true;
      U.$("#table").hidden = true;
      U.$("#tableEmpty").hidden = true;
      U.$("#tableBody").innerHTML = "";
      U.$("#tableHead").innerHTML = "";

      var data = Api.data;
      var counts = {
        channels: (data.channels || []).length,
        videos: (data.videos || []).length,
        epg: (data.epg || []).length,
        users: (data.users || []).length
      };

      U.$("#tableEmpty").hidden = false;
      U.$("#tableEmpty").innerHTML =
        '<div style="text-align:left;max-width:46rem;margin:0 auto;display:grid;gap:1.4rem">' +
        "<div><h3 style=\"font-size:1rem;margin-bottom:.5rem\">Data source</h3>" +
        '<p style="color:var(--text-2);line-height:1.6">' +
        (Api.mode === "live"
          ? "Reading and writing to <b>" + esc(Api.serverUrl) + "</b> over the JSON contract in the README."
          : "Running on the bundled demo dataset. Admin edits are saved in this browser. Point <code>TV_CONFIG.serverUrl</code> in <code>assets/js/config.js</code> at your own server to go live.") +
        "</p></div>" +
        '<div><h3 style="font-size:1rem;margin-bottom:.5rem">Contents</h3><p style="color:var(--text-2)">' +
        counts.channels + " channels · " + counts.videos + " films · " + counts.epg + " guide entries · " + counts.users + " users</p></div>" +
        '<div style="display:flex;gap:.6rem;flex-wrap:wrap">' +
        '<button type="button" class="abtn abtn-primary" id="exportBtn">Download JSON</button>' +
        '<button type="button" class="abtn" id="regenBtn">Rebuild sample guide</button>' +
        "</div>" +
        '<p style="color:var(--text-3);font-size:.82rem;line-height:1.6">The downloaded file is the exact shape the server returns from <code>GET /api/catalog</code>. Load it on your server as the starting catalogue.</p>' +
        "</div>";

      U.$("#exportBtn").addEventListener("click", function () {
        var blob = new Blob([JSON.stringify(Api.data, null, 2)], { type: "application/json" });
        var url = URL.createObjectURL(blob);
        var link = document.createElement("a");
        link.href = url;
        link.download = "aurora-tv-catalog.json";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      });

      U.$("#regenBtn").addEventListener("click", function () {
        if (Api.mode !== "demo") return;
        if (!global.confirm("Rebuild the sample guide from scratch? Admin edits in the demo dataset will be lost.")) return;
        Api.regenerateDemo().then(function () {
          Admin.toast("Sample guide rebuilt.");
          Admin.paintNav();
          Admin.renderData();
        });
      });
    },

    toast: function (message) {
      var layer = U.$("#toasts");
      var node = document.createElement("div");
      node.className = "toast";
      node.textContent = message;
      layer.appendChild(node);
      setTimeout(function () {
        node.style.opacity = "0";
        node.style.transition = "opacity 200ms ease";
        setTimeout(function () {
          if (node.parentNode) node.parentNode.removeChild(node);
        }, 220);
      }, 2200);
    }
  };

  global.Admin = Admin;
  document.addEventListener("DOMContentLoaded", function () {
    Admin.boot();
  });
})(window);
