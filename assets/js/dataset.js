/* Aurora TV — builds the bundled demo dataset from catalog.json.
   The guide is generated relative to "now" so the demo always looks live.
   On a real server the same shape is stored and served as-is. */
(function (global) {
  "use strict";

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function isoAt(date) {
    return date.toISOString();
  }

  function buildEpg(channels, templates, now) {
    var entries = [];
    var dayStart = U.startOfDay(now);
    var from = new Date(dayStart.getTime() - 24 * 3600 * 1000);
    var until = new Date(dayStart.getTime() + 48 * 3600 * 1000);

    channels.forEach(function (channel) {
      var template = templates[channel.id];
      if (!template || !template.length) return;
      var cursor = new Date(from.getTime());
      var guard = 0;
      while (cursor < until && guard < 500) {
        guard++;
        for (var i = 0; i < template.length && cursor < until; i++) {
          var item = template[i];
          var start = new Date(cursor.getTime());
          var end = new Date(start.getTime() + item.minutes * 60000);
          entries.push({
            id: channel.id + "-" + start.getTime(),
            channelId: channel.id,
            title: clone(item.title),
            description: clone(item.desc || { en: "", ar: "" }),
            startsAt: isoAt(start),
            endsAt: isoAt(end),
            category: channel.category,
            rating: item.rating || "PG"
          });
          cursor = end;
        }
      }
    });
    return entries;
  }

  function build(catalog, now) {
    var data = clone(catalog);
    data.channels = data.channels.map(function (channel) {
      return channel;
    });
    data.videos = data.videos.map(function (video) {
      return video;
    });
    data.epg = buildEpg(data.channels, catalog.epgTemplates || {}, now || new Date());
    data.builtAt = U.startOfDay(now || new Date()).toISOString().slice(0, 10);
    return data;
  }

  function programmesFor(data, channelId, from, to) {
    var fromMs = from.getTime();
    var toMs = to.getTime();
    return data.epg
      .filter(function (entry) {
        if (channelId && entry.channelId !== channelId) return false;
        var start = new Date(entry.startsAt).getTime();
        var end = new Date(entry.endsAt).getTime();
        return end > fromMs && start < toMs;
      })
      .sort(function (a, b) {
        return new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();
      });
  }

  function nowNext(data, channelId, at) {
    var when = at || new Date();
    var list = programmesFor(data, channelId, new Date(when.getTime() - 12 * 3600 * 1000), new Date(when.getTime() + 12 * 3600 * 1000));
    var nowItem = null;
    var nextItem = null;
    for (var i = 0; i < list.length; i++) {
      var start = new Date(list[i].startsAt).getTime();
      var end = new Date(list[i].endsAt).getTime();
      if (start <= when.getTime() && end > when.getTime()) {
        nowItem = list[i];
        nextItem = list[i + 1] || null;
        break;
      }
    }
    return { now: nowItem, next: nextItem };
  }

  global.Dataset = {
    build: build,
    programmesFor: programmesFor,
    nowNext: nowNext,
    clone: clone
  };
})(window);
