// The only page script in the Web Component version: no Vue, no build step.
// Sets the props that need JavaScript values (arrays), wires the copy button, and adds split panes on wide screens.
(function () {
  document.querySelectorAll('pv-distribution-bar[data-values]').forEach(function (b) {
    b.values = b.dataset.values.split(',').map(Number);
  });

  document.querySelectorAll('pv-table-of-contents[data-items]').forEach(function (t) {
    t.items = JSON.parse(t.dataset.items);
    t.addEventListener('handle-select', function (e) {
      var item = e.detail && e.detail[0]; if (!item) return;
      var target = document.getElementById(item.id);
      if (target) { target.scrollIntoView({ behavior: 'smooth' }); history.replaceState(null, '', '#' + item.id); }
    });
  });

  // Copy email: a pv-button. On phones it's icon-only, with the label as its accessible name.
  var phone = window.matchMedia('(max-width: 600px)').matches;
  document.querySelectorAll('pv-button[data-copy]').forEach(function (b) {
    var text = b.dataset.copy;
    function set(label) {
      if (phone) { b.removeAttribute('label'); b.setAttribute('aria-label', label); b.setAttribute('left-icon', label === 'Copied' ? 'check' : 'copy'); }
      else b.setAttribute('label', label);
    }
    set('Copy email');
    b.addEventListener('click', function () {
      navigator.clipboard.writeText(text).then(function () { set('Copied'); setTimeout(function () { set('Copy email'); }, 2000); },
        function () { window.location.href = 'mailto:' + text; });
    });
  });

  // Sections: pv-split-pane on wide screens (heading and quote | content). Narrow screens keep the stacked layout.
  if (window.matchMedia('(min-width: 1025px)').matches) {
    document.querySelectorAll('[data-pv-split]').forEach(function (sec) {
      var side = sec.querySelector('.sec-side'), body = sec.querySelector('.sec-body');
      var pane = document.createElement('pv-split-pane');
      pane.setAttribute('default-size', '320'); pane.setAttribute('min-size', '240'); pane.setAttribute('max-size', '480');
      pane.setAttribute('aria-label', 'Resize section heading');
      var start = document.createElement('div'); start.slot = 'start'; start.appendChild(side);
      var end = document.createElement('div'); end.slot = 'end'; end.appendChild(body);
      pane.appendChild(start); pane.appendChild(end);
      sec.classList.add('pv-split-host'); sec.appendChild(pane);
    });
  }
})();
