const brandMotion = matchMedia("(prefers-reduced-motion: reduce)");
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const tracks = [
  { src: "assets/flow.mp3", title: "Поток" },
  { src: "assets/yoga.mp3", title: "День йоги" },
];
const audio = new Audio();
audio.preload = "metadata";
let activeTrack = -1,
  toastTimer,
  previousFocus;

const toast = (message) => {
  const el = $("#toast");
  el.textContent = message;
  el.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("visible"), 4000);
};
const formatTime = (n) =>
  Number.isFinite(n)
    ? `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, "0")}`
    : "—:—";
const backdrop = $(".cinema video");
function updateSound() {
  const playing = !audio.paused;
  const audible =
    playing || Boolean(backdrop && !backdrop.muted && !backdrop.paused);
  const sound = $(".sound-toggle");
  sound.setAttribute("aria-pressed", String(audible));
  sound.setAttribute(
    "aria-label",
    audible ? "Выключить звук" : "Включить звук",
  );
  $(".sound-label", sound).textContent = audible ? "Звук вкл." : "Звук выкл.";
  $$(".track").forEach((row) => {
    const selected = +row.dataset.track === activeTrack;
    row.classList.toggle("playing", selected && playing);
    $(".track-play", row).setAttribute(
      "aria-label",
      `${selected && playing ? "Пауза" : "Слушать"}: ${tracks[+row.dataset.track].title}`,
    );
  });
}
async function playTrack(index) {
  if (backdrop) backdrop.muted = true;
  if (activeTrack === index && !audio.paused) {
    audio.pause();
    return;
  }
  if (activeTrack !== index) {
    audio.src = tracks[index].src;
    activeTrack = index;
  }
  audio.volume = 0.65;
  try {
    await audio.play();
  } catch {
    toast("Не удалось запустить запись. Попробуйте ещё раз.");
  }
}
$(".sound-toggle").addEventListener("click", () => {
  if (!audio.paused) {
    audio.pause();
  } else if (backdrop && !backdrop.paused) {
    backdrop.muted = !backdrop.muted;
  } else {
    playTrack(activeTrack < 0 ? 0 : activeTrack);
  }
});
$$(".track-play").forEach((b) =>
  b.addEventListener("click", () =>
    playTrack(+b.closest(".track").dataset.track),
  ),
);

$$(".track-seek").forEach((input) =>
  input.addEventListener("input", () => {
    if (
      Number.isFinite(audio.duration) &&
      +input.closest(".track").dataset.track === activeTrack
    )
      audio.currentTime = (audio.duration * input.value) / 100;
  }),
);
audio.addEventListener("play", updateSound);
audio.addEventListener("pause", updateSound);
audio.addEventListener("ended", () => {
  audio.currentTime = 0;
  updateSound();
});
audio.addEventListener("timeupdate", () => {
  const row = $(`.track[data-track="${activeTrack}"]`);
  if (!row) return;
  $(".track-duration", row).textContent = formatTime(audio.currentTime);
  $(".track-seek", row).value = audio.duration
    ? (audio.currentTime / audio.duration) * 100
    : 0;
});
tracks.forEach((track, index) => {
  const probe = new Audio();
  probe.preload = "metadata";
  probe.src = track.src;
  probe.addEventListener(
    "loadedmetadata",
    () => {
      const el = $(`.track[data-track="${index}"] .track-duration`);
      if (el) el.textContent = formatTime(probe.duration);
    },
    { once: true },
  );
});
const menuButton = $(".menu-toggle"),
  menu = $("#mobile-menu");
const serviceNav = $(".service-nav");
const serviceToggle = $("summary", serviceNav);

function setMobileMenu(open) {
  menuButton.setAttribute("aria-expanded", String(open));
  menuButton.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
  menu.hidden = !open;
}

menuButton.addEventListener("click", () => {
  serviceNav.open = false;
  setMobileMenu(menu.hidden);
});
serviceToggle.addEventListener("click", () => setMobileMenu(false));
$$("a", menu).forEach((link) =>
  link.addEventListener("click", () => setMobileMenu(false)),
);
$$("a", serviceNav).forEach((link) =>
  link.addEventListener("click", () => {
    serviceNav.open = false;
  }),
);

document.addEventListener("click", (event) => {
  if (!serviceNav.contains(event.target)) serviceNav.open = false;
  if (!menu.contains(event.target) && !menuButton.contains(event.target))
    setMobileMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (serviceNav.open) {
    serviceNav.open = false;
    serviceToggle.focus();
  } else if (!menu.hidden) {
    setMobileMenu(false);
    menuButton.focus();
  }
});

function showDialog(dialog) {
  stopTake();
  previousFocus = document.activeElement;
  dialog.showModal();
  document.body.style.overflow = "hidden";
}
$$("dialog").forEach((dialog) => {
  $(".dialog-close", dialog).addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      )
        dialog.close();
    }
  });
  dialog.addEventListener("close", () => {
    document.body.style.overflow = "";
    if (dialog.id === "video-dialog") $("video", dialog).pause();
    previousFocus?.focus();
  });
});
$$("[data-video]").forEach((button) =>
  button.addEventListener("click", () => {
    audio.pause();
    const d = $("#video-dialog"),
      v = $("video", d);
    $("#video-title").textContent = button.dataset.videoTitle;
    $("#video-title").hidden = button.dataset.video.endsWith("/florion-live.mp4");
    v.setAttribute("aria-label", button.dataset.videoTitle);
    v.src = button.dataset.video;
    showDialog(d);
    v.play().catch(() => {});
  }),
);
const gallery = $("#gallery");
if (gallery) {
  const slides = $$(".gallery-item", gallery);
  const viewer = $("#image-dialog");
  const frame = $(".lightbox-frame", viewer);
  let current = 0;
  let request = 0;

  async function displayPhoto(index, step = 0) {
    const id = ++request;
    current = (index + slides.length) % slides.length;
    const slide = slides[current];
    const image = new Image();
    image.alt = $("img", slide).alt;
    image.src = slide.dataset.image;
    if (step) await image.decode().catch(() => {});
    if (request !== id || !viewer.open) return;
    frame.replaceChildren(image);
    $("output", viewer).textContent = (current + 1) + " / " + slides.length;
    if (!brandMotion.matches) {
      image.animate([
        { opacity: 0.3, transform: "translateX(" + step * 22 + "px) scale(.985)" },
        { opacity: 1, transform: "none" },
      ], {duration: 400, easing: "cubic-bezier(.22,.75,.22,1)"});
    }
  }

  slides.forEach((slide, i) => slide.addEventListener("click", () => {
    showDialog(viewer);
    displayPhoto(i);
  }));
  function stepPhoto(step) {
    displayPhoto(current + step, step);
  }
  $$("[data-step]", viewer).forEach(button =>
    button.addEventListener("click", () => stepPhoto(Number(button.dataset.step)))
  );
  viewer.addEventListener("keydown", event => {
    if (event.key === "ArrowRight") stepPhoto(1);
    if (event.key === "ArrowLeft") stepPhoto(-1);
  });
  let origin;
  frame.addEventListener("touchstart", e => {
    origin = e.touches.length === 1 ? e.touches[0] : null;
  }, {passive: true});
  frame.addEventListener("touchend", e => {
    if (!origin || e.touches.length) return;
    const dx = e.changedTouches[0].clientX - origin.clientX;
    const dy = e.changedTouches[0].clientY - origin.clientY;
    if (Math.abs(dx) > Math.max(50, Math.abs(dy) * 1.5)) stepPhoto(dx < 0 ? 1 : -1);
    origin = null;
  }, {passive: true});

  function scrollPhotos(step) {
    const left = gallery.scrollLeft;
    const end = gallery.scrollWidth - gallery.clientWidth;
    const positions = slides.map(slide => slide.offsetLeft);
    const target = step > 0
      ? (left >= end - 2 ? 0 : positions.find(x => x > left + 2) ?? end)
      : (left <= 2 ? end : positions.reverse().find(x => x < left - 2) ?? 0);
    gallery.scrollTo({left: target, behavior: brandMotion.matches ? "instant" : "smooth"});
  }
  $("#gallery-prev").addEventListener("click", () => scrollPhotos(-1));
  $("#gallery-next").addEventListener("click", () => scrollPhotos(1));
}

const people = [
  {
    name: "Валентин Тащенков",
    bio: "Музыкант Florion, композитор и преподаватель по хангу, джембе, кахону, язычковому барабану и бубну. Проводит концерты-медитации, саундхиллинги, мастер-классы и музыкальные тимбилдинги. Работал с командами Яндекса и Норникеля. Выпускает музыку в составе Florion и в сольном проекте SoulFireMachine.",
  },
  {
    name: "Екатерина Порубова",
    bio: "Музыкант Florion и преподаватель по хангу. Ведёт практики по йога-вокалу и потоковому пению. Автор курса «Пой и играй на ханге», который прошли 12 потоков учеников. Член Ассоциации музыкальных психологов и психотерапевтов с 2024 года. Изучает санскрит для чтения и пения мантр у мастера Арун Дубей.",
  },
  {
    name: "Денис Черный",
    bio: "Музыкант Florion и преподаватель по хангу, язычковому барабану, джембе, диджериду, бубну и кахону. Ведёт саундхиллинги с гонгами, тибетскими и кварцевыми чашами. Обучался в Soundyoga, Vibrosoundlab и у В. Яровой. Проводит звуковые практики совместно с певицей Линдой и командой Vibrosoundlab.",
  },
];
$$("[data-person]").forEach((b) =>
  b.addEventListener("click", () => {
    const p = people[+b.dataset.person];
    $("#info-title").textContent = p.name;
    $("#info-body").replaceChildren();
    const paragraph = document.createElement("p");
    paragraph.textContent = p.bio;
    $("#info-body").append(paragraph);
    showDialog($("#info-dialog"));
  }),
);
const instruments = {
  handpan: {
    title: "Ханг / хэндпан",
    category: "МЕЛОДИЯ И ПРИКОСНОВЕНИЕ",
    text: "Металлический мелодический инструмент. Играют лёгкими касаниями пальцев. Подходит для импровизации и медитативной музыки.",
    image: "assets/handpan.jpg",
    alt: "Ханг в руках музыканта Florion",
  },
  tongue: {
    title: "Язычковый барабан",
    category: "ИНТУИЦИЯ И МЕЛОДИЯ",
    text: "Металлический барабан с язычками, каждый из которых даёт свою ноту. Играют руками или палочками. Подходит для начинающих.",
    image: "assets/tongue.jpg",
    alt: "Язычковый барабан в руках музыканта Florion",
  },
  djembe: {
    title: "Джембе",
    category: "ПУЛЬС И ОБЩИЙ РИТМ",
    text: "Африканский барабан с глубоким басом и яркими высокими тонами. Играют ладонями соло или в ансамбле.",
    image: "assets/djembe.jpg",
    alt: "Джембе в руках музыканта Florion",
  },
};
function selectInstrument(button) {
  const key = button.dataset.instrument,
    item = instruments[key];
  $$("[data-instrument]").forEach((b) => {
    b.setAttribute("aria-selected", String(b === button));
    b.tabIndex = b === button ? 0 : -1;
  });
  $("#instrument-title").textContent = item.title;
  $("#instrument-category").textContent = item.category;
  $("#instrument-text").textContent = item.text;
  const photo = $("#instrument-img");
  if (photo.getAttribute("src") !== item.image && !brandMotion.matches) {
    photo.onload = () => photo.animate([{opacity: .45, transform: "scale(1.05)"}, {opacity: 1, transform: "none"}], {duration: 580, easing: "ease-out"});
  }
  photo.src = item.image;
  $("#instrument-img").alt = item.alt;
  $("#instrument-panel").setAttribute("aria-labelledby", button.id);
}
$$("[data-instrument]").forEach((button, index, list) => {
  button.addEventListener("click", () => selectInstrument(button));
  button.addEventListener("keydown", (e) => {
    let next;
    if (e.key === "ArrowRight") next = (index + 1) % list.length;
    else if (e.key === "ArrowLeft")
      next = (index - 1 + list.length) % list.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = list.length - 1;
    else return;
    e.preventDefault();
    selectInstrument(list[next]);
    list[next].focus();
  });
});
$$("[data-interest]").forEach((a) =>
  a.addEventListener("click", () => {
    try {
      sessionStorage.setItem("florion-interest", a.dataset.interest);
    } catch {}
    if ($("#interest")) $("#interest").value = a.dataset.interest;
  }),
);
try {
  const saved = sessionStorage.getItem("florion-interest");
  if (saved && $("#interest")) {
    $("#interest").value = saved;
    sessionStorage.removeItem("florion-interest");
  }
} catch {}
const courseKey = new URLSearchParams(location.search).get("course");
if (courseKey && $("#interest")) {
  const course = $$("#interest [data-course]").find(option => option.dataset.course === courseKey);
  if (course) course.selected = true;
}
$("#contact-form")?.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = $("#visitor-name").value.trim();
  if (!name) {
    $("#visitor-name").focus();
    return;
  }
  const message = `Привет, Florion! Меня зовут ${name}.\nИнтересует: ${$("#interest").value}.\n${$("#visitor-message").value.trim()}`;
  $("#info-title").textContent = "Ваше сообщение";
  const body = $("#info-body");
  body.replaceChildren();
  const p = document.createElement("p");
  p.textContent =
    "Скопируйте текст и отправьте его через контакт группы в Telegram.";
  const field = document.createElement("textarea");
  field.value = message;
  field.readOnly = true;
  field.setAttribute("aria-label", "Подготовленное сообщение");
  const copy = document.createElement("button");
  copy.className = "button navy";
  copy.textContent = "Скопировать";
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(message);
      copy.textContent = "Скопировано";
      toast("Текст скопирован");
    } catch {
      field.focus();
      field.select();
      toast("Выделенный текст можно скопировать вручную");
    }
  });
  const link = document.createElement("a");
  link.href = "https://t.me/florion_band";
  link.target = "_blank";
  link.rel = "noopener";
  link.className = "button outline";
  link.textContent = "Открыть Telegram";
  body.append(p, field, copy, link);
  showDialog($("#info-dialog"));
});
const reduced = brandMotion.matches;
const agendaCards = $$("[data-event-end]");
if (agendaCards.length) {
  const now = Date.now();
  agendaCards.forEach((card) => {
    card.hidden = Date.parse(card.dataset.eventEnd) <= now;
  });
  $(".agenda-empty").hidden = agendaCards.some((card) => !card.hidden);
}

$("#year").textContent = new Date().getFullYear();
window.addEventListener("pagehide", () => audio.pause());

const hero = $(".hero");
if (hero) {
  const film = backdrop;
  ["volumechange", "play", "pause"].forEach((event) =>
    film.addEventListener(event, updateSound),
  );
  const toggle = $(".motion", hero);
  let enabled = !reduced && !navigator.connection?.saveData;
  let visible = true;

  let playId = 0;

  function updatePlayback() {
    // The film also supplies the site's music. Only pause it on scroll when muted.
    const play =
      enabled && (visible || !film.muted) && !document.hidden && !$("#video-dialog").open;
    toggle.classList.toggle("paused", !enabled);
    toggle.setAttribute(
      "aria-label",
      enabled ? "Приостановить фоновое видео" : "Включить фоновое видео",
    );
    hero.classList.toggle("paused", !play);
    const id = ++playId;
    if (!play) {
      film.pause();
      return;
    }
    if (film.error) film.load();
    film.play().catch((error) => {
      if (id !== playId || error.name === "AbortError") return;
      enabled = false;
      hero.classList.remove("playing");
      updatePlayback();
    });
  }

  // Loop the performance before the fade and animated logo at 02:23.
  const opening = 1.8;
  const loopEnd = 137;
  film.addEventListener("loadedmetadata", () => {
    film.currentTime = opening;
  });
  film.addEventListener("playing", () => hero.classList.add("playing"));
  film.addEventListener("timeupdate", () => {
    if (film.currentTime >= loopEnd) film.currentTime = opening;
  });
  toggle.addEventListener("click", () => {
    enabled = !enabled;
    updatePlayback();
  });
  document.addEventListener("visibilitychange", updatePlayback);
  film.addEventListener("volumechange", () => {
    if (!visible) updatePlayback();
  });
  $("#video-dialog").addEventListener("close", updatePlayback);
  $$("[data-video]").forEach((button) =>
    button.addEventListener("click", () => {
      film.muted = true;
      updatePlayback();
    }),
  );
  brandMotion.addEventListener("change", (event) => {
    if (event.matches) {
      enabled = false;
      updatePlayback();
    }
  });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      updatePlayback();
    }).observe(hero);
  }
  toggle.hidden = false;
  updatePlayback();
}

// Keep stills in place until the first frame is playing. Only one take runs at a time.
let activeTake;
function stopTake() {
  if (!activeTake) return;
  const { card, video } = activeTake;
  activeTake = null;
  card.classList.remove("in-motion");
  video.pause();
  setTimeout(() => {
    if (activeTake?.video !== video) video.remove();
  }, 460);
}
function playTake(card) {
  if (card.dataset.teaser && card.dataset.position !== "current") return;
  if (activeTake?.card === card || brandMotion.matches || navigator.connection?.saveData ||
      document.hidden || $("dialog[open]")) return;
  stopTake();
  const video = document.createElement("video");
  activeTake = {card, video};
  video.muted = true;
  video.playsInline = true;
  video.setAttribute("aria-hidden", "true");
  video.src = card.dataset.teaser || "assets/" + card.dataset.take + "-motion.mp4";
  video.addEventListener("playing", () => {
    if (activeTake?.video === video) card.classList.add("in-motion");
  });
  function finish() {
    if (activeTake?.video === video) stopTake();
  }
  video.addEventListener("ended", finish);
  $("img", card).after(video);
  video.play().catch(finish);
}
const touchMode = matchMedia("(hover: none)");
const takeObserver = "IntersectionObserver" in window ? new IntersectionObserver(entries => {
  for (const {target, intersectionRatio} of entries) {
    if (intersectionRatio < .35 && activeTake?.card === target) stopTake();
    if (intersectionRatio >= .72 && (touchMode.matches || target.matches(".lead-photo"))
        && !target.dataset.seen && !activeTake) {
      target.dataset.seen = "true";
      playTake(target);
    }
  }
}, {threshold: [0, .35, .72]}) : null;
$$("[data-take], [data-teaser]").forEach(card => {
  const trigger = card.closest(".person") || card;
  const leave = () => {
    if (activeTake?.card === card) stopTake();
  };
  trigger.addEventListener("pointerenter", e => {
    if (e.pointerType === "mouse") playTake(card);
  });
  trigger.addEventListener("pointerleave", e => {
    if (e.pointerType === "mouse") leave();
  });
  trigger.addEventListener("focusin", e => {
    if (e.target.matches(":focus-visible")) playTake(card);
  });
  trigger.addEventListener("focusout", leave);
  if (!card.dataset.teaser) takeObserver?.observe(card);
});
brandMotion.addEventListener("change", stopTake);
document.addEventListener("visibilitychange", stopTake);
window.addEventListener("pagehide", stopTake);

const reel = $(".showreel");
if (reel) {
  const stage = $(".reel-stage", reel);
  const slides = $$(".reel-slide", stage);
  const count = slides.length;
  const number = n => String(n).padStart(2, "0");
  let current = 0;
  let start;
  let swiped = false;

  function select(index, focusSlide = false) {
    if (activeTake && stage.contains(activeTake.card)) stopTake();
    current = (index + count) % count;
    slides.forEach((slide, i) => {
      const offset = (i - current + count) % count;
      const place = offset === 0 ? "current" : offset === 1 ? "next" :
        offset === count - 1 ? "prev" : "hidden";
      slide.dataset.position = place;
      slide.tabIndex = offset ? -1 : 0;
      slide.inert = place === "hidden";
      slide.setAttribute("aria-label", (offset ? "Показать видео " : "Смотреть видео ") + slide.dataset.videoTitle);
    });
    const output = $("output", reel);
    output.textContent = number(current + 1) + " / " + number(count);
    output.setAttribute("aria-label", slides[current].dataset.videoTitle + ", " + (current + 1) + " из " + count);
    if (focusSlide) slides[current].focus({preventScroll: true});
  }
  $$("[data-shift]", reel).forEach(button => {
    button.addEventListener("click", () => select(current + Number(button.dataset.shift)));
  });
  reel.addEventListener("keydown", e => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    select(current + (e.key === "ArrowRight" ? 1 : -1), stage.contains(e.target));
  });
  stage.addEventListener("pointerdown", e => {
    swiped = false;
    if (e.isPrimary && e.button === 0) start = {x: e.clientX, y: e.clientY};
  });
  stage.addEventListener("pointercancel", () => { start = null; });
  stage.addEventListener("pointerup", e => {
    if (!start || !e.isPrimary) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    start = null;
    if (Math.abs(dx) > Math.max(35, Math.abs(dy) * 1.5)) {
      swiped = true;
      select(current + (dx < 0 ? 1 : -1));
    }
  });
  // Only a click on the selected cover should reach the shared video player.
  stage.addEventListener("click", e => {
    const slide = e.target.closest(".reel-slide");
    if (swiped && e.detail) {
      swiped = false;
      e.stopPropagation();
    } else if (slide && slide !== slides[current]) {
      e.stopPropagation();
      select(slides.indexOf(slide), true);
    }
  }, true);
  select(0);
}

// The outer photo rings and the orbit follow the pointer. Touch uses scroll instead.
const portrait = $(".aura-portrait");
if (portrait) {
  let frame = 0;
  function steer(x, y) {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      portrait.style.setProperty("--orbit-turn", (x * 10 + y * 4) + "deg");
      portrait.style.setProperty("--lens-x", x * 1.6 + "%");
      portrait.style.setProperty("--lens-y", y * 1.6 + "%");
    });
  }
  portrait.addEventListener("pointermove", e => {
    if (brandMotion.matches || e.pointerType === "touch") return;
    const rect = portrait.getBoundingClientRect();
    steer(2 * (e.clientX - rect.left) / rect.width - 1,
          2 * (e.clientY - rect.top) / rect.height - 1);
  });
  portrait.addEventListener("pointerleave", () => steer(0, 0));
  brandMotion.addEventListener("change", () => steer(0, 0));
  if (touchMode.matches) {
    window.addEventListener("scroll", () => {
      if (brandMotion.matches) return;
      const rect = portrait.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > innerHeight) return;
      const offset = (innerHeight - rect.top * 2 - rect.height) / (innerHeight + rect.height);
      steer(offset, -offset);
    }, {passive: true});
  }
}

if (!reduced && "IntersectionObserver" in window) {
  const reveal = new IntersectionObserver(entries => {
    entries.filter(e => e.isIntersecting).forEach(({target}, index) => {
      target.style.setProperty("--delay", Math.min(index, 3) * 85 + "ms");
      target.classList.add("entered");
      reveal.unobserve(target);
    });
  }, {threshold: .10});
  $$(".tile, .program img, .featured-film, .person-photo, .aura-portrait, .gallery-item, .lead-photo")
    .forEach(element => reveal.observe(element));
}
