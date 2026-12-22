/* Dasbor GitHub v0.3 — dialog bottom-sheet + toast.
   Menggantikan dropdown native <select> dengan dialog pilihan bertema
   Dark Liquid Glass (bottom-sheet di HP, dialog tengah di desktop) dan
   menyediakan toast konfirmasi untuk aksi pengguna. <select> asli tetap
   jadi sumber state: nilai diubah + event "change" dikirim, jadi logika
   app.js/features.js tidak berubah. */
(function () {
  "use strict";

  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ============================== TOAST ============================== */

  var toastRegion = null;
  var toastSeq = 0;
  var MAX_TOASTS = 3;

  var TOAST_ICONS = {
    success: "fa-solid fa-circle-check",
    error: "fa-solid fa-circle-exclamation",
    info: "fa-solid fa-circle-info",
  };

  function ensureToastRegion() {
    if (toastRegion) return toastRegion;
    toastRegion = document.createElement("div");
    toastRegion.className = "toast-region";
    toastRegion.setAttribute("aria-live", "polite");
    toastRegion.setAttribute("aria-label", "Notifikasi");
    document.body.appendChild(toastRegion);
    return toastRegion;
  }

  function dismissToast(toast) {
    if (!toast || toast.dataset.leaving === "1") return;
    toast.dataset.leaving = "1";
    window.clearTimeout(Number(toast.dataset.timer || 0));
    toast.classList.add("is-leaving");
    var remove = function () {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    };
    if (reducedMotion.matches) remove();
    else window.setTimeout(remove, 220);
  }

  function armToastTimer(toast, duration) {
    window.clearTimeout(Number(toast.dataset.timer || 0));
    var bar = toast.querySelector(".toast-progress > span");
    if (bar) {
      bar.style.transition = "none";
      bar.style.transform = "scaleX(1)";
      // Paksa reflow agar transisi progress mulai dari penuh.
      void bar.offsetWidth;
      bar.style.transition = "transform " + duration + "ms linear";
      bar.style.transform = "scaleX(0)";
    }
    toast.dataset.timer = String(
      window.setTimeout(function () { dismissToast(toast); }, duration)
    );
  }

  /* show({ type, title, message, duration, action: { label, onClick } }) */
  function showToast(options) {
    var opts = options || {};
    var type = TOAST_ICONS[opts.type] ? opts.type : "info";
    var duration = opts.duration || (type === "error" ? 5200 : 3600);
    var region = ensureToastRegion();

    while (region.children.length >= MAX_TOASTS) {
      dismissToast(region.firstElementChild);
      if (region.children.length >= MAX_TOASTS) break;
    }

    var toast = document.createElement("div");
    toast.className = "toast toast-" + type;
    toast.setAttribute("role", type === "error" ? "alert" : "status");
    toast.dataset.toastId = String(++toastSeq);

    var icon = document.createElement("span");
    icon.className = "toast-icon";
    icon.innerHTML = '<i class="' + TOAST_ICONS[type] + '" aria-hidden="true"></i>';
    toast.appendChild(icon);

    var body = document.createElement("div");
    body.className = "toast-body";
    if (opts.title) {
      var title = document.createElement("strong");
      title.className = "toast-title";
      title.textContent = opts.title;
      body.appendChild(title);
    }
    var message = document.createElement("span");
    message.className = "toast-message";
    message.textContent = opts.message || "";
    body.appendChild(message);
    toast.appendChild(body);

    if (opts.action && opts.action.label) {
      var actionBtn = document.createElement("button");
      actionBtn.type = "button";
      actionBtn.className = "toast-action";
      actionBtn.textContent = opts.action.label;
      actionBtn.addEventListener("click", function () {
        dismissToast(toast);
        if (typeof opts.action.onClick === "function") opts.action.onClick();
      });
      toast.appendChild(actionBtn);
    }

    var closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "toast-close";
    closeBtn.setAttribute("aria-label", "Tutup notifikasi");
    closeBtn.innerHTML = '<i class="fa-solid fa-xmark" aria-hidden="true"></i>';
    closeBtn.addEventListener("click", function () { dismissToast(toast); });
    toast.appendChild(closeBtn);

    var progress = document.createElement("span");
    progress.className = "toast-progress";
    progress.innerHTML = "<span></span>";
    toast.appendChild(progress);

    /* Jeda saat disentuh/di-hover, lanjut saat dilepas. */
    var remaining = duration;
    var startedAt = 0;
    function pause() {
      if (toast.dataset.leaving === "1") return;
      window.clearTimeout(Number(toast.dataset.timer || 0));
      remaining = Math.max(600, remaining - (Date.now() - startedAt));
      var bar = toast.querySelector(".toast-progress > span");
      if (bar) {
        var computed = window.getComputedStyle(bar).transform;
        bar.style.transition = "none";
        bar.style.transform = computed;
      }
    }
    function resume() {
      if (toast.dataset.leaving === "1") return;
      startedAt = Date.now();
      armToastTimer(toast, remaining);
    }
    toast.addEventListener("pointerenter", pause);
    toast.addEventListener("pointerleave", resume);
    toast.addEventListener("focusin", pause);
    toast.addEventListener("focusout", resume);

    /* Geser horizontal untuk membuang. */
    var startX = null;
    var startY = null;
    toast.addEventListener("pointerdown", function (event) {
      if (event.target.closest("button")) return;
      startX = event.clientX;
      startY = event.clientY;
    });
    toast.addEventListener("pointermove", function (event) {
      if (startX === null) return;
      var dx = event.clientX - startX;
      var dy = Math.abs(event.clientY - startY);
      if (Math.abs(dx) > 8 && dy < 40) {
        toast.style.transform = "translateX(" + dx + "px)";
        toast.style.opacity = String(Math.max(0.25, 1 - Math.abs(dx) / 220));
      }
    });
    function endSwipe(event) {
      if (startX === null) return;
      var dx = event.clientX - startX;
      startX = null;
      if (Math.abs(dx) > 72) {
        dismissToast(toast);
      } else {
        toast.style.transform = "";
        toast.style.opacity = "";
      }
    }
    toast.addEventListener("pointerup", endSwipe);
    toast.addEventListener("pointercancel", endSwipe);

    region.appendChild(toast);
    startedAt = Date.now();
    armToastTimer(toast, duration);
    return toast;
  }

  window.GHToast = {
    show: showToast,
    success: function (message, opts) {
      return showToast(Object.assign({}, opts, { type: "success", message: message }));
    },
    error: function (message, opts) {
      return showToast(Object.assign({}, opts, { type: "error", message: message }));
    },
    info: function (message, opts) {
      return showToast(Object.assign({}, opts, { type: "info", message: message }));
    },
  };

  /* ========================= DIALOG PILIHAN ========================= */

  var dialog = null;
  var dialogSheet = null;
  var dialogTitle = null;
  var dialogList = null;
  var activePicker = null; // { select, button, title, toastLabel, dots }
  var lastFocused = null;

  var ACCENT_DOTS = {
    mint: "#6ee7b7",
    blue: "#60a5fa",
    violet: "#a78bfa",
    pink: "#f472b6",
  };

  function ensureDialog() {
    if (dialog) return dialog;
    dialog = document.createElement("div");
    dialog.className = "picker-dialog";
    dialog.hidden = true;
    dialog.innerHTML =
      '<div class="picker-backdrop" data-picker-close></div>' +
      '<div class="picker-sheet" role="dialog" aria-modal="true" aria-labelledby="picker-title">' +
      '  <span class="sheet-handle" aria-hidden="true"></span>' +
      '  <div class="picker-head">' +
      '    <h2 id="picker-title" class="picker-title"></h2>' +
      '    <button type="button" class="picker-close" data-picker-close aria-label="Tutup pilihan">' +
      '      <i class="fa-solid fa-xmark" aria-hidden="true"></i>' +
      "    </button>" +
      "  </div>" +
      '  <div class="picker-list" role="listbox"></div>' +
      "</div>";
    document.body.appendChild(dialog);
    dialogSheet = dialog.querySelector(".picker-sheet");
    dialogTitle = dialog.querySelector(".picker-title");
    dialogList = dialog.querySelector(".picker-list");

    dialog.addEventListener("click", function (event) {
      if (event.target.closest("[data-picker-close]")) closeDialog();
    });
    dialog.addEventListener("keydown", onDialogKeydown);
    attachSheetSwipe(dialogSheet, closeDialog);
    return dialog;
  }

  function pickerOptions() {
    return Array.prototype.slice.call(
      dialogList.querySelectorAll(".picker-option")
    );
  }

  function openDialog(picker) {
    ensureDialog();
    activePicker = picker;
    lastFocused = document.activeElement;
    dialogTitle.textContent = picker.title;
    dialogList.setAttribute("aria-label", picker.title);
    dialogList.innerHTML = "";

    Array.prototype.forEach.call(picker.select.options, function (option) {
      var item = document.createElement("button");
      item.type = "button";
      item.className = "picker-option";
      item.setAttribute("role", "option");
      item.dataset.value = option.value;
      var isActive = option.value === picker.select.value;
      item.setAttribute("aria-selected", String(isActive));
      if (isActive) item.classList.add("is-active");

      if (picker.dots && ACCENT_DOTS[option.value]) {
        var dot = document.createElement("span");
        dot.className = "picker-dot";
        dot.style.background = ACCENT_DOTS[option.value];
        item.appendChild(dot);
      }
      var label = document.createElement("span");
      label.className = "picker-option-label";
      label.textContent = option.textContent;
      item.appendChild(label);
      var check = document.createElement("span");
      check.className = "picker-check";
      check.innerHTML = '<i class="fa-solid fa-check" aria-hidden="true"></i>';
      item.appendChild(check);

      item.addEventListener("click", function () { chooseOption(option.value); });
      dialogList.appendChild(item);
    });

    dialog.hidden = false;
    document.body.style.overflow = "hidden";
    // Frame berikutnya: animasi masuk dari bawah.
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        dialog.classList.add("is-open");
        var active = dialogList.querySelector(".picker-option.is-active");
        (active || pickerOptions()[0] || dialogSheet).focus();
      });
    });
  }

  function closeDialog() {
    if (!dialog || dialog.hidden) return;
    dialog.classList.remove("is-open");
    dialog.classList.add("is-closing");
    var finish = function () {
      dialog.hidden = true;
      dialog.classList.remove("is-closing");
      document.body.style.overflow = "";
      if (lastFocused && typeof lastFocused.focus === "function") lastFocused.focus();
      activePicker = null;
    };
    if (reducedMotion.matches) finish();
    else window.setTimeout(finish, 200);
  }

  function chooseOption(value) {
    if (!activePicker) return;
    var picker = activePicker;
    var changed = picker.select.value !== value;
    var label = "";
    Array.prototype.forEach.call(picker.select.options, function (option) {
      if (option.value === value) label = option.textContent;
    });
    picker.select.value = value;
    syncPickerButton(picker);
    closeDialog();
    if (changed) {
      picker.select.dispatchEvent(new Event("change", { bubbles: true }));
      if (picker.toastLabel) {
        showToast({
          type: "success",
          message: picker.toastLabel + ": " + label,
          duration: 2600,
        });
      }
    }
  }

  function onDialogKeydown(event) {
    if (!dialog || dialog.hidden) return;
    var options = pickerOptions();
    var index = options.indexOf(document.activeElement);
    if (event.key === "Escape") {
      event.preventDefault();
      closeDialog();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      var next = event.key === "ArrowDown" ? index + 1 : index - 1;
      if (next < 0) next = options.length - 1;
      if (next >= options.length) next = 0;
      if (options[next]) options[next].focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      if (options[0]) options[0].focus();
    } else if (event.key === "End") {
      event.preventDefault();
      if (options.length) options[options.length - 1].focus();
    } else if (event.key === "Tab") {
      // Jebakan fokus sederhana di dalam dialog.
      var focusables = [dialog.querySelector(".picker-close")].concat(options);
      var current = focusables.indexOf(document.activeElement);
      event.preventDefault();
      var target = event.shiftKey ? current - 1 : current + 1;
      if (target < 0) target = focusables.length - 1;
      if (target >= focusables.length) target = 0;
      focusables[target].focus();
    }
  }

  /* Geser sheet ke bawah untuk menutup (area handle/kepala). */
  function attachSheetSwipe(sheet, onClose) {
    var startY = null;
    var dragging = false;
    sheet.addEventListener("pointerdown", function (event) {
      var head = event.target.closest(".sheet-handle, .picker-head, .repo-modal-handle");
      if (!head || event.target.closest("button")) return;
      startY = event.clientY;
      dragging = true;
      sheet.style.transition = "none";
    });
    sheet.addEventListener("pointermove", function (event) {
      if (!dragging || startY === null) return;
      var dy = Math.max(0, event.clientY - startY);
      sheet.style.transform = "translateY(" + dy + "px)";
    });
    function end(event) {
      if (!dragging) return;
      dragging = false;
      var dy = startY === null ? 0 : event.clientY - startY;
      startY = null;
      sheet.style.transition = "";
      sheet.style.transform = "";
      if (dy > 90) onClose();
    }
    sheet.addEventListener("pointerup", end);
    sheet.addEventListener("pointercancel", end);
  }
  window.GHSheetSwipe = attachSheetSwipe;

  function syncPickerButton(picker) {
    var selected = picker.select.options[picker.select.selectedIndex];
    var labelEl = picker.button.querySelector(".picker-btn-label");
    if (labelEl && selected) labelEl.textContent = selected.textContent;
    picker.button.setAttribute(
      "aria-label",
      picker.title + ": " + (selected ? selected.textContent : "")
    );
  }

  function enhanceSelect(selectId, config) {
    var select = document.getElementById(selectId);
    if (!select || select.dataset.pickerEnhanced) return;
    select.dataset.pickerEnhanced = "1";

    var button = document.createElement("button");
    button.type = "button";
    button.className = "picker-btn";
    button.setAttribute("aria-haspopup", "dialog");
    button.innerHTML =
      '<span class="picker-btn-label"></span>' +
      '<i class="fa-solid fa-chevron-down picker-btn-chevron" aria-hidden="true"></i>';

    var picker = {
      select: select,
      button: button,
      title: config.title,
      toastLabel: config.toastLabel || null,
      dots: !!config.dots,
    };
    button.addEventListener("click", function () { openDialog(picker); });
    select.addEventListener("change", function () { syncPickerButton(picker); });

    select.classList.add("picker-native-hidden");
    select.style.display = "none";
    select.setAttribute("aria-hidden", "true");
    select.tabIndex = -1;
    select.parentNode.insertBefore(button, select.nextSibling);
    syncPickerButton(picker);
    // Nilai bisa berubah sesudah init (mis. aksen dari localStorage).
    window.setTimeout(function () { syncPickerButton(picker); }, 0);
    window.setTimeout(function () { syncPickerButton(picker); }, 600);
  }

  /* Menu hamburger mobile: Muat Ulang + aksen + bahasa dalam sheet. */
  function initMenu() {
    var menuBtn = document.getElementById("menu-btn");
    if (!menuBtn) return;
    var sheet = null;

    function currentLabel(selectId) {
      var select = document.getElementById(selectId);
      if (!select) return "";
      var option = select.options[select.selectedIndex];
      return option ? option.textContent : "";
    }

    function closeMenu() {
      if (!sheet || sheet.hidden) return;
      sheet.classList.remove("is-open");
      sheet.classList.add("is-closing");
      var finish = function () {
        sheet.hidden = true;
        sheet.classList.remove("is-closing");
        document.body.style.overflow = "";
        menuBtn.focus();
      };
      if (reducedMotion.matches) finish();
      else window.setTimeout(finish, 200);
    }

    function openMenu() {
      if (!sheet) {
        sheet = document.createElement("div");
        sheet.className = "picker-dialog menu-dialog";
        sheet.hidden = true;
        sheet.innerHTML =
          '<div class="picker-backdrop" data-menu-close></div>' +
          '<div class="picker-sheet" role="dialog" aria-modal="true" aria-labelledby="menu-title">' +
          '  <span class="sheet-handle" aria-hidden="true"></span>' +
          '  <div class="picker-head">' +
          '    <h2 id="menu-title" class="picker-title">Menu</h2>' +
          '    <button type="button" class="picker-close" data-menu-close aria-label="Tutup menu">' +
          '      <i class="fa-solid fa-xmark" aria-hidden="true"></i>' +
          "    </button>" +
          "  </div>" +
          '  <div class="picker-list menu-list"></div>' +
          "</div>";
        document.body.appendChild(sheet);
        sheet.addEventListener("click", function (event) {
          if (event.target.closest("[data-menu-close]")) closeMenu();
        });
        sheet.addEventListener("keydown", function (event) {
          if (event.key === "Escape") closeMenu();
        });
        attachSheetSwipe(sheet.querySelector(".picker-sheet"), closeMenu);
      }
      var list = sheet.querySelector(".menu-list");
      list.innerHTML = "";
      var rows = [
        { icon: "fa-rotate-right", label: "Muat Ulang", value: "",
          action: function () {
            closeMenu();
            var refresh = document.getElementById("refresh-btn");
            if (refresh) refresh.click();
          } },
        { icon: "fa-palette", label: "Warna aksen", value: currentLabel("accent-select"),
          action: function () { openPickerFromMenu("accent-select"); } },
        { icon: "fa-globe", label: "Bahasa", value: currentLabel("lang-select"),
          action: function () { openPickerFromMenu("lang-select"); } },
      ];
      rows.forEach(function (row) {
        var item = document.createElement("button");
        item.type = "button";
        item.className = "picker-option menu-option";
        item.innerHTML =
          '<i class="fa-solid ' + row.icon + ' menu-option-icon" aria-hidden="true"></i>' +
          '<span class="picker-option-label"></span>' +
          '<span class="menu-option-value"></span>' +
          '<i class="fa-solid fa-chevron-right menu-option-chevron" aria-hidden="true"></i>';
        item.querySelector(".picker-option-label").textContent = row.label;
        item.querySelector(".menu-option-value").textContent = row.value;
        item.addEventListener("click", row.action);
        list.appendChild(item);
      });
      sheet.hidden = false;
      document.body.style.overflow = "hidden";
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          sheet.classList.add("is-open");
          var first = list.querySelector(".menu-option");
          if (first) first.focus();
        });
      });
    }

    function openPickerFromMenu(selectId) {
      closeMenu();
      window.setTimeout(function () {
        var select = document.getElementById(selectId);
        var pickerBtn = select && select.parentNode.querySelector(".picker-btn");
        if (pickerBtn) pickerBtn.click();
      }, reducedMotion.matches ? 0 : 220);
    }

    menuBtn.addEventListener("click", openMenu);
  }

  function init() {
    enhanceSelect("accent-select", {
      title: "Warna aksen",
      toastLabel: "Warna aksen",
      dots: true,
    });
    enhanceSelect("sort-select", {
      title: "Urutkan repositori",
      toastLabel: "Urutan repo",
    });
    enhanceSelect("lang-select", {
      title: "Bahasa",
    });
    enhanceSelect("activity-filter", {
      title: "Saring aktivitas",
      toastLabel: "Filter aktivitas",
    });

    initMenu();

    window.addEventListener("offline", function () {
      showToast({
        type: "error",
        title: "Koneksi terputus",
        message: "Kamu sedang offline. Data terakhir tetap ditampilkan.",
      });
    });
    window.addEventListener("online", function () {
      showToast({ type: "success", message: "Koneksi kembali online." });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
