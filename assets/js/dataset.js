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


  /* A catalogue small enough to live inside the bundle. If the network never
     answers - a stalled CDN, a locked-down network, a server that is down -
     the app still boots with this instead of sitting on the boot screen. */
  var FALLBACK_CATALOG = {
    server: { name: "Aurora TV", version: "1.0.0", apiVersion: "1", languages: ["en", "ar"] },
    categories: [
      { id: "movies", name: { en: "Films", ar: "أفلام" } },
      { id: "animation", name: { en: "Animation", ar: "رسوم متحركة" } }
    ],
    channels: [
      {
        id: "ch-101",
        number: 101,
        name: { en: "Aurora Cinema", ar: "أورورا سينما" },
        logoText: "AC",
        color: "#b3261e",
        category: "movies",
        language: "en",
        enabled: true,
        description: { en: "Feature films back to back.", ar: "أفلام متتابعة." },
        stream: { hls: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8" }
      },
      {
        id: "ch-102",
        number: 102,
        name: { en: "Aurora Animation", ar: "أورورا أنيميشن" },
        logoText: "AA",
        color: "#f4a300",
        category: "animation",
        language: "en",
        enabled: true,
        description: { en: "Animation for all ages.", ar: "رسوم متحركة لكل الأعمار." },
        stream: { hls: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8" }
      }
    ],
    videos: [
      {
        id: "v-big-buck-bunny",
        title: { en: "Big Buck Bunny", ar: "الأرنب الكبير" },
        category: "animation",
        year: 2008,
        durationSec: 634,
        rating: "G",
        poster: "assets/img/poster-big-buck-bunny.jpg",
        backdrop: "assets/img/backdrop-big-buck-bunny.jpg",
        featured: true,
        enabled: true,
        description: {
          en: "Blender's open animation short: a gentle rabbit deals with three rodents.",
          ar: "فيلم رسوم متحركة مفتوح من بلندر."
        },
        stream: { hls: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8" },
        subtitles: [
          { lang: "en", label: { en: "English (scene description)", ar: "الإنجليزية (وصف المشهد)" }, src: "assets/subs/big-buck-bunny.en.vtt" },
          { lang: "ar", label: { en: "Arabic (scene description)", ar: "العربية (وصف المشهد)" }, src: "assets/subs/big-buck-bunny.ar.vtt" }
        ]
      }
    ],
    epgTemplates: {
      "ch-101": [
        { title: { en: "Big Buck Bunny", ar: "الأرنب الكبير" }, minutes: 120, rating: "G", desc: { en: "Animation, 2008.", ar: "رسوم متحركة، ٢٠٠٨." } },
        { title: { en: "Coming up", ar: "التالي" }, minutes: 5, rating: "PG", desc: { en: "What is on next.", ar: "ما يُعرض بعد قليل." } }
      ],
      "ch-102": [
        { title: { en: "Big Buck Bunny", ar: "الأرنب الكبير" }, minutes: 115, rating: "G", desc: { en: "Animation, 2008.", ar: "رسوم متحركة، ٢٠٠٨." } },
        { title: { en: "Station ident", ar: "فاصل القناة" }, minutes: 5, rating: "PG", desc: { en: "A minute of the channel's own.", ar: "دقيقة من إنتاج القناة." } }
      ]
    },
    users: [{ id: "u-viewer", name: "Living Room", role: "viewer", enabled: true, pin: "1234", note: "Default TV profile" }]
  };

  global.Dataset = {
    build: build,
    fallback: function () {
      return clone(FALLBACK_CATALOG);
    },
    programmesFor: programmesFor,
    nowNext: nowNext,
    clone: clone
  };
})(window);
