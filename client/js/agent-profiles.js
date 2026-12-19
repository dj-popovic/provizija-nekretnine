// ===========================
// agent-profiles.js - photos, licences and bios of our agents
// ===========================
// The feed gives each agent's name, phone and e-mail; the photo, licence number
// and bio come from here (the agency sent them to us). An agent is matched by
// name: case, diacritics and word order don't matter, extra words in the feed's
// name are fine. Bios stay in Serbian in every language, like property descriptions.
window.PV = window.PV || {};

(function () {
  'use strict';

  var PROFILES = [
    {
      name: 'Nada Atanasković',
      // ?v=2: new photo (December 2026), so a browser that kept the old one loads it again
      photo: 'images/agents/nada-atanaskovic.webp?v=2',
      avatar: 'images/agents/nada-atanaskovic-avatar.webp?v=2',
      license: '2805',
      bio: [
        'U svetu nekretnina od 2017. godine. Nada je svoje bogato profesionalno iskustvo gradila kroz neprekidan rad sa klijentima, kao i na poziciji direktora prodaje.',
        'Njena stručnost obuhvata kupoprodaju stambenih i poslovnih prostora, procenu tržišne vrednosti nekretnina i vođenje pregovora na teritoriji cele Srbije.',
        'Odlikuju je profesionalnost, odgovornost, razvijene pregovaračke veštine i sposobnost da prepozna potrebe svakog klijenta. Svojim znanjem i iskustvom pruža klijentima sigurnost tokom čitavog kupoprodajnog procesa, od prvog razgovora do primopredaje nekretnine.',
      ],
    },
    {
      name: 'Marija Ranisavljević',
      photo: 'images/agents/marija-ranisavljevic.webp',
      avatar: 'images/agents/marija-ranisavljevic-avatar.webp',
      license: '6463',
      bio: [
        'Diplomirani psiholog, od 2025. godine profesionalno se bavi posredovanjem u prometu nekretnina, povezujući znanja iz oblasti psihologije sa poslovanjem na tržištu nekretnina.',
        'Njeno obrazovanje doprinosi boljem razumevanju potreba i očekivanja klijenata, kvalitetnoj komunikaciji i uspešnom vođenju pregovora.',
        'U svom radu neguje individualan pristup, otvorenu komunikaciju i transparentnost. Posvećena je pronalaženju nekretnina koje odgovaraju životnim i investicionim planovima klijenata.',
      ],
    },
  ];

  // 'Atanasković Nada' → ['atanaskovic', 'nada']
  function words(name) {
    return String(name || '')
      .replace(/[đĐ]/g, 'dj')
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter(Boolean);
  }

  function find(agent) {
    var have = words(agent.fullName);
    for (var i = 0; i < PROFILES.length; i++) {
      var need = words(PROFILES[i].name);
      if (need.every(function (w) { return have.indexOf(w) !== -1; })) return PROFILES[i];
    }
    return null;
  }

  // The agent from the API with its photo, avatar, licence and bio added;
  // an agent without a profile comes back unchanged
  function withProfile(agent) {
    if (!agent) return agent;
    var profile = find(agent);
    if (!profile) return agent;
    var out = {};
    Object.keys(agent).forEach(function (k) { out[k] = agent[k]; });
    out.photo = profile.photo;
    out.avatar = profile.avatar;
    out.license = profile.license;
    out.bio = profile.bio;
    return out;
  }

  PV.agentProfiles = { withProfile: withProfile };
})();
