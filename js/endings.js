// Ending renderers. Each ending in content/tree.json has a "type";
// its text lives in locales/<code>.json under "endings.<id>".
window.Endings = (() => {
  const paras = (el, list) => (Array.isArray(list) ? list : list ? [list] : []).map((p) =>
    typeof p === "object" && p.h ? el("h3", {}, p.h) : el("p", {}, p));

  // Content the site owner still has to supply (real stories, videos).
  const needed = (el, icon, text) =>
    el("div", { class: "needed", role: "note" }, el("span", { class: "needed-icon", "aria-hidden": "true" }, icon), text);

  function header(el, t, meta, d) {
    return [
      el("p", { class: "e-kicker" }, t(`ui.kicker.${meta.type}`) || t("ui.kicker.default")),
      el("h1", { class: "e-title" }, d.title || ""),
      d.intro ? el("p", { class: "e-intro" }, d.intro) : null,
    ];
  }

  // ---------- types ----------
  const types = {
    letter(el, t, d) {
      return el("div", { class: "paper" }, paras(el, d.body), d.signoff ? el("p", { class: "letter-sign" }, d.signoff) : null);
    },

    read(el, t, d) {
      return el("div", { class: "paper" }, paras(el, d.body));
    },

    // Fill "story": { "text": ["..."], "by": "Name, city" } in the language file
    // to replace the placeholder with a real testimony.
    story(el, t, d) {
      const s = d.story;
      return el("div", {},
        s && s.text
          ? el("div", { class: "paper story-card" }, el("span", { class: "story-mark", "aria-hidden": "true" }, "“"), paras(el, s.text),
              s.by ? el("p", { class: "letter-sign" }, "— " + s.by) : null)
          : needed(el, "🗣️", t("ui.storyNeeded", { fact: d.storyNeeded || "" })),
        d.body ? el("div", { class: "paper" }, paras(el, d.body)) : null);
    },

    video(el, t, d, meta) {
      const box = el("div", { class: "video-box" });
      const id = d.youtubeId || meta.youtubeId; // a language can use its own video
      if (id) {
        const safe = encodeURIComponent(id);
        box.append(
          el("img", { src: `https://i.ytimg.com/vi/${safe}/hqdefault.jpg`, alt: "", loading: "lazy" }),
          el("button", {
            class: "video-play", "aria-label": t("ui.playVideo"),
            onclick: () => box.replaceChildren(el("iframe", {
              src: `https://www.youtube-nocookie.com/embed/${safe}?autoplay=1&rel=0&cc_load_policy=1`,
              allow: "autoplay; encrypted-media; picture-in-picture", allowfullscreen: true, title: d.title || "video",
            })),
          }, el("span", { "aria-hidden": "true" }, "▶")));
      } else {
        box.append(needed(el, "🎬", t("ui.videoNeeded", { what: d.videoNeeded || "" })));
      }
      return el("div", {}, box, d.body ? el("div", { class: "paper" }, paras(el, d.body)) : null);
    },

    cards(el, t, d) {
      const items = d.cards || [];
      return swiper(el, t, items.map((c, i) => el("article", { class: "card" },
        el("span", { class: "num" }, c.label || t("ui.cardN", { n: i + 1, total: items.length })),
        c.title ? el("h3", {}, c.title) : null,
        c.quote ? el("p", { class: "quote" }, c.quote) : null,
        paras(el, c.text),
        c.ref ? el("p", { class: "ref" }, c.ref) : null)));
    },

    timeline(el, t, d) {
      const wrap = el("div", { class: "timeline" }, (d.items || []).map((it) =>
        el("div", { class: "tl-item" },
          el("span", { class: "tl-time" }, it.time || ""),
          el("div", { class: "paper" }, el("h3", {}, it.title || ""), paras(el, it.text),
            it.ref ? el("p", { class: "ref", style: "color:#8a6a3a;font-weight:600;font-size:.88rem" }, it.ref) : null))));
      const io = "IntersectionObserver" in window
        ? new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && e.target.classList.add("seen")), { threshold: 0.2 })
        : null;
      requestAnimationFrame(() => wrap.querySelectorAll(".tl-item").forEach((n) => (io ? io.observe(n) : n.classList.add("seen"))));
      return wrap;
    },

    mythfact(el, t, d) {
      const items = d.items || [];
      const score = el("p", { class: "flip-score" }, t("ui.flipScore", { n: 0, total: items.length }));
      let opened = 0;
      const flips = el("div", { class: "flips" }, items.map((it) => {
        const b = el("button", {
          class: "flip", "aria-expanded": "false",
          onclick: () => {
            const open = !b.classList.contains("open");
            b.classList.toggle("open", open);
            b.setAttribute("aria-expanded", String(open));
            if (open && !b.dataset.seen) {
              b.dataset.seen = "1"; opened++;
              score.textContent = opened === items.length ? t("ui.flipDone") : t("ui.flipScore", { n: opened, total: items.length });
              if (navigator.vibrate) navigator.vibrate(8);
            }
          },
        }, el("div", { class: "flip-inner" },
          el("div", { class: "flip-face flip-front" },
            el("span", { class: "tag myth" }, t("ui.myth")), el("span", { class: "claim" }, it.myth), el("span", { class: "tap" }, t("ui.tapToFlip"))),
          el("div", { class: "flip-face flip-back" },
            el("span", { class: "tag fact" }, t("ui.fact")), el("p", {}, it.fact))));
        return b;
      }));
      return el("div", {}, flips, score);
    },

    compare(el, t, d) {
      const col = (side, c) => el("div", { class: "col " + side },
        el("h3", {}, c.title || ""), el("ul", {}, (c.points || []).map((p, k) => el("li", { style: `--k:${k}` }, p))));
      return el("div", {},
        el("div", { class: "compare" }, col("left", d.left || {}), col("right", d.right || {})),
        d.body ? el("div", { class: "paper compare-after" }, paras(el, d.body)) : null);
    },

    reflection(el, t, d) {
      const lines = [...(d.lines || []).map((s) => ({ s })), ...(d.prayer || []).map((s) => ({ s, prayer: true }))];
      const box = el("div", { class: "refl-lines", "aria-live": "polite" });
      let i = 0;
      const btn = el("button", { class: "refl-next" }, t("ui.continue"));
      const step = () => {
        const L = lines[i++];
        if (L) {
          if (L.prayer && !box.querySelector(".prayer")) box.append(el("p", { class: "e-kicker", style: "text-align:center" }, t("ui.prayerLabel")));
          box.append(el("p", { class: "refl-line" + (L.prayer ? " prayer" : "") }, L.s));
        }
        if (i >= lines.length) {
          btn.remove();
          const screen = box.closest(".screen");
          if (screen) screen.classList.add("done");
        }
        else btn.textContent = lines[i].prayer && !lines[i - 1].prayer ? t("ui.prayWithMe") : t("ui.continue");
      };
      btn.addEventListener("click", step);
      requestAnimationFrame(step);
      return el("div", {}, el("div", { class: "breath", "aria-hidden": "true" }), box, btn);
    },
  };

  // ---------- shared swiper ----------
  function swiper(el, t, slides) {
    const track = el("div", { class: "track" }, slides);
    const dots = el("div", { class: "swipe-dots", "aria-hidden": "true" }, slides.map((_, i) => el("span", { class: i ? "" : "on" })));
    const prev = el("button", { "aria-label": t("ui.prev"), disabled: true, onclick: () => to(cur - 1) }, "‹");
    const next = el("button", { "aria-label": t("ui.next"), onclick: () => to(cur + 1) }, "›");
    let cur = 0;
    const to = (i) => {
      i = Math.max(0, Math.min(slides.length - 1, i));
      track.scrollTo({ left: slides[i].offsetLeft - track.offsetLeft - parseFloat(getComputedStyle(track).paddingLeft), behavior: "smooth" });
    };
    track.addEventListener("scroll", () => {
      const w = slides[0].offsetWidth + 14;
      const i = Math.round(track.scrollLeft / w);
      if (i === cur) return;
      cur = i;
      [...dots.children].forEach((d, k) => d.classList.toggle("on", k === i));
      prev.disabled = i === 0;
      next.disabled = i === slides.length - 1;
    }, { passive: true });
    return el("div", { class: "swiper" }, track,
      el("div", { class: "swipe-nav" }, prev, dots, next),
      el("p", { class: "swipe-hint" }, t("ui.swipeHint")));
  }

  // ---------- footer ----------
  function footer(el, t, meta, d, ctx) {
    const cfg = ctx.config || {};
    const tel = String(cfg.phoneNumber || "").replace(/[^\d+]/g, "");
    const talkFirst = meta.cta === "talk-first";

    const verse = d.verse && d.verse.text ? el("div", { class: "verse" },
      el("p", { class: "verse-label" }, t("ui.verseLabel")),
      el("p", { class: "verse-text" }, d.verse.text),
      el("p", { class: "verse-ref" }, d.verse.ref || "")) : null;

    const talk = tel ? el("a", { class: "act primary" + (talkFirst ? " big" : ""), href: "tel:" + tel },
      el("span", { class: "ico", "aria-hidden": "true" }, "📞"),
      el("span", {}, d.talkLabel || t("ui.talk"), el("small", {}, cfg.contactName ? t("ui.talkWith", { name: cfg.contactName }) : t("ui.talkSub")))) : null;

    const another = el("button", { class: "act", onclick: ctx.restart },
      el("span", { class: "ico", "aria-hidden": "true" }, "🔁"), el("span", {}, t("ui.another"), el("small", {}, t("ui.anotherSub"))));

    const share = el("button", {
      class: "act",
      onclick: async () => {
        const url = cfg.shareUrl || location.origin + location.pathname;
        const data = { title: t("ui.appTitle"), text: t("ui.shareText"), url };
        try {
          if (navigator.share) return await navigator.share(data);
          await navigator.clipboard.writeText(url);
          toast(el, t("ui.copied"));
        } catch (_) { /* user cancelled */ }
      },
    }, el("span", { class: "ico", "aria-hidden": "true" }, "📤"), el("span", {}, t("ui.share"), el("small", {}, t("ui.shareSub"))));

    return el("div", { class: "e-footer" }, verse, el("div", { class: "actions" }, talk, another, share),
      verse && t("ui.verseSource") ? el("p", { class: "source-note" }, t("ui.verseSource")) : null);
  }

  function toast(el, msg) {
    const n = el("div", { class: "toast", role: "status" }, msg);
    document.body.append(n);
    setTimeout(() => n.remove(), 2200);
  }

  function render(meta, d, ctx) {
    const { el, t } = ctx;
    const fn = types[meta.type] || types.read;
    return el("div", {}, header(el, t, meta, d), el("div", { class: "e-body" }, fn(el, t, d, meta)), footer(el, t, meta, d, ctx));
  }

  return { render, types };
})();
