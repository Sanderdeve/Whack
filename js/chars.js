'use strict';
/* ==========================================================================
   WHACK-A-NICOLAS — character artwork (pure CSS + emoji, no image assets)
   ========================================================================== */
WAN.chars = (function () {
  const AURA_FORMULAS = ['CALCULATE(', 'SUMX(', 'FILTER(ALL(', 'VAR _x =', 'RETURN', 'EARLIER(', 'DIVIDE(', '∑', 'ƒ(x)'];

  function aura(n) {
    let out = '';
    for (let i = 0; i < n; i++) {
      out += `<span class="aura-f a${i % 6}">${AURA_FORMULAS[i % AURA_FORMULAS.length]}</span>`;
    }
    return `<div class="aura">${out}</div>`;
  }

  function nicolas(variant, prop, extra) {
    return `<div class="nic ${variant}">
      <div class="nic-body"><div class="shirt"><div class="tie"></div></div></div>
      <div class="nic-head">
        <div class="hair"></div>
        <div class="ear l"></div><div class="ear r"></div>
        <div class="brow l"></div><div class="brow r"></div>
        <div class="eye l"><i></i></div><div class="eye r"><i></i></div>
        <div class="nose"></div>
        <div class="mouth"></div>
        <div class="sweat"></div>
      </div>
      <div class="hat"></div>
      ${prop ? `<div class="prop">${prop}</div>` : ''}
      ${extra || ''}
    </div>`;
  }

  function tableau(label) {
    return `<div class="tab-logo">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <rect x="45" y="6" width="10" height="88" fill="#e8762d"/>
        <rect x="6" y="45" width="88" height="10" fill="#1f3b7a"/>
        <rect x="45" y="22" width="10" height="10" fill="#fff" opacity=".0"/>
        <rect x="27" y="22" width="6" height="22" fill="#5b8fd9"/><rect x="67" y="22" width="6" height="22" fill="#5b8fd9"/>
        <rect x="27" y="56" width="6" height="22" fill="#c8344c"/><rect x="67" y="56" width="6" height="22" fill="#c8344c"/>
        <rect x="14" y="30" width="14" height="5" fill="#e8762d"/><rect x="72" y="65" width="14" height="5" fill="#e8762d"/>
      </svg>
      <em>${label || 'TABLEAU'}</em>
    </div>`;
  }

  function holiday() {
    return `<div class="holiday-sign"><span>🏝️</span><em>NICOLAS<br>ON HOLIDAY</em></div>`;
  }

  /* html for a live mole object */
  function html(m) {
    switch (m.type) {
      case 'tableau':
        return tableau('TABLEAU');
      case 'blocker':
        return `<div class="blocked">${tableau('UNAUTHORIZED')}<b>🚧</b></div>`;
      case 'holiday':
        return holiday();
      case 'refresh':
        return nicolas('incident warn', '⚠️', `<div class="refresh-bar"><i></i></div>`);
      case 'golden':
        return nicolas('golden', '☕', '<div class="glint"></div>');
      case 'broken':
        return nicolas(m.variant, '📄', '<div class="doc-label">broken.xlsx</div>');
      case 'dax':
        return nicolas(m.variant, '∑', aura(6));
      case 'ceo':
        return nicolas(m.variant, '📋');
      case 'evil':
        return nicolas('evil', '💻');
      case 'daxboss':
        return nicolas('evil dax', '∑', aura(9));
      default:
        return nicolas(m.variant, m.prop);
    }
  }

  return { html, nicolas, tableau, holiday };
})();
