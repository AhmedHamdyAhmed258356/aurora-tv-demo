/* Aurora TV — dialog and toast. Both are remote-friendly: the dialog takes
   focus while it is open and gives it back when it closes. */
(function (global) {
  "use strict";

  var Dialog = {
    layer: null,
    el: null,
    _onCancel: null,

    init: function () {
      this.layer = U.$("#dialogLayer");
    },

    isOpen: function () {
      return !!this.el;
    },

    open: function (opts) {
      var self = this;
      this.close(true);
      var actions = opts.actions || [];
      var facts = opts.facts || [];
      var html =
        '<div class="dialog" role="dialog" aria-modal="true">' +
        '<h2>' + U.esc(opts.title || "") + "</h2>" +
        (opts.body ? "<p>" + U.esc(opts.body) + "</p>" : "") +
        (facts.length
          ? '<div class="dialog-facts">' +
            facts
              .map(function (fact) {
                return "<span>" + U.esc(fact) + "</span>";
              })
              .join("") +
            "</div>"
          : "") +
        '<div class="dialog-actions">' +
        actions
          .map(function (action, index) {
            return (
              '<button type="button" class="btn ' +
              (action.variant === "primary" ? "btn-primary" : action.variant === "danger" ? "btn-danger" : "") +
              '" data-focusable data-focus-id="dialog-' + index + '" data-dialog-action="' + index + '">' +
              (action.icon ? U.icon(action.icon) : "") +
              "<span>" + U.esc(action.label) + "</span></button>"
            );
          })
          .join("") +
        "</div></div>";

      this.layer.innerHTML = html;
      this.layer.className = "dialog-layer" + (opts.place === "corner" ? " is-corner" : "");
      this.layer.hidden = false;
      this.el = U.$(".dialog", this.layer);
      this._onCancel = opts.onCancel || null;

      U.$$("[data-dialog-action]", this.el).forEach(function (button) {
        button.addEventListener("click", function () {
          var action = actions[parseInt(button.getAttribute("data-dialog-action"), 10)];
          if (!action) return;
          self.close();
          if (action.onSelect) action.onSelect();
        });
      });

      Focus.pushScope(this.el);
      var first = U.$(".btn-primary", this.el) || U.$("[data-focusable]", this.el);
      if (first) Focus.set(first, { scroll: false });
    },

    cancel: function () {
      var onCancel = this._onCancel;
      this.close();
      if (typeof onCancel === "function") onCancel();
    },

    close: function (silent) {
      if (!this.el) return;
      this.layer.hidden = true;
      this.layer.className = "dialog-layer";
      this.layer.innerHTML = "";
      this.el = null;
      var onCancel = this._onCancel;
      this._onCancel = null;
      Focus.popScope();
      if (!silent) return onCancel;
    }
  };

  var Toast = {
    show: function (message) {
      var layer = U.$("#toastLayer");
      var node = document.createElement("div");
      node.className = "toast";
      node.textContent = message;
      layer.appendChild(node);
      setTimeout(function () {
        node.style.opacity = "0";
        node.style.transition = "opacity 240ms ease";
        setTimeout(function () {
          if (node.parentNode) node.parentNode.removeChild(node);
        }, 260);
      }, 2400);
    }
  };

  global.Dialog = Dialog;
  global.Toast = Toast;
})(window);
