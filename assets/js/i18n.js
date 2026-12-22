/* Aurora TV — bilingual copy. English and Arabic, with the app flipping to RTL
   when Arabic is chosen. Keys are flat on purpose: one lookup, no nesting. */
(function (global) {
  "use strict";

  var dict = {
    en: {
      "nav.home": "Home",
      "nav.live": "Live TV",
      "nav.guide": "Guide",
      "nav.library": "Library",
      "nav.search": "Search",
      "nav.favourites": "My list",
      "nav.settings": "Settings",

      "common.watch": "Watch",
      "common.play": "Play",
      "common.resume": "Resume",
      "common.startOver": "Start over",
      "common.back": "Back",
      "common.close": "Close",
      "common.cancel": "Cancel",
      "common.save": "Save",
      "common.retry": "Try again",
      "common.auto": "Auto",
      "common.off": "Off",
      "common.on": "On",
      "common.now": "Now",
      "common.next": "Next",
      "common.live": "LIVE",
      "common.min": "min",
      "common.loading": "Loading…",
      "common.of": "of",
      "common.all": "All",
      "common.details": "Details",
      "common.empty": "Nothing here yet",

      "home.sub": "Everything from your server, on one screen.",
      "home.continue": "Continue watching",
      "home.liveNow": "Live now",
      "home.featured": "Featured this week",
      "home.films": "Films",
      "home.animation": "Animation",
      "home.family": "Family",
      "home.allTitles": "All titles",
      "home.mylist": "My list",
      "home.watchNow": "Watch now",
      "home.moreInfo": "More info",
      "home.liveHint": "Press OK on a channel to see what is on",
      "home.rowHint": "Arrow keys to browse",

      "live.sub": "Channels from your lineup, with what is on right now.",
      "live.openGuide": "Open the guide",
      "live.channel": "Channel",
      "live.watching": "You are watching",

      "guide.sub": "Two hours back, ten hours ahead. Arrows move through time.",
      "guide.channel": "Channel",
      "guide.programme": "Programme",
      "guide.watchChannel": "Watch channel",
      "guide.timeNow": "Now",
      "guide.past": "Already aired",
      "guide.onNow": "On now",

      "library.sub": "Every film in the catalogue, on demand.",
      "library.count": "titles",

      "detail.meta": "Details",
      "detail.year": "Year",
      "detail.duration": "Duration",
      "detail.rating": "Rating",
      "detail.category": "Category",
      "detail.addFav": "Add to my list",
      "detail.inFav": "In my list",
      "detail.more": "More like this",
      "detail.resumeAt": "You stopped at",

      "search.sub": "Find a film or a channel.",
      "search.placeholder": "Search titles and channels",
      "search.heading": "Results",
      "search.results": "results",
      "search.result": "result",
      "search.noResults": "Nothing matched that search",
      "search.noResultsHint": "Try fewer letters, or a different word.",
      "search.hint": "Type with the arrows and OK, or use a keyboard.",
      "search.space": "Space",
      "search.delete": "Delete",
      "search.clear": "Clear",
      "search.done": "Done",
      "search.popular": "Popular now",
      "search.startWith": "Start with these",

      "fav.sub": "Channels and titles you saved.",
      "fav.channels": "Channels",
      "fav.titles": "Titles",
      "fav.empty": "Your list is empty",
      "fav.emptyHint": "Press OK on a film or a channel and choose “Add to my list”.",
      "fav.suggest": "Start with these",
      "fav.added": "Added to my list",
      "fav.removed": "Removed from my list",

      "settings.sub": "Language, playback and where the content comes from.",
      "settings.language": "Language",
      "settings.languageHint": "The interface flips to right-to-left in Arabic.",
      "settings.quality": "Default quality",
      "settings.qualityHint": "Used when a stream starts. You can still change it during playback.",
      "settings.subtitles": "Subtitles",
      "settings.subtitlesHint": "Turn on the first subtitle track a stream provides.",
      "settings.server": "Content server",
      "settings.serverHint": "Every channel, film and programme is read from this address.",
      "settings.mode": "Data source",
      "settings.modeDemo": "Bundled demo dataset",
      "settings.modeLive": "Live server",
      "settings.storage": "Watch history",
      "settings.storageHint": "Clears resume points and progress on this TV.",
      "settings.clear": "Clear",
      "settings.cleared": "Watch history cleared",
      "settings.about": "About",
      "settings.version": "Version",
      "settings.admin": "Admin panel",
      "settings.adminHint": "Manage channels, films, the guide and users.",
      "settings.openAdmin": "Open",

      "player.quality": "Quality",
      "player.subtitles": "Subtitles",
      "player.auto": "Auto",
      "player.playing": "Play",
      "player.paused": "Pause",
      "player.live": "Live",
      "player.resumeTitle": "Pick up where you left off",
      "player.resumeBody": "You watched %s of this title.",
      "player.errorTitle": "This stream could not start",
      "player.errorBody": "The player could not open the stream. Check the server address, or try again.",
      "player.qualityChanged": "Quality set to %s",
      "player.subsOn": "Subtitles: %s",
      "player.subsOff": "Subtitles off",
      "player.noLevels": "This stream offers one quality only",
      "player.noSubs": "No subtitle track in this stream",
      "player.hintOk": "play / pause",
      "player.hintSeek": "seek",
      "player.hintControls": "controls",
      "player.hintBack": "exit",
      "player.channel": "Channel %s",
      "player.upNext": "Next: %s",
      "player.nowPlaying": "Now playing",

      "error.title": "Something went wrong",
      "error.catalog": "The channel and film list could not be loaded. Check the server address in Settings.",
      "error.retry": "Try again"
    },

    ar: {
      "nav.home": "الرئيسية",
      "nav.live": "البث المباشر",
      "nav.guide": "دليل البرامج",
      "nav.library": "المكتبة",
      "nav.search": "بحث",
      "nav.favourites": "قائمتي",
      "nav.settings": "الإعدادات",

      "common.watch": "مشاهدة",
      "common.play": "تشغيل",
      "common.resume": "متابعة",
      "common.startOver": "من البداية",
      "common.back": "رجوع",
      "common.close": "إغلاق",
      "common.cancel": "إلغاء",
      "common.save": "حفظ",
      "common.retry": "إعادة المحاولة",
      "common.auto": "تلقائي",
      "common.off": "إيقاف",
      "common.on": "تشغيل",
      "common.now": "الآن",
      "common.next": "التالي",
      "common.live": "مباشر",
      "common.min": "دقيقة",
      "common.loading": "جارٍ التحميل…",
      "common.of": "من",
      "common.all": "الكل",
      "common.details": "التفاصيل",
      "common.empty": "لا يوجد شيء بعد",

      "home.sub": "كل المحتوى من سيرفرك، على شاشة واحدة.",
      "home.continue": "متابعة المشاهدة",
      "home.liveNow": "يُبث الآن",
      "home.featured": "مختارة هذا الأسبوع",
      "home.films": "أفلام",
      "home.animation": "رسوم متحركة",
      "home.family": "عائلي",
      "home.allTitles": "كل العناوين",
      "home.mylist": "قائمتي",
      "home.watchNow": "شاهد الآن",
      "home.moreInfo": "تفاصيل أكثر",
      "home.liveHint": "اضغط OK على قناة لمعرفة ما يُعرض",
      "home.rowHint": "استخدم الأسهم للتنقل",

      "live.sub": "قنواتك، مع ما يُعرض الآن.",
      "live.openGuide": "افتح الدليل",
      "live.channel": "قناة",
      "live.watching": "أنت تشاهد",

      "guide.sub": "ساعتان سابقتان وعشر ساعات قادمة. الأسهم تنقلك في الوقت.",
      "guide.channel": "القناة",
      "guide.programme": "البرنامج",
      "guide.watchChannel": "شاهد القناة",
      "guide.timeNow": "الآن",
      "guide.past": "انتهى",
      "guide.onNow": "يُعرض الآن",

      "library.sub": "كل أفلام المكتبة، حسب الطلب.",
      "library.count": "عملاً",

      "detail.meta": "التفاصيل",
      "detail.year": "السنة",
      "detail.duration": "المدة",
      "detail.rating": "التصنيف",
      "detail.category": "التصنيف",
      "detail.addFav": "أضف إلى قائمتي",
      "detail.inFav": "في قائمتي",
      "detail.more": "أعمال مشابهة",
      "detail.resumeAt": "توقفت عند",

      "search.sub": "ابحث عن فيلم أو قناة.",
      "search.placeholder": "ابحث في العناوين والقنوات",
      "search.heading": "النتائج",
      "search.results": "نتيجة",
      "search.result": "نتيجة",
      "search.noResults": "لا يوجد تطابق",
      "search.noResultsHint": "جرّب حروفاً أقل أو كلمة أخرى.",
      "search.hint": "اكتب بالأسهم و OK، أو استخدم لوحة المفاتيح.",
      "search.space": "مسافة",
      "search.delete": "حذف",
      "search.clear": "مسح",
      "search.done": "تم",
      "search.popular": "الأكثر مشاهدة",
      "search.startWith": "ابدأ بهذه",

      "fav.sub": "القنوات والأعمال التي حفظتها.",
      "fav.channels": "قنوات",
      "fav.titles": "أعمال",
      "fav.empty": "قائمتك فارغة",
      "fav.emptyHint": "اضغط OK على فيلم أو قناة واختر «أضف إلى قائمتي».",
      "fav.suggest": "ابدأ بهذه",
      "fav.added": "أُضيف إلى قائمتي",
      "fav.removed": "أُزيل من قائمتي",

      "settings.sub": "اللغة والتشغيل ومصدر المحتوى.",
      "settings.language": "اللغة",
      "settings.languageHint": "تتحول الواجهة إلى اليمين إلى اليسار عند اختيار العربية.",
      "settings.quality": "الجودة الافتراضية",
      "settings.qualityHint": "تُستخدم عند بدء التشغيل، ويمكنك تغييرها أثناء المشاهدة.",
      "settings.subtitles": "الترجمة",
      "settings.subtitlesHint": "تشغيل أول مسار ترجمة يوفره البث.",
      "settings.server": "سيرفر المحتوى",
      "settings.serverHint": "كل القنوات والأفلام والبرامج تُقرأ من هذا العنوان.",
      "settings.mode": "مصدر البيانات",
      "settings.modeDemo": "بيانات تجريبية مرفقة",
      "settings.modeLive": "سيرفر مباشر",
      "settings.storage": "سجل المشاهدة",
      "settings.storageHint": "يمسح مواضع التوقف والتقدم على هذا التلفاز.",
      "settings.clear": "مسح",
      "settings.cleared": "تم مسح سجل المشاهدة",
      "settings.about": "حول",
      "settings.version": "الإصدار",
      "settings.admin": "لوحة التحكم",
      "settings.adminHint": "إدارة القنوات والأفلام والدليل والمستخدمين.",
      "settings.openAdmin": "افتح",

      "player.quality": "الجودة",
      "player.subtitles": "الترجمة",
      "player.auto": "تلقائي",
      "player.playing": "تشغيل",
      "player.paused": "إيقاف مؤقت",
      "player.live": "مباشر",
      "player.resumeTitle": "أكمل من حيث توقفت",
      "player.resumeBody": "شاهدت %s من هذا العمل.",
      "player.errorTitle": "تعذر تشغيل هذا البث",
      "player.errorBody": "لم يستطع المشغل فتح البث. تحقق من عنوان السيرفر أو أعد المحاولة.",
      "player.qualityChanged": "الجودة: %s",
      "player.subsOn": "الترجمة: %s",
      "player.subsOff": "الترجمة متوقفة",
      "player.noLevels": "هذا البث بجودة واحدة فقط",
      "player.noSubs": "لا يوجد مسار ترجمة في هذا البث",
      "player.hintOk": "تشغيل / إيقاف",
      "player.hintSeek": "تقديم",
      "player.hintControls": "الأدوات",
      "player.hintBack": "خروج",
      "player.channel": "قناة %s",
      "player.upNext": "التالي: %s",
      "player.nowPlaying": "يُعرض الآن",

      "error.title": "حدث خطأ",
      "error.catalog": "تعذر تحميل قائمة القنوات والأفلام. تحقق من عنوان السيرفر في الإعدادات.",
      "error.retry": "إعادة المحاولة"
    }
  };

  var I18N = {
    lang: "en",
    dir: "ltr",

    setLang: function (lang) {
      this.lang = dict[lang] ? lang : "en";
      this.dir = this.lang === "ar" ? "rtl" : "ltr";
      var html = document.documentElement;
      html.setAttribute("lang", this.lang);
      html.setAttribute("dir", this.dir);
    },

    t: function (key) {
      var pack = dict[this.lang] || dict.en;
      var value = pack[key];
      if (value === undefined) value = dict.en[key];
      if (value === undefined) return key;
      if (arguments.length > 1) {
        for (var i = 1; i < arguments.length; i++) {
          value = value.replace("%s", arguments[i]);
        }
      }
      return value;
    },

    /* Picks the right side of a {en, ar} content object. */
    pick: function (obj) {
      if (!obj) return "";
      if (typeof obj === "string") return obj;
      return obj[this.lang] || obj.en || obj.ar || "";
    }
  };

  global.I18N = I18N;
})(window);
