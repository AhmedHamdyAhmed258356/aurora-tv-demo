/* Aurora TV — the viewer's own state: language, playback preferences,
   favourites and resume points. Local-first: it survives a lost server and
   syncs to the server when one is configured. */
(function (global) {
  "use strict";

  var KEY = "auroratv.state.v1";

  var Store = {
    state: {
      lang: "en",
      quality: "auto",
      subtitles: "off",
      favourites: { channels: [], videos: [] },
      progress: {}
    },

    load: function () {
      var saved = U.storage.get(KEY, null);
      if (saved && typeof saved === "object") {
        this.state.lang = saved.lang || this.state.lang;
        this.state.quality = saved.quality || this.state.quality;
        this.state.subtitles = saved.subtitles || this.state.subtitles;
        if (saved.favourites) {
          this.state.favourites.channels = saved.favourites.channels || [];
          this.state.favourites.videos = saved.favourites.videos || [];
        }
        this.state.progress = saved.progress || {};
      }
      return this.state;
    },

    save: function () {
      U.storage.set(KEY, this.state);
      if (global.Api && Api.queueProfileSync) Api.queueProfileSync();
    },

    setLang: function (lang) {
      this.state.lang = lang;
      this.save();
    },

    setQuality: function (quality) {
      this.state.quality = quality;
      this.save();
    },

    setSubtitles: function (mode) {
      this.state.subtitles = mode;
      this.save();
    },

    favourites: function (type) {
      return this.state.favourites[type] || [];
    },

    isFavourite: function (type, id) {
      return this.favourites(type).indexOf(id) !== -1;
    },

    toggleFavourite: function (type, id) {
      var list = this.favourites(type);
      var at = list.indexOf(id);
      if (at === -1) {
        list.push(id);
      } else {
        list.splice(at, 1);
      }
      this.state.favourites[type] = list;
      this.save();
      return at === -1;
    },

    /* progress: { [videoId]: { t, duration, updatedAt } } */
    setProgress: function (videoId, t, duration) {
      if (!videoId || !isFinite(t) || t < 1) return;
      if (duration && t > duration - 20) {
        delete this.state.progress[videoId];
      } else {
        this.state.progress[videoId] = {
          t: Math.floor(t),
          duration: Math.floor(duration || 0),
          updatedAt: Date.now()
        };
      }
      this.save();
    },

    getProgress: function (videoId) {
      return this.state.progress[videoId] || null;
    },

    clearProgress: function (videoId) {
      if (videoId) delete this.state.progress[videoId];
      else this.state.progress = {};
      this.save();
    },

    continueWatching: function () {
      var progress = this.state.progress;
      var ids = Object.keys(progress);
      ids.sort(function (a, b) {
        return (progress[b].updatedAt || 0) - (progress[a].updatedAt || 0);
      });
      return ids;
    }
  };

  global.Store = Store;
})(window);
