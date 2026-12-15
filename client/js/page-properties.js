// ===========================
// page-properties.js - Property listing page
// ===========================
window.PV = window.PV || {};

(function () {
  'use strict';

  var esc = PV.render.esc;
  var i18n = PV.i18n;
  var t = i18n.t;

  // --- DOM refs ---
  var grid = document.getElementById('propertiesGrid');
  var paginationWrap = document.getElementById('paginationWrap');
  var resultsCount = document.getElementById('resultsCount');
  var resultsNoun = document.getElementById('resultsNoun');
  var btnSearch = document.getElementById('btnSearch');
  var btnReset = document.getElementById('btnReset');
  var priceMinEl = document.getElementById('priceMin');
  var priceMaxEl = document.getElementById('priceMax');
  var sqmMinEl = document.getElementById('sqmMin');
  var sqmMaxEl = document.getElementById('sqmMax');
  var areaLabel = document.getElementById('areaLabel');
  var areaUnit = document.getElementById('areaUnit');
  var moreWrap = document.getElementById('moreFilters');
  var moreInner = document.getElementById('moreFiltersInner');
  var btnMore = document.getElementById('btnMoreFilters');
  var moreBadge = document.getElementById('moreFiltersBadge');
  var yearMinEl = document.getElementById('yearMin');
  var yearMaxEl = document.getElementById('yearMax');
  var plotMinEl = document.getElementById('plotMin');
  var plotMaxEl = document.getElementById('plotMax');
  var landSelectEl = document.getElementById('landSelect');

  var TYPE_CHIPS = PV.maps.propertyType.chips;

  // Chips always shown on a tab; any other chip only when the feed has that type
  // (agreed with the client, 2026-11-05)
  var CORE_CHIPS = {
    sale: ['stan', 'kuca', 'zemljiste', 'poslovni', 'lokal', 'garaza'],
    rent: ['stan', 'kuca', 'poslovni', 'lokal', 'garaza', 'hala'],
    new: ['stan', 'kuca', 'poslovni'],
  };

  // Land types (the "Zemljište" chip): no rooms, area in ares
  var LAND_TYPES = TYPE_CHIPS.zemljiste;

  // Old links: Kancelarija is part of Poslovni prostor, "land" was farmland
  var OLD_TYPE_KEYS = { office: 'commercial', land: 'farmland' };


  // --- Rooms: the feed stores a studio (garsonjera) as 0.5 rooms ---
  // Hints under the numbers: list.roomHint.r2_5 = "dvoiposoban"

  function roomOptions(isMax) {
    var steps = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];
    return steps.map(function (n) {
      if (n === 0.5) return { value: '0.5', label: t('units.studio') };
      // "Od 5+" also finds the big houses (7, 8, 10 rooms)
      var open = n === 5 && !isMax;
      return {
        value: String(n),
        label: PV.render.formatNumber(n) + (open ? '+' : ''),
        hint: t(open ? 'list.roomHint.r5plus' : 'list.roomHint.r' + String(n).replace('.', '_')),
      };
    });
  }

  // Floor 0 = prizemlje; "Od 10+" reaches the towers
  function floorOptions(isMax) {
    var list = [{ value: '0', label: PV.maps.floor.toUi.ground }];
    for (var n = 1; n <= 10; n++) {
      list.push({ value: String(n), label: n === 10 && !isMax ? '10+' : String(n) });
    }
    return list;
  }

  var BATH_OPTIONS = [1, 2, 3, 4].map(function (n) {
    return { value: String(n), label: n + '+', hint: t(n === 1 ? 'list.bathHintOne' : 'list.bathHintMany') };
  });

  var SORT_OPTIONS = [
    { value: 'newest', label: t('list.sort.newest') },
    { value: 'priceAsc', label: t('list.sort.priceAsc') },
    { value: 'priceDesc', label: t('list.sort.priceDesc') },
  ];

  // --- "Više filtera" chip groups (#16) ---
  // Amenities and infrastructure both set the `feature` param (all of them must be present).
  var AMENITY_KEYS = [
    'elevator', 'terrace', 'loggia', 'parking', 'garage_space', 'basement', 'storage', 'salon',
    'duplex', 'penthouse', 'villa', 'luxury', 'pool', 'pet_friendly', 'move_in_ready', 'mortgage_eligible',
    'exchange_possible',
  ];
  // main_road ("Na magistralnom putu") is a chip on the listing only, not a filter (Relja, 2026-12-15)
  var INFRA_KEYS = [
    'paved_road', 'gravel_road', 'city_water', 'own_water_source', 'city_sewage',
    'building_permit', 'location_permit', 'occupancy_permit',
  ];

  var CHIP_GROUPS = {
    heating: {
      state: 'heating', counts: 'heating', labels: PV.maps.heating.toUi, extraFromCounts: true,
      keys: ['central', 'individual_central', 'gas', 'heat_pump', 'underfloor', 'solid_fuel', 'norwegian_radiators', 'storage_heater', 'electric', 'combined'],
    },
    furnished: {
      state: 'furnished', counts: 'furnished', labels: PV.maps.furnished.toUi,
      keys: ['furnished', 'semi_furnished', 'empty'],
    },
    construction: {
      state: 'construction', counts: 'construction', labels: PV.maps.construction.toUi,
      keys: ['new', 'under_construction', 'old'],
    },
    condition: {
      state: 'condition', counts: 'condition', labels: PV.maps.condition.toUi,
      keys: ['original', 'renovated', 'needs_renovation'],
    },
    feature: {
      state: 'features', counts: 'feature', labels: PV.maps.feature.toUi, icons: PV.maps.feature.icon,
      keys: AMENITY_KEYS,
    },
    infra: {
      state: 'features', counts: 'feature', labels: PV.maps.feature.toUi, icons: PV.maps.feature.icon,
      keys: INFRA_KEYS,
    },
    equipment: {
      state: 'equipment', counts: 'equipment', labels: PV.maps.equipment.toUi, icons: PV.maps.equipment.icon,
      keys: ['air_conditioning', 'internet', 'cable_tv', 'phone', 'intercom', 'video_intercom', 'video_surveillance'],
    },
  };

  // Filter state key → URL / API param name (lists become repeated params)
  var PARAM_NAMES = { propertyTypes: 'propertyType', hoods: 'hood', features: 'feature' };
  var NUMBER_KEYS = [
    'roomsMin', 'roomsMax', 'priceMin', 'priceMax', 'areaMin', 'areaMax', 'landAreaMin', 'landAreaMax',
    'bathroomsMin', 'floorMin', 'floorMax', 'yearMin', 'yearMax',
  ];
  var FLAG_KEYS = ['newBuild', 'notGroundFloor', 'notTopFloor', 'registered'];
  var LIST_KEYS = ['heating', 'furnished', 'construction', 'condition', 'features', 'equipment'];

  // --- Filter state ---
  // tab: 'sale' | 'rent' | 'new' (Novogradnja = new builds for sale)
  function emptyFilters(tab, sort) {
    var f = {
      transactionType: tab === 'rent' ? 'rent' : 'sale',
      newBuild: tab === 'new',
      propertyTypes: [],
      city: undefined,
      hoods: [],
      notGroundFloor: false,
      notTopFloor: false,
      registered: false,
      page: 1,
      sort: sort || 'newest',
    };
    NUMBER_KEYS.forEach(function (k) { f[k] = undefined; });
    LIST_KEYS.forEach(function (k) { f[k] = []; });
    return f;
  }

  var filters = emptyFilters('sale');

  function tabKey() {
    return filters.newBuild ? 'new' : filters.transactionType;
  }

  // Last /api/filter-options answer (cities → districts, present types, value counts)
  var options = { propertyTypes: [], cities: [], counts: {} };
  var optionsLoaded = false;

  // Dropdowns
  var ui = {};

  function isLandMode() {
    return filters.propertyTypes.length > 0 && filters.propertyTypes.every(function (k) {
      return LAND_TYPES.indexOf(k) !== -1;
    });
  }

  // The chip whose keys cover the given types ("commercial" alone → the Poslovni prostor chip)
  function chipFor(types) {
    if (!types.length) return 'sve';
    var vals = Object.keys(TYPE_CHIPS);
    for (var i = 0; i < vals.length; i++) {
      var keys = TYPE_CHIPS[vals[i]];
      if (types.every(function (t) { return keys.indexOf(t) !== -1; })) return vals[i];
    }
    return null;
  }

  function findCity(name) {
    if (!name) return null;
    var key = name.toLowerCase();
    for (var i = 0; i < options.cities.length; i++) {
      if (options.cities[i].name.toLowerCase() === key) return options.cities[i];
    }
    return null;
  }

  function numberParam(params, key) {
    var raw = params.get(key);
    var n = raw === null || raw === '' ? NaN : Number(raw);
    return isFinite(n) ? n : undefined;
  }

  // --- Read URL params into filter state ---
  function readUrlParams() {
    var params = new URLSearchParams(window.location.search);
    var tab = params.get('newBuild') === 'true' ? 'new' : (params.get('transactionType') === 'rent' ? 'rent' : 'sale');
    filters = emptyFilters(tab, params.get('sort') || 'newest');

    var types = params.getAll('propertyType').filter(Boolean).map(function (k) { return OLD_TYPE_KEYS[k] || k; });
    var chip = chipFor(types);
    // Zemljište: one kind of land, or all three (the dropdown has no other choice)
    if (chip === 'zemljiste') filters.propertyTypes = types.length === 1 ? types : LAND_TYPES.slice();
    else filters.propertyTypes = chip && chip !== 'sve' ? TYPE_CHIPS[chip].slice() : types;

    filters.city = params.get('city') || undefined;
    filters.hoods = filters.city ? params.getAll('hood').filter(Boolean) : [];

    NUMBER_KEYS.forEach(function (key) { filters[key] = numberParam(params, key); });
    ['notGroundFloor', 'notTopFloor', 'registered'].forEach(function (key) {
      filters[key] = params.get(key) === 'true' || params.get(key) === '1';
    });
    LIST_KEYS.forEach(function (key) {
      filters[key] = params.getAll(PARAM_NAMES[key] || key).filter(Boolean);
    });
    // "Učitaj još" always starts from the first page; old ?page= links open page 1
    filters.page = 1;
  }

  // State → params object (lists as arrays, switches only when on)
  function toParams(f) {
    var p = {};
    Object.keys(f).forEach(function (key) {
      var val = f[key];
      if (val === false) return;
      p[PARAM_NAMES[key] || key] = val;
    });
    return p;
  }

  // The panel exactly as it is on screen (typed values included, ranges in order),
  // even before "Pretraži" - the filter-options counts follow it
  function panelParams() {
    var f = Object.assign({}, filters);
    readInputsInto(f);
    orderRanges(f);
    return toParams(f);
  }

  // --- Sync filter state to URL (arrays as repeated params) ---
  function syncUrl() {
    var params = new URLSearchParams();
    var p = toParams(filters);
    Object.keys(p).forEach(function (key) {
      // page is not in the URL: with "Učitaj još" it only says how far the visitor scrolled
      if (key === 'page' || (key === 'sort' && p[key] === 'newest')) return;
      [].concat(p[key]).forEach(function (v) {
        if (v !== undefined && v !== null && v !== '') params.append(key, v);
      });
    });
    var qs = params.toString();
    history.replaceState(null, '', window.location.pathname + (qs ? '?' + qs : ''));
  }

  // --- Sync UI controls to match filter state ---
  function syncUiToFilters() {
    // Subnav tabs
    var tab = tabKey();
    document.querySelectorAll('.properties-subnav .nav-link').forEach(function (link) {
      var isActive = link.dataset.type === tab;
      link.classList.toggle('active', isActive);
      link.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });

    syncTypeChips();
    syncLandMode();
    renderLocationOptions();

    ui.roomsMin.setValue(filters.roomsMin !== undefined ? String(filters.roomsMin) : '');
    ui.roomsMax.setValue(filters.roomsMax !== undefined ? String(filters.roomsMax) : '');
    ui.sort.setValue(filters.sort);

    // Numeric inputs - the area pair holds ares for plots / farmland
    var land = isLandMode();
    setInput(priceMinEl, filters.priceMin);
    setInput(priceMaxEl, filters.priceMax);
    setInput(sqmMinEl, land ? filters.landAreaMin : filters.areaMin);
    setInput(sqmMaxEl, land ? filters.landAreaMax : filters.areaMax);

    syncMoreFilters();
  }

  function setInput(el, val) {
    if (el) el.value = val !== undefined ? val : '';
  }

  // Type chips: active state, which ones are shown on this tab, and which are dimmed
  // (no listing of that type with the rest of the panel, e.g. no Plac in Telep)
  function syncTypeChips() {
    var active = chipFor(filters.propertyTypes);
    var core = CORE_CHIPS[tabKey()] || CORE_CHIPS.sale;
    var counts = {};
    options.propertyTypes.forEach(function (t) { counts[t.key] = t.count; });
    document.querySelectorAll('.filter-chip[data-filter="tip"]').forEach(function (chip) {
      var val = chip.dataset.val;
      var isActive = val === active;
      chip.classList.toggle('active', isActive);
      chip.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      if (val === 'sve') return;
      var keys = TYPE_CHIPS[val];
      var inFeed = keys.some(function (k) { return k in counts; });
      chip.hidden = !(core.indexOf(val) !== -1 || inFeed || isActive);
      var empty = optionsLoaded && !isActive && keys.every(function (k) { return !counts[k]; });
      chip.classList.toggle('is-muted', empty);
      chip.disabled = empty;
    });
    syncLandSelect(active === 'zemljiste', core, counts);
  }

  // "Zemljište" chip = a dropdown: all land, or one kind of land (with counts).
  // Once picked it shows the choice ("Građevinsko zemljište") in the active chip style.
  function syncLandSelect(isActive, core, counts) {
    var count = function (k) { return optionsLoaded ? counts[k] || 0 : undefined; };
    var total = LAND_TYPES.reduce(function (sum, k) { return sum + (counts[k] || 0); }, 0);
    var single = filters.propertyTypes.length === 1;
    // Only the kinds of land the tab has (counts lists every type of the tab, even at 0);
    // a kind picked from a link stays listed
    var kinds = LAND_TYPES.filter(function (k) {
      return !optionsLoaded || k in counts || (single && filters.propertyTypes[0] === k);
    });
    ui.land.setOptions([{ value: 'all', label: t('list.landAll'), short: t('list.chip.land'), count: optionsLoaded ? total : undefined }]
      .concat(kinds.map(function (k) {
        return { value: k, label: PV.maps.propertyType.toUi[k], count: count(k) };
      })));
    ui.land.setValue(isActive ? (single ? filters.propertyTypes[0] : 'all') : '');
    var inFeed = LAND_TYPES.some(function (k) { return k in counts; });
    landSelectEl.hidden = !(core.indexOf('zemljiste') !== -1 || inFeed || isActive);
    ui.land.setDisabled(optionsLoaded && !isActive && !total, t('list.chip.land'));
  }

  // Land: area in ares. Types without rooms (land, Lokal, Hala, Garaža): rooms off.
  function syncLandMode() {
    var land = isLandMode();
    if (areaLabel) areaLabel.textContent = t(land ? 'list.areaLand' : 'list.area');
    if (areaUnit) areaUnit.textContent = t(land ? 'list.unitAres' : 'list.unitM2');
    if (sqmMinEl) { sqmMinEl.step = land ? '1' : '5'; sqmMinEl.setAttribute('aria-label', t(land ? 'list.areaLandFrom' : 'list.areaFrom')); }
    if (sqmMaxEl) { sqmMaxEl.step = land ? '1' : '5'; sqmMaxEl.setAttribute('aria-label', t(land ? 'list.areaLandTo' : 'list.areaTo')); }
    var noRooms = !groupVisible('rooms');
    ui.roomsMin.setDisabled(noRooms, '-');
    ui.roomsMax.setDisabled(noRooms, '-');
  }

  // City and district dropdowns from the last filter-options answer.
  // A choice from the URL that is no longer in the feed stays shown with 0.
  function renderLocationOptions() {
    var cityItems = options.cities.map(function (c) {
      return { value: c.name, label: c.name, count: c.count };
    });
    var city = findCity(filters.city);
    if (city) filters.city = city.name; // the feed's own spelling
    else if (filters.city) cityItems.push({ value: filters.city, label: filters.city, count: 0 });
    ui.city.setOptions(cityItems);
    ui.city.setValue(filters.city || '');

    if (!filters.city) {
      ui.hood.setOptions([]);
      ui.hood.setValue([]);
      ui.hood.setDisabled(true, t('list.pickCityFirst'));
      return;
    }
    var hoodItems = (city ? city.hoods : []).map(function (h) {
      return { value: h.name, label: h.name, count: h.count };
    });
    filters.hoods.forEach(function (name) {
      var known = hoodItems.some(function (h) { return h.value === name; });
      if (!known) hoodItems.push({ value: name, label: name, count: 0 });
    });
    ui.hood.setOptions(hoodItems);
    ui.hood.setValue(filters.hoods);
    if (hoodItems.length) ui.hood.setDisabled(false);
    else ui.hood.setDisabled(true, t(optionsLoaded ? 'list.noHoods' : 'list.loadingShort'));
  }

  // ===========================
  // "Više filtera" (#16)
  // ===========================

  // A filter group fits when any chosen type has it (all of them fit "Sve")
  function groupVisible(group) {
    var types = filters.propertyTypes;
    return !types.length || types.some(function (type) { return PV.maps.propertyType.hasGroup(type, group); });
  }

  // data-scope in the HTML: group names, plus 'not-new' (hidden on the Novogradnja tab) and 'all'
  function scopeVisible(scope) {
    return scope.split(' ').every(function (s) {
      if (s === 'all') return true;
      if (s === 'not-new') return !filters.newBuild;
      return groupVisible(s);
    });
  }

  // A group that no longer fits the type drops its values, so nothing invisible filters
  function clearHiddenValues() {
    function hidden(group) { return !groupVisible(group); }
    if (hidden('rooms')) filters.roomsMin = filters.roomsMax = undefined;
    if (hidden('bathrooms')) filters.bathroomsMin = undefined;
    if (hidden('floor')) {
      filters.floorMin = filters.floorMax = undefined;
      filters.notGroundFloor = filters.notTopFloor = false;
    }
    if (hidden('year')) filters.yearMin = filters.yearMax = undefined;
    ['heating', 'furnished', 'condition', 'equipment'].forEach(function (k) { if (hidden(k)) filters[k] = []; });
    if (hidden('construction') || filters.newBuild) filters.construction = [];
    if (hidden('features')) {
      filters.features = filters.features.filter(function (k) { return INFRA_KEYS.indexOf(k) !== -1; });
    }
    if (hidden('infra')) {
      filters.features = filters.features.filter(function (k) { return INFRA_KEYS.indexOf(k) === -1; });
    }
    if (hidden('plotArea') && !isLandMode()) filters.landAreaMin = filters.landAreaMax = undefined;
  }

  // A muted chip (no listing has that value) is disabled: clicking it does nothing
  function chipHtml(group, key, label, icon, selected, muted) {
    return '<button type="button" class="filter-chip filter-chip--toggle' + (selected ? ' active' : '') + (muted ? ' is-muted' : '') +
      '" data-group="' + group + '" data-key="' + esc(key) + '" aria-pressed="' + selected + '"' + (muted ? ' disabled' : '') + '>' +
      (icon ? '<i class="bi ' + icon + '" aria-hidden="true"></i>' : '') + esc(label) + '</button>';
  }

  // A value no listing of the tab has at all is not shown (it comes back by itself
  // once a listing has it); 0 only because of the other selections = dimmed.
  // Before the first answer (or if it failed) everything is shown.
  function isAvailable(countsKey, key) {
    var list = optionsLoaded && options.available ? options.available[countsKey] : null;
    return !list || list.indexOf(key) !== -1;
  }

  // A chip group left with no chips hides with its title
  function hideIfEmpty(box) {
    var groupEl = box.closest('.filter-group');
    if (!groupEl) return;
    groupEl.hidden = !scopeVisible(groupEl.dataset.scope || 'all') || !box.children.length;
  }

  function renderMoreChips() {
    var counts = options.counts || {};
    Object.keys(CHIP_GROUPS).forEach(function (name) {
      var group = CHIP_GROUPS[name];
      var box = moreWrap.querySelector('.filter-chips[data-group="' + name + '"]');
      if (!box) return;
      var groupCounts = counts[group.counts] || {};
      var keys = group.keys.slice();
      // Heating values RELPER sends that have no key yet still get a chip (in Serbian)
      if (group.extraFromCounts) {
        var extra = Object.keys(groupCounts).concat((options.available || {})[group.counts] || []);
        extra.forEach(function (k) { if (keys.indexOf(k) === -1) keys.push(k); });
      }
      if (name === 'heating' || name === 'furnished') {
        filters[group.state].forEach(function (k) { if (keys.indexOf(k) === -1) keys.push(k); });
      }
      box.innerHTML = keys.filter(function (k) {
        return isAvailable(group.counts, k) || filters[group.state].indexOf(k) !== -1;
      }).map(function (k) {
        var selected = filters[group.state].indexOf(k) !== -1;
        return chipHtml(name, k, group.labels[k] || k, group.icons && group.icons[k], selected, optionsLoaded && !groupCounts[k] && !selected);
      }).join('');
      hideIfEmpty(box);
    });

    var registeredCount = (counts.registration || {}).registered;
    var registeredBox = moreWrap.querySelector('.filter-chips[data-group="registered"]');
    registeredBox.innerHTML = isAvailable('registration', 'registered') || filters.registered
      ? chipHtml('registered', 'registered', t('list.onlyRegistered'), 'bi-patch-check', filters.registered, optionsLoaded && !registeredCount && !filters.registered)
      : '';
    hideIfEmpty(registeredBox);

    document.getElementById('floorChips').innerHTML =
      chipHtml('floor', 'notGroundFloor', t('list.notGroundFloor'), '', filters.notGroundFloor, false) +
      chipHtml('floor', 'notTopFloor', t('list.notTopFloor'), '', filters.notTopFloor, false);
  }

  // How many extra filters are set - the gold badge on "Više filtera"
  function moreCount() {
    var n = 0;
    if (filters.bathroomsMin !== undefined) n++;
    if (filters.floorMin !== undefined || filters.floorMax !== undefined) n++;
    if (filters.notGroundFloor) n++;
    if (filters.notTopFloor) n++;
    if (filters.yearMin !== undefined || filters.yearMax !== undefined) n++;
    if (!isLandMode() && (filters.landAreaMin !== undefined || filters.landAreaMax !== undefined)) n++;
    if (filters.registered) n++;
    LIST_KEYS.forEach(function (k) { n += filters[k].length; });
    return n;
  }

  function updateBadge() {
    var n = moreCount();
    moreBadge.hidden = n === 0;
    moreBadge.textContent = n;
    moreBadge.setAttribute('aria-label', i18n.plural(n, 'list.activeFilters'));
  }

  function syncMoreFilters() {
    moreWrap.querySelectorAll('[data-scope]').forEach(function (el) {
      el.hidden = !scopeVisible(el.dataset.scope);
    });
    ui.bath.setValue(filters.bathroomsMin !== undefined ? String(filters.bathroomsMin) : '');
    ui.floorMin.setValue(filters.floorMin !== undefined ? String(filters.floorMin) : '');
    ui.floorMax.setValue(filters.floorMax !== undefined ? String(filters.floorMax) : '');
    setInput(yearMinEl, filters.yearMin);
    setInput(yearMaxEl, filters.yearMax);
    var land = isLandMode();
    setInput(plotMinEl, land ? undefined : filters.landAreaMin);
    setInput(plotMaxEl, land ? undefined : filters.landAreaMax);
    renderMoreChips();
    updateBadge();
  }

  // Open / close in place. The panel's height animates (grid rows 0fr → 1fr);
  // once open it stops clipping, so dropdowns inside can hang out of it.
  var moreOpen = false;
  var settleTimer = null;

  function setMoreOpen(open, instant) {
    moreOpen = open;
    clearTimeout(settleTimer);
    btnMore.setAttribute('aria-expanded', open ? 'true' : 'false');
    btnMore.querySelector('.btn-more-filters-text').textContent = t(open ? 'list.lessFilters' : 'list.moreFilters');
    moreWrap.classList.remove('is-settled');
    moreWrap.classList.toggle('is-instant', !!instant);
    moreWrap.classList.toggle('is-open', open);
    if (open) {
      moreInner.removeAttribute('inert');
      // transitionend can be missed (reduced motion, older browsers): settle anyway
      settleTimer = setTimeout(function () { if (moreOpen) moreWrap.classList.add('is-settled'); }, instant ? 0 : 420);
    } else {
      moreInner.setAttribute('inert', '');
      ['bath', 'floorMin', 'floorMax'].forEach(function (k) { ui[k].close(); });
    }
  }

  function setupMoreFilters() {
    btnMore.addEventListener('click', function () { setMoreOpen(!moreOpen, false); });

    moreWrap.addEventListener('transitionend', function (e) {
      if (e.target === moreWrap && moreOpen) moreWrap.classList.add('is-settled');
    });

    moreWrap.addEventListener('click', function (e) {
      var chip = e.target.closest('.filter-chip--toggle');
      if (!chip || chip.disabled) return;
      var group = chip.dataset.group;
      var key = chip.dataset.key;
      var on;
      if (group === 'registered') {
        on = filters.registered = !filters.registered;
      } else if (group === 'floor') {
        on = filters[key] = !filters[key];
      } else {
        var list = filters[CHIP_GROUPS[group].state];
        var at = list.indexOf(key);
        if (at === -1) list.push(key); else list.splice(at, 1);
        on = at === -1;
      }
      chip.classList.toggle('active', on);
      chip.setAttribute('aria-pressed', on ? 'true' : 'false');
      updateBadge();
      scheduleOptions();
    });
  }

  // --- Filter options: counts follow the whole panel as it is on screen ---
  var optionsRequest = 0;
  var optionsTimer = null;

  // Clicks and typing come in bursts: ask once they pause
  function scheduleOptions() {
    clearTimeout(optionsTimer);
    optionsTimer = setTimeout(loadOptions, 200);
  }

  async function loadOptions() {
    clearTimeout(optionsTimer);
    var id = ++optionsRequest;
    try {
      var res = await PV.api.get('/api/filter-options', panelParams());
      if (id !== optionsRequest) return;
      options = res.data;
    } catch (err) {
      if (id !== optionsRequest) return;
      options = { propertyTypes: [], cities: [], counts: {} }; // dropdowns still show what is chosen
    }
    optionsLoaded = true;
    syncTypeChips();
    renderLocationOptions();
    renderMoreChips();
  }

  // --- Fetch and render ---
  // Filters reload the grid from page 1; "Učitaj još" appends the next page.
  // Each click is one API page (same size as before), so the cost per click
  // is what one page of pagination used to be; photos stay lazy-loaded.
  var listRequest = 0;
  var shownCount = 0;

  // --- Back from a property: same cards, same spot ---
  // Before leaving, remember how many pages were open and where the clicked card sat.
  // On "back" (when the browser didn't keep the page in memory) reload that many
  // cards in one request and put the card back at the same height on screen.
  var RESTORE_KEY = 'pv-list-return';
  var PAGE_SIZE = 12;      // the API default
  var MAX_PAGE_SIZE = 100; // the API limit
  var restore = null;

  function saveReturnPoint(link) {
    var card = link && link.closest('.property-card');
    try {
      sessionStorage.setItem(RESTORE_KEY, JSON.stringify({
        search: location.search,
        pages: filters.page,
        href: link ? link.getAttribute('href') : null,
        top: card ? Math.round(card.getBoundingClientRect().top) : null,
        y: Math.round(window.scrollY),
      }));
    } catch (e) { /* private mode: nothing to restore later */ }
  }

  function readReturnPoint() {
    var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    if (!nav || nav.type !== 'back_forward') return null;
    try {
      var saved = JSON.parse(sessionStorage.getItem(RESTORE_KEY) || 'null');
      return saved && saved.search === location.search ? saved : null;
    } catch (e) { return null; }
  }

  function applyReturnPoint() {
    var r = restore;
    restore = null;
    if (!r) return;
    var link = r.href && grid.querySelector('a.stretched-link[href="' + CSS.escape(r.href) + '"]');
    var card = link && link.closest('.property-card');
    if (!card || r.top == null) {
      window.scrollTo({ top: r.y, behavior: 'instant' });
      return;
    }
    // Cards above are only estimated until they are painted (content-visibility),
    // so correct the position for a few frames as they settle
    var tries = 0;
    (function settle() {
      var off = card.getBoundingClientRect().top - r.top;
      if (Math.abs(off) > 1) window.scrollBy({ top: off, behavior: 'instant' });
      if (++tries < 6) requestAnimationFrame(settle);
    })();
  }

  if (grid) {
    grid.addEventListener('click', function (e) {
      var link = e.target.closest && e.target.closest('a[href]');
      if (link) saveReturnPoint(link.classList.contains('stretched-link') ? link : link.closest('.property-card').querySelector('.stretched-link'));
    });
  }

  function cardsHtml(items) {
    return items.map(function (item) {
      return '<div class="col-lg-4 col-md-6">' + PV.render.propertyCard(item) + '</div>';
    }).join('');
  }

  function renderLoadMore(pg) {
    if (!paginationWrap) return;
    if (!pg || pg.page >= pg.totalPages) {
      paginationWrap.innerHTML = '';
      return;
    }
    paginationWrap.innerHTML =
      '<div class="col-12 load-more">' +
        '<p class="load-more-status">' + t('list.shownOf', { shown: shownCount, total: pg.total }) + '</p>' +
        '<button type="button" class="btn-load-more" id="btnLoadMore">' +
          '<span class="btn-load-more-label">' + t('list.loadMore') + '<i class="bi bi-chevron-down" aria-hidden="true"></i></span>' +
          '<span class="spinner-border spinner-border-sm" aria-hidden="true"></span>' +
        '</button>' +
      '</div>';
    document.getElementById('btnLoadMore').addEventListener('click', loadMore);
  }

  async function fetchAndRender() {
    var id = ++listRequest;
    filters.page = 1;
    shownCount = 0;
    if (grid) grid.innerHTML = PV.render.spinner();
    if (paginationWrap) paginationWrap.innerHTML = '';
    if (resultsCount) resultsCount.textContent = '…';

    syncUrl();

    // First load after "back": all pages that were open, in one request
    var pages = restore ? Math.min(restore.pages || 1, Math.floor(MAX_PAGE_SIZE / PAGE_SIZE)) : 1;
    var params = toParams(filters);
    if (pages > 1) params.pageSize = pages * PAGE_SIZE;

    try {
      var res = await PV.api.get('/api/properties', params);
      if (id !== listRequest) return;
      var items = res.items || [];
      var pg = res.pagination;
      if (pages > 1 && pg) {
        // Continue "Učitaj još" in 12-card pages from where the big page ended
        filters.page = pages;
        pg = { page: pages, pageSize: PAGE_SIZE, total: pg.total, totalPages: Math.ceil(pg.total / PAGE_SIZE) };
      }

      // Results count
      var total = pg ? pg.total : items.length;
      if (resultsCount) resultsCount.textContent = total;
      if (resultsNoun) resultsNoun.textContent = i18n.plural(total, 'list.resultsNoun');

      // Cards
      if (items.length === 0) {
        grid.innerHTML = PV.render.emptyState(t('list.noMatches'));
      } else {
        grid.innerHTML = cardsHtml(items);
      }
      shownCount = items.length;
      renderLoadMore(pg);
      applyReturnPoint();
    } catch (err) {
      if (id !== listRequest) return;
      if (grid) grid.innerHTML = PV.render.errorState(err);
      if (resultsCount) resultsCount.textContent = '-';
    }
  }

  async function loadMore() {
    var btn = document.getElementById('btnLoadMore');
    if (!btn || btn.disabled) return;
    var id = listRequest; // a filter change while loading cancels this append
    btn.disabled = true;
    btn.classList.add('is-loading');
    btn.setAttribute('aria-busy', 'true');

    try {
      var res = await PV.api.get('/api/properties', toParams(Object.assign({}, filters, { page: filters.page + 1 })));
      if (id !== listRequest) return;
      var items = res.items || [];
      filters.page += 1;
      grid.insertAdjacentHTML('beforeend', cardsHtml(items));
      shownCount += items.length;
      var hadFocus = document.activeElement === btn;
      renderLoadMore(res.pagination);
      // Keyboard users stay on the button (or land on the first new card when it is gone)
      var next = document.getElementById('btnLoadMore');
      if (hadFocus) {
        if (next) next.focus();
        else if (items.length) {
          var link = grid.children[grid.children.length - items.length].querySelector('.property-title a');
          if (link) link.focus();
        }
      }
    } catch (err) {
      if (id !== listRequest) return;
      btn.disabled = false;
      btn.classList.remove('is-loading');
      btn.removeAttribute('aria-busy');
      var status = paginationWrap.querySelector('.load-more-status');
      if (status) status.textContent = t('list.loadMoreFailed');
    }
  }

  // --- Dropdowns ---
  function setupDropdowns() {
    // The "Zemljište" type chip (styled as a chip: .pv-dd--chip)
    ui.land = PV.ui.select(landSelectEl, {
      label: t('list.chip.land'),
      placeholder: t('list.chip.land'),
      searchFrom: 99,
      onChange: function (val) {
        setTypes(val === 'all' ? LAND_TYPES.slice() : [val]);
      },
    });
    landSelectEl.classList.add('pv-dd--chip');

    ui.city = PV.ui.select(document.getElementById('citySelect'), {
      label: t('list.city'),
      placeholder: t('list.allCities'),
      allOption: t('list.allCities'),
      searchPlaceholder: t('list.searchCity'),
      onChange: function (val) {
        filters.city = val || undefined;
        filters.hoods = [];
        renderLocationOptions();
        scheduleOptions();
      },
    });

    ui.hood = PV.ui.select(document.getElementById('hoodSelect'), {
      label: t('list.hood'),
      placeholder: t('list.allHoods'),
      multiple: true,
      searchFrom: 8,
      searchPlaceholder: t('dd.searchHood'),
      onChange: function (val) {
        filters.hoods = val;
        scheduleOptions();
      },
    });

    function numberSelect(id, opts, key, items) {
      ui[opts.name] = PV.ui.select(document.getElementById(id), {
        label: opts.label,
        placeholder: opts.placeholder,
        allOption: t('list.any'),
        searchFrom: 99,
        onChange: function (val) {
          filters[key] = val ? Number(val) : undefined;
          updateBadge();
          scheduleOptions();
        },
      });
      ui[opts.name].setOptions(items);
    }

    numberSelect('roomsMinSelect', { name: 'roomsMin', label: t('list.roomsFrom'), placeholder: t('list.from') }, 'roomsMin', roomOptions(false));
    numberSelect('roomsMaxSelect', { name: 'roomsMax', label: t('list.roomsTo'), placeholder: t('list.to') }, 'roomsMax', roomOptions(true));
    numberSelect('bathSelect', { name: 'bath', label: t('list.bathrooms'), placeholder: t('list.any') }, 'bathroomsMin', BATH_OPTIONS);
    numberSelect('floorMinSelect', { name: 'floorMin', label: t('list.floorFrom'), placeholder: t('list.from') }, 'floorMin', floorOptions(false));
    numberSelect('floorMaxSelect', { name: 'floorMax', label: t('list.floorTo'), placeholder: t('list.to') }, 'floorMax', floorOptions(true));

    ui.sort = PV.ui.select(document.getElementById('sortSelect'), {
      label: t('list.sortLabel'),
      placeholder: t('list.sort.newest'),
      searchFrom: 99,
      onChange: function (val) {
        filters.sort = val || 'newest';
        applyFilters();
      },
    });
    ui.sort.setOptions(SORT_OPTIONS);
  }

  // --- Wire up subnav tabs: sale, rent and new builds are different markets, so a tab starts clean ---
  function setupSubnav() {
    document.querySelectorAll('.properties-subnav .nav-link').forEach(function (link) {
      link.addEventListener('click', function (e) {
        e.preventDefault();
        if (this.dataset.type === tabKey()) return;
        filters = emptyFilters(this.dataset.type, filters.sort);
        options = { propertyTypes: [], cities: [], counts: {} };
        optionsLoaded = false;
        syncUiToFilters();
        loadOptions();
        fetchAndRender();
      });
    });
  }

  // --- Wire up type chips ---
  // A type chip or the Zemljište dropdown picked new type keys
  function setTypes(keys) {
    var wasLand = isLandMode();
    readInputsInto(filters); // keep what was typed (the area pair is read in the old unit)
    filters.propertyTypes = keys;

    // m² and ares are different numbers: switching between them clears the pair
    if (wasLand !== isLandMode()) {
      filters.areaMin = filters.areaMax = filters.landAreaMin = filters.landAreaMax = undefined;
      setInput(sqmMinEl, undefined);
      setInput(sqmMaxEl, undefined);
    }
    clearHiddenValues();
    ui.roomsMin.setValue(filters.roomsMin !== undefined ? String(filters.roomsMin) : '');
    ui.roomsMax.setValue(filters.roomsMax !== undefined ? String(filters.roomsMax) : '');

    syncTypeChips();
    syncLandMode();
    syncMoreFilters();
    loadOptions(); // counts follow the type
  }

  function setupTypeChips() {
    document.querySelectorAll('.filter-chip[data-filter="tip"]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var val = this.dataset.val;
        setTypes(val === 'sve' ? [] : TYPE_CHIPS[val].slice());
      });
    });
  }

  function readNumber(el) {
    if (!el || el.value === '') return undefined;
    var n = Number(el.value);
    return isFinite(n) && n >= 0 ? n : undefined;
  }

  // Every typed field into a filter object. The main area pair holds ares for
  // plots / farmland; otherwise the plot-area pair in "Više filtera" does.
  function readInputsInto(f) {
    var land = isLandMode();
    f.priceMin = readNumber(priceMinEl);
    f.priceMax = readNumber(priceMaxEl);
    f.areaMin = land ? undefined : readNumber(sqmMinEl);
    f.areaMax = land ? undefined : readNumber(sqmMaxEl);
    f.landAreaMin = readNumber(land ? sqmMinEl : plotMinEl);
    f.landAreaMax = readNumber(land ? sqmMaxEl : plotMaxEl);
    f.yearMin = readNumber(yearMinEl);
    f.yearMax = readNumber(yearMaxEl);
  }

  // "Od 200.000 Do 100.000" is read as the same range typed the other way round
  var RANGE_PAIRS = [
    ['priceMin', 'priceMax'], ['areaMin', 'areaMax'], ['landAreaMin', 'landAreaMax'],
    ['roomsMin', 'roomsMax'], ['floorMin', 'floorMax'], ['yearMin', 'yearMax'],
  ];

  function orderRanges(f) {
    RANGE_PAIRS.forEach(function (pair) {
      var min = pair[0];
      var max = pair[1];
      if (f[min] !== undefined && f[max] !== undefined && f[min] > f[max]) {
        var tmp = f[min];
        f[min] = f[max];
        f[max] = tmp;
      }
    });
  }

  // Read the typed values, then search
  function applyFilters() {
    readInputsInto(filters);
    orderRanges(filters);
    filters.page = 1;
    syncUiToFilters();
    fetchAndRender();
  }

  // --- Wire up search/reset buttons and the typed fields ---
  function setupButtons() {
    if (btnSearch) btnSearch.addEventListener('click', applyFilters);

    // Enter searches; typing updates the badge and (after a pause) the dimmed choices
    [priceMinEl, priceMaxEl, sqmMinEl, sqmMaxEl, yearMinEl, yearMaxEl, plotMinEl, plotMaxEl].forEach(function (el) {
      if (!el) return;
      el.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') applyFilters();
      });
      el.addEventListener('input', function () {
        readInputsInto(filters);
        updateBadge();
        scheduleOptions();
      });
    });

    if (btnReset) {
      btnReset.addEventListener('click', function () {
        filters = emptyFilters(tabKey(), filters.sort); // keep the tab and the order
        syncUiToFilters();
        loadOptions();
        fetchAndRender();
      });
    }
  }

  // --- Init ---
  document.addEventListener('DOMContentLoaded', function () {
    setupDropdowns();
    readUrlParams();
    syncUiToFilters();
    setupSubnav();
    setupTypeChips();
    setupMoreFilters();
    setupButtons();
    // A link that already carries extra filters opens the section, without animation
    if (moreCount() > 0) setMoreOpen(true, true);
    loadOptions();
    restore = readReturnPoint();
    // The browser would jump before the cards exist; applyReturnPoint scrolls instead
    if (restore && 'scrollRestoration' in history) history.scrollRestoration = 'manual';
    fetchAndRender();
  });
})();
