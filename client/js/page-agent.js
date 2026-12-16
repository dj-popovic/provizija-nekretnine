// ===========================
// page-agent.js - Agent detail page
// ===========================
window.PV = window.PV || {};

(function () {
  'use strict';

  var esc = PV.render.esc;
  var t = PV.i18n.t;
  var heroWrap = document.getElementById('agentHero');
  var contentWrap = document.getElementById('agentContent');

  function getSlug() {
    var params = new URLSearchParams(window.location.search);
    return params.get('slug') || null;
  }

  // --- Build hero ---

  function buildHero(agent) {
    return (
      '<div class="container">' +
        '<div class="page-hero-tag">' + t('agent.tag') + '</div>' +
        '<h1 class="page-hero-title">' + esc(agent.fullName) + '</h1>' +
        (agent.license
          ? '<p class="page-hero-subtitle">' + esc(t('agent.licensedWithNo', { n: agent.license })) + '</p>'
          : agent.shortBio ? '<p class="page-hero-subtitle">' + esc(agent.shortBio) + '</p>' : '') +
        '<nav class="breadcrumb-nav" aria-label="' + esc(t('common.breadcrumb')) + '">' +
          '<a href="index.html">' + t('common.home') + '</a><span class="separator">/</span>' +
          '<a href="agenti.html">' + t('nav.agents') + '</a><span class="separator">/</span>' +
          '<span class="current">' + esc(agent.fullName) + '</span>' +
        '</nav>' +
      '</div>'
    );
  }

  // --- Build sidebar card ---

  function buildSidebar(agent) {
    var html =
      '<div class="col-lg-4 agent-detail-sidebar-col">' +
        '<div class="agent-detail-card">' +
          PV.render.agentAvatar(agent, 'agent-detail-img') +
          '<div class="agent-detail-info">' +
            '<div class="agent-detail-name">' + esc(agent.fullName) + '</div>' +
            (agent.license
              ? '<div class="agent-detail-role">' + esc(t('agent.licensed')) + '</div>' +
                '<div class="agent-detail-license">' + esc(t('agent.licenseNo', { n: agent.license })) + '</div>'
              : agent.stats && agent.stats.label ? '<div class="agent-detail-role">' + esc(agent.stats.label) + '</div>' : '') +
            '<div class="agent-contact-btns">';

    if (agent.phone) {
      html += '<a href="tel:' + esc(agent.phone) + '" class="btn-agent-phone"><i class="bi bi-telephone" aria-hidden="true"></i> ' + esc(agent.phone) + '</a>';
    }
    var chat = PV.render.agentMessengers(agent);
    if (chat.whatsapp || chat.viber) {
      html += '<div class="agent-chat-btns">';
      if (chat.whatsapp) {
        html += '<a href="' + esc(chat.whatsapp) + '" target="_blank" rel="noopener" class="btn-agent-chat btn-agent-chat--wa" aria-label="' + esc(t('agent.whatsapp', { name: agent.fullName })) + '"><i class="bi bi-whatsapp" aria-hidden="true"></i> WhatsApp</a>';
      }
      if (chat.viber) {
        html += '<a href="' + esc(chat.viber) + '" class="btn-agent-chat btn-agent-chat--viber" aria-label="' + esc(t('agent.viber', { name: agent.fullName })) + '">' + PV.render.viberIcon(18) + ' Viber</a>';
      }
      html += '</div>';
    }
    if (agent.email) {
      // A long address that does not fit breaks right before the @
      // ("ime.prezime" / "@gmail.com"), and if the name is still too long,
      // after one of its dots; never in the middle of a word
      var at = agent.email.lastIndexOf('@');
      var mailText = at > 0
        ? agent.email.slice(0, at).split('.').map(esc).join('.<wbr>') + '<wbr>' + esc(agent.email.slice(at))
        : esc(agent.email);
      // The icon is part of the text, so on two lines it stays next to the address
      // and the whole block is centered (no space after it: it never sits alone on a line)
      html += '<a href="mailto:' + esc(agent.email) + '" class="btn-agent-mail"><span class="btn-agent-mail-text"><i class="bi bi-envelope" aria-hidden="true"></i>' + mailText + '</span></a>';
    }

    html +=
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    return html;
  }

  // --- Build contact form ---

  function buildForm(agent) {
    return (
      '<div class="agent-quick-contact">' +
        '<h4>' + esc(t('agent.inquiryTitle', { name: agent.fullName })) + '</h4>' +
        '<form id="agentInquiryForm" class="needs-validation" novalidate aria-label="' + esc(t('agent.formLabel')) + '">' +
          '<input type="hidden" name="agentId" value="' + esc(agent.agentId) + '">' +
          '<div class="row g-3">' +
            '<div class="col-md-6"><input type="text" class="form-control" name="fullName" placeholder="' + esc(t('form.fullName')) + '" required aria-label="' + esc(t('form.fullName')) + '"></div>' +
            '<div class="col-md-6"><input type="tel" class="form-control" name="phone" placeholder="' + esc(t('form.phone')) + '" required aria-label="' + esc(t('form.phone')) + '"></div>' +
            '<div class="col-12"><input type="email" class="form-control" name="email" placeholder="' + esc(t('form.emailPlaceholder')) + '" required aria-label="' + esc(t('form.email')) + '"></div>' +
            '<div class="col-12"><textarea class="form-control" name="message" placeholder="' + esc(t('form.messageShort')) + '" required aria-label="' + esc(t('form.message')) + '"></textarea></div>' +
            '<div class="col-12"><button type="submit" class="btn-submit-full"><i class="bi bi-send" aria-hidden="true"></i> ' + t('form.send') + '</button></div>' +
          '</div>' +
        '</form>' +
      '</div>'
    );
  }

  // --- Build portfolio ---

  function buildPortfolio(agent, properties) {
    if (!properties || properties.length === 0) return '';

    var cards = properties.map(function (item) {
      return '<div class="col-md-6">' + PV.render.propertyCard(item) + '</div>';
    }).join('');

    return (
      '<div>' +
        '<div class="section-tag">' + t('agent.portfolioTag') + '</div>' +
        '<h2 class="section-title" style="font-size:30px;text-align:left;">' + esc(t('agent.portfolioTitle', { name: agent.fullName })) + '</h2>' +
        '<p style="color:var(--text-light);margin-bottom:28px;">' + t('agent.activeListings') + '</p>' +
        '<div class="row g-4">' + cards + '</div>' +
      '</div>'
    );
  }

  // --- Build full page ---

  function buildPage(agent, properties) {
    // g-5 below lg is wider than the container padding and causes a sideways scroll on phones
    var html = '<div class="row g-4 g-lg-5">';

    // Left column
    html += '<div class="col-lg-8">';
    html += buildForm(agent);

    // Bio: our agents' paragraphs (Serbian in every language), else the API's short bio
    var bio = agent.bio && agent.bio.length ? agent.bio : agent.shortBio ? [agent.shortBio] : [];
    if (bio.length) {
      html += '<div class="mb-5">';
      html += '<div class="section-tag">' + t('agent.aboutTag') + '</div>';
      html += '<h2 class="section-title" style="font-size:30px;text-align:left;">' + t('agent.aboutTitle') + '</h2>';
      html += '<div class="agent-bio"' + (agent.bio ? ' lang="sr"' : '') + '>' + bio.map(function (para) {
        return '<p>' + esc(para) + '</p>';
      }).join('') + '</div>';
      html += '</div>';
    }

    html += buildPortfolio(agent, properties);
    html += '</div>';

    // Right sidebar
    html += buildSidebar(agent);

    html += '</div>';
    return html;
  }

  // --- 404 ---

  function build404() {
    return (
      '<div class="text-center py-5">' +
        '<i class="bi bi-person-slash" style="font-size:4rem;color:#ccc;" aria-hidden="true"></i>' +
        '<h2 class="mt-3" style="color:var(--primary);">' + t('agent.notFound.title') + '</h2>' +
        '<p class="text-muted">' + t('agent.notFound.text') + '</p>' +
        '<a href="agenti.html" class="btn-submit-full" style="display:inline-block;width:auto;padding:12px 32px;margin-top:16px;">' + t('agent.notFound.cta') + '</a>' +
      '</div>'
    );
  }

  // Without the navy hero the header sits on white, so it switches to its solid look
  function hideHero() {
    heroWrap.style.display = 'none';
    var header = document.getElementById('mainNav');
    if (header) {
      header.dataset.header = 'solid';
      header.classList.add('is-solid');
    }
  }

  // --- Load ---

  async function loadAgent() {
    var slug = getSlug();

    if (!slug) {
      hideHero();
      contentWrap.innerHTML = build404();
      return;
    }

    contentWrap.innerHTML = PV.render.spinner();

    try {
      var res = await PV.api.get('/api/agents/' + encodeURIComponent(slug));
      var agent = PV.render.withProfile(res.data.agent);
      var properties = res.data.properties || [];

      // Update page title and search description
      document.title = agent.fullName + ' | ProVizija Nekretnine';
      var role = agent.license ? t('agent.licensedWithNo', { n: agent.license }) : agent.shortBio;
      PV.render.setDescription(agent.fullName + (role ? ', ' + role.charAt(0).toLowerCase() + role.slice(1) : '') + '. ProVizija Nekretnine, Novi Sad.');

      // Render hero
      heroWrap.innerHTML = buildHero(agent);

      // Render content
      contentWrap.innerHTML = buildPage(agent, properties);

    } catch (err) {
      if (err.status === 404) {
        hideHero();
        contentWrap.innerHTML = build404();
      } else {
        contentWrap.innerHTML = PV.render.errorState(err);
      }
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    loadAgent();
  });
})();
