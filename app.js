let recipes = [], bottles = [], currentTab = 'all', currentView = 'recipes';
const CAT_LABELS = {};

// Preferred display order; unknown categories go to the end, alphabetical by label.
const CAT_ORDER = ['silvestr-2026', 'mary-kay', 'svatek-mrtvych', 'signatures', 'negroni', 'nealko', 'world_classics', 'old_signatures'];

// Setup view state: which categories are included in the ingredient overview.
const setupSelectedCats = new Set(['signatures']);

// Persisted checkbox state for the prep list (survives reload).
const SETUP_CHECKED_KEY = 'cobra-setup-checked';
function loadSetupChecked() {
  try { return new Set(JSON.parse(localStorage.getItem(SETUP_CHECKED_KEY) || '[]')); }
  catch { return new Set(); }
}
function saveSetupChecked(set) {
  localStorage.setItem(SETUP_CHECKED_KEY, JSON.stringify(Array.from(set)));
}
let setupChecked = loadSetupChecked();

// ── DATA ──
async function loadData() {
  [recipes, bottles] = await Promise.all([
    fetch('data/recipes.json').then(r => r.json()),
    fetch('data/lahve_db.json').then(r => r.json()),
  ]);
  recipes.forEach(r => {
    if (!CAT_LABELS[r.category]) CAT_LABELS[r.category] = r.category_label || r.category;
    (r.tags || []).forEach(t => {
      if (!CAT_LABELS[t]) CAT_LABELS[t] = t === 'nealko' ? 'Nealko' : t;
    });
  });
  renderTabs();
  applyHashTab();
  renderList();
}

// Deep link to a tab via #category-id (e.g. share a link straight to
// #bobby-s-gin). Tab clicks keep the hash in sync so any tab is linkable.
function applyHashTab() {
  const wanted = decodeURIComponent(location.hash.slice(1));
  if (!wanted) return;
  const tabs = document.getElementById('tabs');
  const btn = tabs.querySelector(`.tab[data-cat="${CSS.escape(wanted)}"]`);
  if (!btn) return;
  currentTab = wanted;
  tabs.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active');
}

// "Staré signatures" always sorts last, even after ad-hoc categories that
// aren't in CAT_ORDER at all (e.g. one-off tags typed straight into the sheet).
function sortCats(keys) {
  return keys.sort((a, b) => {
    if (a === 'old_signatures') return 1;
    if (b === 'old_signatures') return -1;
    const ai = CAT_ORDER.indexOf(a);
    const bi = CAT_ORDER.indexOf(b);
    if (ai !== -1 && bi !== -1) return ai - bi;
    if (ai !== -1) return -1;
    if (bi !== -1) return 1;
    return CAT_LABELS[a].localeCompare(CAT_LABELS[b], 'cs');
  });
}

function renderTabs() {
  const cats = sortCats(Object.keys(CAT_LABELS));
  const tabs = document.getElementById('tabs');
  tabs.innerHTML = `<button class="tab active" data-cat="all">Vše</button>` +
    cats.map(c => `<button class="tab" data-cat="${c}">${CAT_LABELS[c]}</button>`).join('');
  tabs.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      currentTab = tab.dataset.cat;
      tabs.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      if (currentTab === 'all') history.replaceState(null, '', location.pathname + location.search);
      else location.hash = currentTab;
      renderList();
    });
  });
}

function normalize(str) {
  return str.toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '');
}

// ── RENDER LIST ──
function renderList() {
  const q = normalize(document.getElementById('search').value.trim());
  const container = document.getElementById('list-view');

  let filtered = recipes.filter(r => {
    const matchCat = q || currentTab === 'all' || r.category === currentTab || (r.tags || []).includes(currentTab);
    const matchQ = !q || [r.name, r.garnish, r.glass, ...r.ingredients, ...(r.tags||[])]
      .some(s => normalize(String(s)).includes(q));
    return matchCat && matchQ;
  });

  if (!filtered.length) {
    container.innerHTML = `<div class="empty">
      <svg width="40" height="40" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z"/></svg>
      <div>Žádný recept nenalezen</div>
    </div>`;
    return;
  }

  const sorted = filtered.slice().sort((a,b) => a.name.localeCompare(b.name,'cs'));

  // Pár drinků (malá kategorie) nemá smysl drobit do abecedních skupin — ty
  // se vyplatí až od ALPHA_GROUP_MIN položek výš, kdy skutečně pomůžou s orientací.
  const ALPHA_GROUP_MIN = 9;
  let tilesHtml;
  if (sorted.length < ALPHA_GROUP_MIN) {
    tilesHtml = sorted.map(recipeTile).join('');
  } else {
    const groups = {};
    sorted.forEach(r => {
      const letter = r.name[0].toUpperCase();
      if (!groups[letter]) groups[letter] = [];
      groups[letter].push(r);
    });
    tilesHtml = Object.keys(groups).sort((a,b) => a.localeCompare(b,'cs')).map(letter =>
      `<div class="alpha-group">
        <div class="alpha-label">${letter}</div>
        ${groups[letter].map(recipeTile).join('')}
      </div>`
    ).join('');
  }

  container.innerHTML = tilesHtml + (currentTab === BOBBY_CAT && !q ? bobbysGinDigestHtml() : '');
}

// Condensed training-material digest for the "Bobby's gin" category, shown
// below that tab's recipe tiles (not a separate linked page — scrolling
// down from the drinks continues straight into it).
const BOBBY_CAT = 'bobby-s-gin';
function bobbysGinDigestHtml() {
  const section = (title, body) => `
    <button type="button" class="ucebnice-toggle" onclick="toggleUcebnice(this)">
      ${title}
      <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/></svg>
    </button>
    <div class="ucebnice-body">${body}</div>`;

  return `<div class="digest-block">
    <div class="digest-eyebrow">Školení · Bobby's Gin</div>
    <div class="digest-title">East meets West</div>

    <div class="digest-callout"><b>Perfect serve:</b> Bobby's Dry Gin &amp; Tonic, hodně ledu, půlměsíček pomeranče se třemi zapíchnutými hřebíčky.</div>

    <ul class="digest-facts">
      <li><b>Schiedam Dry Gin, 42&nbsp;%</b> — citronová tráva a hřebíček, 8 botanicals, 16 dní výroby, každý botanical se destiluje zvlášť. Lehká gin-tonicová láhev.</li>
      <li><b>Jenever</b> — těžší, olejnatý, obilný. Pije se jako panák.</li>
      <li><b>Pinang Raci Gin</b> — výrazně indonéský a kořenitý, láhev pro mixologii (Negroni, Gin Fizz).</li>
      <li><b>Láhev</b> — tvar klasické holandské jenevrové láhve s cik-cak indonéským vzorem ikat.</li>
    </ul>

    ${section('Příběh: dědeček Bobby', `
      <p>Jacobus „Bobby" Alfons se narodil ve vesnici Naku na ostrově Ambon (Moluky, Indonésie). V roce 1950 odešel do Nizozemska a usadil se ve Schiedamu, městě jenevru.</p>
      <p>Místní jenever si doma dochucoval rodinnou směsí koření Pinang Raci — chuť domova, vlastně nevědomky vyráběl vlastní gin.</p>
      <p>V roce 2012 našel vnuk Sebastiaan van Bokkel u matky jednu starou dědečkovu láhev. S bratrem Davidem Blomem recept oživili s rodinnou palírnou Herman Jansen (Schiedam, pálí od 1777). Bobby's Schiedam Dry Gin šel na trh 12. února 2014. Značka je dodnes rodinná.</p>`)}

    ${section('Výroba: osm botanicals, každý zvlášť', `
      <div class="digest-cols">
        <div><div class="digest-subtitle">Evropa (West)</div><ul><li>jalovec</li><li>koriandr</li><li>fenykl</li><li>šípky</li></ul></div>
        <div><div class="digest-subtitle">Indonésie (East)</div><ul><li>citronová tráva (dominantní)</li><li>hřebíček</li><li>skořice</li><li>kubébový pepř</li></ul></div>
      </div>
      <p>Výroba trvá 16 dní, každý botanical se zpracovává a destiluje zvlášť (pot still, 300 a 600 l), pak se destiláty smíchají. Bez cukru, extraktů a aditiv, plní se na 42&nbsp;%. Master distiller destiluje, master blender ladí směs, aby chutnala pokaždé stejně.</p>
      <p><b>Chuťový profil:</b> svěží citrus a citronová tráva, pak čistý jalovec, hřejivý hřebíček a skořice, dozvuk květinový (šípky) s jemně pepřovým kousnutím (kubébový pepř).</p>`)}

    ${section("Tři lahve Bobby's", `
      <table class="digest-table">
        <thead><tr><th>Láhev</th><th>Profil</th><th>Použití</th></tr></thead>
        <tbody>
          <tr><td>Schiedam Dry Gin (42&nbsp;%)</td><td>lehký, letní, citronová tráva a hřebíček</td><td>gin &amp; tonic s pomerančem a hřebíčky</td></tr>
          <tr><td>Jenever</td><td>mladý jenever s citronovou trávou a kubébovým pepřem, obilnější a těžší</td><td>panák čistý nebo s ledem, případně s ginger ale a mátou</td></tr>
          <tr><td>Pinang Raci Gin</td><td>výrazně indonéský a kořenitý (jalovec, hřebíček, citronová tráva, kubébový pepř, bobkový list, galangal, kurkuma, zázvor)</td><td>Negroni, Gin Fizz, kreativní drinky</td></tr>
        </tbody>
      </table>`)}

    ${section('Kategorie ginu podle legislativy EU', `
      <p>„Schiedam Dry Gin" není samostatná právní kategorie, je to fantazijní název odkazující na Schiedam (podobně jako „Mediterranean Gin" u Gin Mare).</p>
      <table class="digest-table">
        <thead><tr><th>Kategorie</th><th>Jak se vyrábí</th><th>Příklad</th></tr></thead>
        <tbody>
          <tr><td>Gin</td><td>Neutrální líh ochucený jalovcem a aromaty i zastudena, bez nutné redestilace. Smí se dobarvit/dochutit. Min. 37,5&nbsp;%.</td><td>levné giny bez destilace</td></tr>
          <tr><td>Distilled gin</td><td>Botanicals se redestilují s lihem, po destilaci smí přibýt další aroma, sladidlo, barvivo.</td><td>Hendrick's, šafránový gin, Old Tom</td></tr>
          <tr><td>London (Dry) Gin</td><td>Všechna aromata jdou do destilace, pak jen voda a líh, max. 0,1&nbsp;g cukru/l.</td><td>Tanqueray, Beefeater</td></tr>
        </tbody>
      </table>
      <p>„London" je výrobní metoda, ne místo. Bobby's nepíše London Dry, protože vzniká smícháním oddělených destilátů (ne jedním společným), proto volí „Dry Gin" s odkazem na místo.</p>`)}

    ${section('Jenever: předchůdce ginu', `
      <p>Jalovcová pálenka z Nizozemí a Flander (název z franc. <i>genièvre</i>, jalovec). Základ je moutwijn — sladová pálenka ze žita, kukuřice a ječmene. Od konce 19. století se míchá s neutrálním lihem (lehčí styl). Chráněné označení — jen Nizozemsko, Belgie a kousky Francie/Německa.</p>
      <table class="digest-table">
        <thead><tr><th>Kategorie</th><th>Moutwijn</th><th>Cukr</th></tr></thead>
        <tbody>
          <tr><td>Jonge (mladý styl)</td><td>max. 15&nbsp;%</td><td>max. 10&nbsp;g/l</td></tr>
          <tr><td>Oude (starý styl, ne věk)</td><td>min. 15&nbsp;%</td><td>max. 20&nbsp;g/l</td></tr>
          <tr><td>Korenwijn</td><td>min. 51&nbsp;%</td><td>max. 20&nbsp;g/l</td></tr>
        </tbody>
      </table>
      <p><b>Kopstootje:</b> malá sklenička (tulipánek) po okraj + pivo vedle. První lok se upíjí ze sklenky na baru bez zvednutí, pak se zapije pivem.</p>`)}

    ${section('Gin: historie v kostce', `
      <ul>
        <li><b>16. století:</b> jalovcové „léčivé" destiláty v Nizozemí a Flandrech.</li>
        <li><b>18.–19. století, Schiedam:</b> stovky palíren, nejvyšší větrné mlýny na mletí obilí.</li>
        <li><b>1688:</b> Vilém III. Oranžský na anglickém trůnu — jenever se v Anglii stává módou.</li>
        <li><b>Gin Craze (~1720–1751):</b> levný gin zaplavil Londýn, zkrotily to Gin Acts.</li>
        <li><b>~1830:</b> Coffeyho kolonový destilátor → čistý neutrální líh → vzniká London Dry.</li>
        <li><b>Tonic:</b> chinin proti malárii v Britské Indii → gin &amp; tonic.</li>
        <li><b>Styly:</b> London Dry, distilled gin, Old Tom (sladší), Plymouth, Navy Strength (~57&nbsp;%), New Western/Contemporary (Bobby's, Hendrick's, Gin Mare). Sloe gin je likér, ne gin.</li>
      </ul>`)}

    ${section('Tipy k prodeji', `
      <ul>
        <li><b>Bobby's G&amp;T:</b> hodně ledu, půlměsíček pomeranče se třemi hřebíčky. Prodávej příběhem — dědeček z Ambonu, Schiedam, 16 dní výroby, East meets West.</li>
        <li><b>Pinang Raci:</b> Negroni, Gin Fizz, experimenty.</li>
        <li><b>Jenever:</b> panák čistý nebo s ledem, případně „po holandsku" s pivem.</li>
        <li><b>Doporučování ginu:</b> klasický jalovec (Tanqueray), citrus (Flor de Sevilla), květiny (G'Vine), koření a Asie (Bobby's, Sông Cái), lokální (Landcraft, Jane), Středomoří (Gin Mare), sladší (Hayman's Old Tom).</li>
        <li><b>Dinner pairing:</b> Baba Ganoush &amp; Halloumi (pomerančový med s hřebíčkem) ladí s perfect serve G&amp;T — nabízej spolu.</li>
      </ul>`)}
  </div>`;
}

// Nealko badge shown alongside the primary category badge, so a recipe stays
// in its home tab (Signatures AKTUAL, World classics, ...) but is still
// visibly flagged as non-alcoholic.
function nealkoBadge(r) {
  if (!(r.tags || []).includes('nealko') || r.category === 'nealko') return '';
  return `<span class="cat-badge cat-nealko">${CAT_LABELS.nealko || 'Nealko'}</span>`;
}

// A native <details> tile (same pattern as manual.html's Koktejly grid): no
// JS needed to open/close, and an open tile spans the full grid row via
// .recipe-tile[open] in style.css.
function recipeTile(r) {
  const hasUcebnice = r.description || r.history;
  return `<details class="recipe-tile">
    <summary>
      <div class="tile-name">${r.name}<span class="cat-badge cat-${r.category}">${CAT_LABELS[r.category]}</span>${nealkoBadge(r)}</div>
      <div class="tile-meta">${r.glass} · ${r.method}</div>
      <div class="tile-ingredients">${(r.ingredients || []).join(', ')}</div>
    </summary>
    <div class="tile-body">
      <div class="detail-meta-row">
        <div class="detail-meta-item"><span>Sklenice</span>${r.glass}</div>
        <div class="detail-meta-item"><span>Metoda</span>${r.method}</div>
        <div class="detail-meta-item"><span>Garnish</span>${r.garnish}</div>
      </div>

      <div class="detail-section">
        <div class="detail-section-title">Složení</div>
        <ul class="ingredient-list">
          ${r.ingredients.map(i => `<li>${i}</li>`).join('')}
        </ul>
      </div>

      <div class="detail-section">
        <div class="detail-section-title">Příprava</div>
        <div class="method-text">${r.method}</div>
      </div>

      ${hasUcebnice ? `
      <div class="detail-section">
        <div class="detail-section-title">Učebnice</div>
        <button type="button" class="ucebnice-toggle" onclick="toggleUcebnice(this)">
          Popis & Historie
          <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/></svg>
        </button>
        <div class="ucebnice-body">
          ${r.description ? `<div class="ucebnice-subtitle">Popis</div><p>${r.description}</p>` : ''}
          ${r.history ? `<div class="ucebnice-subtitle">Historie</div><p>${r.history}</p>` : ''}
        </div>
      </div>` : ''}
    </div>
  </details>`;
}

function toggleUcebnice(btn) {
  btn.classList.toggle('open');
  btn.nextElementSibling.classList.toggle('open');
}

// ── BOTTLES ──
function renderBottles() {
  const q = normalize(document.getElementById('search').value.trim());
  const container = document.getElementById('bottles-view');

  const CAT_BOTTLE_LABELS = {
    gin: 'Gin', rum: 'Rum', whisky: 'Whisky', tequila: 'Tequila',
    mezcal: 'Mezcal', vodka: 'Vodka', vermut: 'Vermut', cognac: 'Cognac',
    calvados: 'Calvados', armagnac: 'Armagnac', grappa: 'Grappa',
    pisco: 'Pisco', cachaca: 'Cachaça', absint: 'Absint',
    ovocny_destilat: 'Ovocný destilát', slivovice: 'Slivovice',
    borovicka: 'Borovička', likér: 'Likér', aperitiv: 'Aperitiv',
    port: 'Port', sherry: 'Sherry', brandy: 'Brandy',
    raicilla: 'Raicilla', tsipouro: 'Tsipouro',
    bezalkoholovy_destilat: 'Bezalkoholový destilát', other: 'Ostatní',
  };

  let filtered = bottles.filter(b => {
    if (!q) return true;
    return [b.nazev, b.kategorie, b.zeme_puvodu, b.region, b.chutovy_profil, b.pribeh]
      .some(s => normalize(String(s||'')).includes(q));
  });

  if (!filtered.length) {
    container.innerHTML = `<div class="empty">
      <svg width="40" height="40" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z"/></svg>
      <div>Žádná lahev nenalezena</div>
    </div>`;
    return;
  }

  // Skupiny podle kategorie
  const groups = {};
  filtered.sort((a,b)=>a.nazev.localeCompare(b.nazev,'cs')).forEach(b => {
    const cat = b.kategorie || 'other';
    if (!groups[cat]) groups[cat] = [];
    groups[cat].push(b);
  });

  container.innerHTML = Object.keys(groups).sort((a,b) => {
    const order = ['gin','rum','whisky','tequila','mezcal','vodka','vermut','cognac','calvados','armagnac'];
    const ai = order.indexOf(a), bi = order.indexOf(b);
    if (ai !== -1 && bi !== -1) return ai - bi;
    if (ai !== -1) return -1;
    if (bi !== -1) return 1;
    return a.localeCompare(b, 'cs');
  }).map(cat => `
    <div class="alpha-group">
      <div class="alpha-label">${CAT_BOTTLE_LABELS[cat] || cat}</div>
      ${groups[cat].map(b => `
        <div class="bottle-card" onclick="toggleBottle(this)">
          <div class="bottle-card-header">
            <div>
              <div class="bottle-card-name">${b.nazev}</div>
              <div class="bottle-card-cat">${[b.zeme_puvodu, b.region].filter(Boolean).join(' · ')}</div>
            </div>
            <div class="bottle-card-abv">${b.alkohol_procent}%</div>
          </div>
          <div class="bottle-body">
            <div class="bottle-field">
              <div class="bottle-field-label">Chuťový profil</div>
              <div class="bottle-field-value">${b.chutovy_profil || ''}</div>
            </div>
            <div class="bottle-field">
              <div class="bottle-field-label">O lahvi</div>
              <div class="bottle-field-value">${b.pribeh || ''}</div>
            </div>
            ${b.serve_tip ? `<div class="bottle-tip">🍹 ${b.serve_tip}</div>` : ''}
          </div>
        </div>`).join('')}
    </div>`).join('');
}

function toggleBottle(card) {
  const body = card.querySelector('.bottle-body');
  body.classList.toggle('open');
  card.style.borderColor = body.classList.contains('open') ? 'var(--accent)' : '';
}

// ── SETUP (ingredient overview) ──
function normalizeIngredient(s) {
  let r = String(s || '');
  // leading numeric amount + standard unit
  r = r.replace(/^\d+[\d,\.]*\s*(cl|ml|dc|dl|dsh|dash|ks|d)\b\s*/i, '');
  // leading numeric amount + Czech/EN quantity word
  r = r.replace(/^\d+[\d,\.]*\s*(kapky|kapek|kapka|st[rř]iky|st[rř]ik|drops?)\b\s*(of\s+)?/i, '');
  // leading slovní množství / akce (i samostatně bez následujícího slova)
  r = r.replace(/^(top(\s+up)?|z[áa]st[rř]iky?|couple\s+drops?\s+of|p[áa]r\s+kapek|n[ěe]kolik\s+kapek|dol[íi]t|dolejt|spousta|trochu|trochou)\b\s*/i, '');
  // trailing "na dolití / na dolit / na dolejt"
  r = r.replace(/\s+na\s+(dol[íi]t|dolejt)[íi]?\s*$/i, '');
  // cleanup
  return r.replace(/[.,;:]+$/, '').replace(/\s+/g, ' ').trim();
}

function ingredientKey(s) {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
}

function aggregateIngredients(list) {
  const map = new Map();
  list.forEach(r => {
    (r.ingredients || []).forEach(raw => {
      const display = normalizeIngredient(raw);
      if (!display || display.length < 2) return;
      const key = ingredientKey(display);
      if (!map.has(key)) map.set(key, { display, drinks: new Set() });
      map.get(key).drinks.add(r.name);
    });
  });
  return Array.from(map.values())
    .map(e => ({ display: e.display, count: e.drinks.size, drinks: Array.from(e.drinks).sort((a,b)=>a.localeCompare(b,'cs')) }))
    .sort((a, b) => a.display.localeCompare(b.display, 'cs'));
}

function renderSetup() {
  const container = document.getElementById('setup-view');
  const q = normalize(document.getElementById('search').value.trim());

  const cats = sortCats(Object.keys(CAT_LABELS));

  const chips = cats.map(c => `
    <button class="setup-chip${setupSelectedCats.has(c) ? ' active' : ''}" data-cat="${c}">
      ${CAT_LABELS[c]}
    </button>`).join('');

  const filtered = recipes.filter(r => setupSelectedCats.has(r.category));
  let ingredients = aggregateIngredients(filtered);
  if (q) ingredients = ingredients.filter(i => normalize(i.display).includes(q));

  const itemsHtml = ingredients.map(ing => {
    const key = ingredientKey(ing.display);
    const checked = setupChecked.has(key);
    const drinksHtml = ing.drinks.map(d => `<div class="setup-drink">${d}</div>`).join('');
    return `
      <div class="setup-item${checked ? ' checked' : ''}" data-key="${key}">
        <div class="setup-item-row">
          <div class="setup-half-check">
            <span class="setup-check${checked ? ' on' : ''}"></span>
            <span class="setup-name">${ing.display}</span>
          </div>
          <div class="setup-half-expand">
            <span class="setup-count">${ing.count}</span>
            <svg class="setup-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7"/></svg>
          </div>
        </div>
        <div class="setup-drinks">${drinksHtml}</div>
      </div>`;
  }).join('');

  const doneCount = ingredients.filter(i => setupChecked.has(ingredientKey(i.display))).length;

  const body = filtered.length === 0
    ? '<div class="empty"><div>Žádná vybraná kategorie</div></div>'
    : ingredients.length === 0
      ? '<div class="empty"><div>Žádná ingredience nenalezena</div></div>'
      : `
        <div class="setup-summary">
          <span>${doneCount}/${ingredients.length} ingrediencí · ${filtered.length} drinků</span>
          <button class="setup-reset" type="button">Reset</button>
        </div>
        <div class="setup-grid">${itemsHtml}</div>`;

  container.innerHTML = `
    <div class="setup-filter">${chips}</div>
    ${body}
  `;

  container.querySelectorAll('.setup-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const cat = chip.dataset.cat;
      if (setupSelectedCats.has(cat)) setupSelectedCats.delete(cat);
      else setupSelectedCats.add(cat);
      renderSetup();
    });
  });

  const updateSummary = () => {
    const summarySpan = container.querySelector('.setup-summary span');
    if (summarySpan) {
      const done = container.querySelectorAll('.setup-item.checked').length;
      summarySpan.textContent = `${done}/${ingredients.length} ingrediencí · ${filtered.length} drinků`;
    }
  };

  container.querySelectorAll('.setup-half-check').forEach(half => {
    half.addEventListener('click', () => {
      const item = half.closest('.setup-item');
      const key = item.dataset.key;
      const isOn = setupChecked.has(key);
      if (isOn) setupChecked.delete(key);
      else setupChecked.add(key);
      item.classList.toggle('checked', !isOn);
      half.querySelector('.setup-check').classList.toggle('on', !isOn);
      saveSetupChecked(setupChecked);
      updateSummary();
    });
  });

  container.querySelectorAll('.setup-half-expand').forEach(half => {
    half.addEventListener('click', () => {
      half.closest('.setup-item').classList.toggle('open');
    });
  });

  const resetBtn = container.querySelector('.setup-reset');
  if (resetBtn) resetBtn.addEventListener('click', () => {
    setupChecked = new Set();
    saveSetupChecked(setupChecked);
    renderSetup();
  });
}

// ── KONCEPTY (shared drink-concept drafting, backed by /api/concepts + KV) ──
let concepts = null;
let conceptsStage = 'years'; // years | categories | drinks | drink-form
let currentYearId = null, currentCategoryId = null, editingDrinkId = null;
let conceptDraft = null;
let conceptCategoryDraft = null, editingCategoryId = null, conceptsCategoryFormOpen = false;
let conceptsCsvOpen = false;
let conceptsPushMsg = '';
let conceptsDefaultApplied = false;

const PREP_TAGS = ['Shake', 'Hard shake', 'Stir', 'Build', 'Double strain', 'Rolling', 'Ice block'];
const RECOMMENDED_GROUPS = ['Spirity', 'Pivo', 'Vína', 'Cidery', 'Mošty', 'Nealko z nápojáku'];
const COMP_UNITS = ['cl', 'ml', 'ks', 'dash', 'kapky', 'lžíce', 'g'];

function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
function escAttr(s) { return esc(s).replace(/"/g, '&quot;'); }
function genId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

async function loadConcepts() {
  try {
    const res = await fetch('/api/concepts');
    concepts = await res.json();
  } catch {
    concepts = { years: [] };
  }
}

// Re-fetches the latest shared state and replays `mutate` on top of it right
// before writing back, instead of PUTting the (possibly stale) in-memory
// `concepts` — otherwise two people in the Koncepty tab at once silently
// clobber each other's saves (last PUT wins, whole-blob overwrite). Callers
// also apply `mutate` to the local `concepts` immediately for a snappy UI;
// this pass is what makes the save itself durable against concurrent edits.
async function saveConcepts(mutate) {
  try {
    const res = await fetch('/api/concepts');
    const latest = await res.json();
    if (mutate) mutate(latest);
    concepts = latest;
    await fetch('/api/concepts', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(concepts),
    });
  } catch {
    alert('Nepodařilo se uložit na server – zkontroluj připojení a zkus to znovu.');
  }
}

function findYear(id) { return concepts.years.find(y => y.id === id); }
function findCategory(yearId, catId) {
  const y = findYear(yearId);
  return y && y.categories.find(c => c.id === catId);
}
function findDrink(yearId, catId, drinkId) {
  const c = findCategory(yearId, catId);
  return c && c.drinks.find(d => d.id === drinkId);
}

function collectGlasses() { return Array.from(new Set(recipes.map(r => r.glass).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'cs')); }
function collectGarnishes() { return Array.from(new Set(recipes.map(r => r.garnish).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'cs')); }
function collectIngredientSuggestions() {
  const fromRecipes = recipes.flatMap(r => (r.ingredients || []).map(normalizeIngredient));
  const fromBottles = bottles.map(b => b.nazev);
  return Array.from(new Set([...fromRecipes, ...fromBottles].filter(Boolean))).sort((a, b) => a.localeCompare(b, 'cs'));
}
function collectAuthors() {
  const set = new Set();
  (concepts?.years || []).forEach(y => (y.categories || []).forEach(c => (c.drinks || []).forEach(d => { if (d.author) set.add(d.author); })));
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'cs'));
}

function formatDeadline(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  const now = new Date(); now.setHours(0, 0, 0, 0);
  const diffDays = Math.round((d - now) / 86400000);
  const label = d.toLocaleDateString('cs-CZ', { day: 'numeric', month: 'numeric', year: 'numeric' });
  let rel = ' (po termínu)';
  if (diffDays === 0) rel = ' (dnes)';
  else if (diffDays === 1) rel = ' (zítra)';
  else if (diffDays > 1) rel = ` (za ${diffDays} dní)`;
  return `${label}${rel}`;
}

function emptyCategory() {
  return { id: genId(), name: '', targetCount: 4, deadline: '', briefing: '', recommendedIngredients: [], drinks: [] };
}
function emptyCompRow() { return { ingredient: '', amount: '', unit: 'cl' }; }
function emptyDrink() {
  return {
    id: genId(), name: '', nameEn: '', author: '', status: 'koncept',
    composition: [emptyCompRow()], glass: '', method: '', garnish: '', preps: '', allergens: '',
    // Lístek/export fields (Export drinků spec, 2026-12-30) — filled by the
    // drink's author here in Koncepty, not retrofitted onto already-synced
    // Sheet drinks (those just show up as "missing" in the Export tab).
    tasteProfile: '', tasteProfileEn: '', menuDescription: '', menuDescriptionEn: '',
    price: '', menuSection: '', volume: '', validFrom: '', validTo: '',
    pushedToSheet: false, createdAt: Date.now(),
  };
}
function compRowFilled(row) { return row && row.ingredient && row.ingredient.trim(); }
function compRowText(row) {
  if (!compRowFilled(row)) return '';
  const amount = (row.amount || '').trim();
  return [amount, amount ? row.unit : '', row.ingredient.trim()].filter(Boolean).join(' ');
}

function csvField(v) {
  v = String(v ?? '');
  return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
}
function csvFieldsRow(fields) { return fields.map(csvField).join(','); }

// Shared row shape for both the "copy as CSV" export and the direct push
// into the Google Sheet — same column order as csv/signatures.csv.
function drinkRow(d, category) {
  const composition = d.composition.map(compRowText).filter(Boolean).join(', ');
  const note = [d.author ? `Autor: ${d.author}` : '', d.preps, d.allergens ? `Alergeny: ${d.allergens}` : ''].filter(Boolean).join('. ');
  return ['', d.name, d.glass, d.method, composition, d.garnish, note, '', category.name, '', ''];
}
function categoryRows(category, drinks) {
  return drinks.map(d => drinkRow(d, category));
}
function categoryCsv(category, drinks) {
  const header = ',Název,Sklo,Postup,Složení,Garnýž,Poznámka autora,Trvanlivost,Kategorie,,';
  return [header, ...categoryRows(category, drinks).map(csvFieldsRow)].join('\n');
}

// Finds the single soonest deadline across every year/category so it can be
// surfaced everywhere in Koncepty — urgency shouldn't depend on having
// drilled into the right year first.
// Upcoming deadlines take priority over overdue ones — an overdue category
// would otherwise permanently win "nearest" (its diffDays only gets more
// negative) and bury anything actually coming up, like the 1.11. switch.
function nearestDeadline() {
  let bestUpcoming = null, bestOverdue = null;
  concepts.years.forEach(y => (y.categories || []).forEach(c => {
    if (!c.deadline) return;
    const d = new Date(c.deadline + 'T00:00:00');
    const now = new Date(); now.setHours(0, 0, 0, 0);
    const diffDays = Math.round((d - now) / 86400000);
    const entry = { year: y, category: c, diffDays };
    if (diffDays >= 0) { if (!bestUpcoming || diffDays < bestUpcoming.diffDays) bestUpcoming = entry; }
    else { if (!bestOverdue || diffDays > bestOverdue.diffDays) bestOverdue = entry; }
  }));
  return bestUpcoming || bestOverdue;
}

// Red dot on the bottom-nav "Koncepty" icon, visible from any tab —
// same "upcoming only, not overdue" rule as the in-page banner (overdue
// deadlines are deliberately muted there, see nearestDeadline() above).
function updateConceptsNavBadge() {
  const btn = document.querySelector('.nav-btn[data-view="koncepty"]');
  if (!btn || !concepts) return;
  const info = nearestDeadline();
  btn.classList.toggle('has-alert', !!info && info.diffDays >= 0);
}

function deadlineBannerHtml() {
  const info = nearestDeadline();
  if (!info) return '';
  const { diffDays, category } = info;
  const overdue = diffDays < 0;
  const urgent = diffDays === 0 || diffDays === 1;
  const label = overdue ? `Po termínu (${Math.abs(diffDays)} dní)`
    : diffDays === 0 ? 'Deadline dnes'
    : diffDays === 1 ? 'Deadline zítra'
    : `${diffDays} dní do deadline`;
  return `<div class="concept-deadline-banner${urgent ? ' urgent' : ''}${overdue ? ' overdue' : ''}" data-year="${escAttr(info.year.id)}" data-cat="${escAttr(category.id)}">
    <span class="concept-deadline-count">${label}</span>
    <span class="concept-deadline-name">${esc(category.name)}</span>
  </div>`;
}

function renderConcepts() {
  const container = document.getElementById('concepts-view');
  if (!concepts) {
    container.innerHTML = '<div class="empty"><div>Načítám…</div></div>';
    loadConcepts().then(renderConcepts);
    return;
  }
  if (!conceptsDefaultApplied) {
    conceptsDefaultApplied = true;
    const thisYear = String(new Date().getFullYear());
    if (findYear(thisYear)) {
      currentYearId = thisYear;
      conceptsStage = 'categories';
    }
  }
  if (conceptsStage === 'years') renderConceptYears(container);
  else if (conceptsStage === 'categories') renderConceptCategories(container);
  else if (conceptsStage === 'drinks') renderConceptDrinks(container);
  else if (conceptsStage === 'drink-form') renderConceptDrinkForm(container);
  else if (conceptsStage === 'export') return renderExport(container);

  updateConceptsNavBadge();
  const banner = deadlineBannerHtml();
  if (banner) {
    container.insertAdjacentHTML('afterbegin', banner);
    container.querySelector('.concept-deadline-banner').addEventListener('click', function () {
      currentYearId = this.dataset.year;
      currentCategoryId = this.dataset.cat;
      conceptsStage = 'drinks';
      renderConcepts();
    });
  }
}

function renderConceptYears(container) {
  const years = concepts.years.slice().sort((a, b) => b.id.localeCompare(a.id, 'cs', { numeric: true }));
  container.innerHTML = `
    <div class="concept-heading"><h2>Koncepty drinků</h2>
      <button class="concept-btn" id="cy-export">Export drinků</button>
    </div>
    <div class="concept-grid" id="concept-years-grid">
      ${years.map(y => {
        const catCount = y.categories.length;
        const drinkCount = y.categories.reduce((n, c) => n + c.drinks.length, 0);
        return `<div class="concept-card" data-year="${escAttr(y.id)}">
          <div class="concept-card-title">${esc(y.id)}</div>
          <div class="concept-card-sub">${catCount} kategorií · ${drinkCount} drinků</div>
        </div>`;
      }).join('') || '<div class="empty"><div>Zatím žádný rok. Přidej ho dole.</div></div>'}
    </div>
    <div class="concept-add-row">
      <input id="new-year-input" type="text" placeholder="Nový rok, např. 2027">
      <button class="concept-btn" id="add-year-btn">+ Přidat rok</button>
    </div>
    <div class="concept-form-error" id="year-error" hidden></div>
  `;
  container.querySelectorAll('[data-year]').forEach(el => {
    el.addEventListener('click', () => {
      currentYearId = el.dataset.year;
      conceptsStage = 'categories';
      renderConcepts();
    });
  });
  container.querySelector('#cy-export').addEventListener('click', () => {
    conceptsStage = 'export';
    renderConcepts();
  });
  container.querySelector('#add-year-btn').addEventListener('click', () => {
    const input = container.querySelector('#new-year-input');
    const errorEl = container.querySelector('#year-error');
    errorEl.hidden = true;
    const val = input.value.trim();
    if (!val) return;
    if (concepts.years.some(y => y.id === val)) { errorEl.textContent = 'Tenhle rok už existuje.'; errorEl.hidden = false; return; }
    const addYear = c => { if (!c.years.some(y => y.id === val)) c.years.push({ id: val, categories: [] }); };
    addYear(concepts);
    saveConcepts(addYear).then(renderConcepts);
    renderConcepts();
  });
}

function categoryFormHtml(draft) {
  return `
    <div class="concept-form">
      <label>Název kategorie<input id="ccf-name" type="text" value="${escAttr(draft.name)}" placeholder="např. Silvestr 26/27"></label>
      <label>Počet drinků (cíl)<input id="ccf-target" type="number" min="1" value="${draft.targetCount}"></label>
      <label>Deadline<input id="ccf-deadline" type="date" value="${escAttr(draft.deadline)}"></label>
      <div class="concept-field-label">Zadání pro barmany</div>
      <textarea id="ccf-briefing" rows="3" placeholder="Popiš brief kategorie…">${esc(draft.briefing)}</textarea>
      <div class="concept-field-label">Doporučené suroviny</div>
      <div class="concept-tag-row">${RECOMMENDED_GROUPS.map(g => `<button type="button" class="concept-tag" data-add-group="${escAttr(g)}">${g}</button>`).join('')}</div>
      <input id="ccf-ingredient-input" type="text" placeholder="Přidej surovinu a stiskni Enter">
      <div class="concept-chips" id="ccf-chips">${draft.recommendedIngredients.map((ing, i) => `<span class="concept-chip">${esc(ing)}<button type="button" class="concept-chip-remove" data-i="${i}">×</button></span>`).join('')}</div>
      <div class="concept-form-error" id="ccf-error" hidden></div>
      <div class="concept-form-actions">
        <button type="button" class="concept-btn concept-save" id="ccf-save">Uložit kategorii</button>
        <button type="button" class="concept-btn concept-cancel" id="ccf-cancel">Zrušit</button>
        ${editingCategoryId && draft.drinks.length === 0 ? '<button type="button" class="concept-btn concept-delete" id="ccf-delete">Smazat kategorii</button>' : ''}
      </div>
    </div>`;
}

function bindCategoryForm(container, onSaved) {
  const draft = conceptCategoryDraft;
  container.querySelectorAll('[data-add-group]').forEach(btn => {
    btn.addEventListener('click', () => {
      const g = btn.dataset.addGroup;
      if (!draft.recommendedIngredients.includes(g)) draft.recommendedIngredients.push(g);
      renderConcepts();
    });
  });
  container.querySelector('#ccf-ingredient-input').addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const val = e.target.value.trim();
    if (!val) return;
    draft.recommendedIngredients.push(val);
    renderConcepts();
  });
  container.querySelectorAll('.concept-chip-remove').forEach(btn => {
    btn.addEventListener('click', () => {
      draft.recommendedIngredients.splice(Number(btn.dataset.i), 1);
      renderConcepts();
    });
  });
  container.querySelector('#ccf-cancel').addEventListener('click', () => {
    conceptsCategoryFormOpen = false;
    conceptCategoryDraft = null;
    editingCategoryId = null;
    renderConcepts();
  });
  const delBtn = container.querySelector('#ccf-delete');
  if (delBtn) delBtn.addEventListener('click', () => {
    if (!confirm('Smazat tuhle kategorii?')) return;
    const yearId = currentYearId, catId = editingCategoryId;
    const removeCat = c => { const y = c.years.find(y => y.id === yearId); if (y) y.categories = y.categories.filter(cat => cat.id !== catId); };
    removeCat(concepts);
    conceptsCategoryFormOpen = false;
    conceptCategoryDraft = null;
    editingCategoryId = null;
    saveConcepts(removeCat).then(onSaved);
    onSaved();
  });
  container.querySelector('#ccf-save').addEventListener('click', () => {
    draft.name = container.querySelector('#ccf-name').value.trim();
    draft.targetCount = Math.max(1, Number(container.querySelector('#ccf-target').value) || 1);
    draft.deadline = container.querySelector('#ccf-deadline').value;
    draft.briefing = container.querySelector('#ccf-briefing').value;
    if (!draft.name) {
      const errorEl = container.querySelector('#ccf-error');
      errorEl.textContent = 'Vyplň název kategorie.';
      errorEl.hidden = false;
      return;
    }
    const yearId = currentYearId, catId = editingCategoryId;
    const draftCopy = JSON.parse(JSON.stringify(draft));
    const applyCat = c => {
      const y = c.years.find(y => y.id === yearId);
      if (!y) return;
      const idx = catId ? y.categories.findIndex(cat => cat.id === catId) : -1;
      if (idx !== -1) y.categories[idx] = { ...y.categories[idx], ...draftCopy };
      else if (!y.categories.some(cat => cat.id === draftCopy.id)) y.categories.push(draftCopy);
    };
    applyCat(concepts);
    conceptsCategoryFormOpen = false;
    conceptCategoryDraft = null;
    editingCategoryId = null;
    saveConcepts(applyCat).then(onSaved);
    onSaved();
  });
}

function renderConceptCategories(container) {
  const year = findYear(currentYearId);
  if (!year) { conceptsStage = 'years'; return renderConcepts(); }
  const cats = year.categories;
  container.innerHTML = `
    <button class="back-btn" id="cc-back">← Zpět</button>
    <div class="concept-heading"><h2>Kategorie ${esc(year.id)}</h2>
      <button class="concept-btn concept-btn-primary" id="cc-new">+ Nová kategorie</button>
    </div>
    ${conceptsCategoryFormOpen ? categoryFormHtml(conceptCategoryDraft) : ''}
    <div class="concept-grid">
      ${cats.map(c => {
        const ready = c.drinks.filter(d => d.status === 'ready').length;
        const konceptCount = c.drinks.length - ready;
        const pct = c.targetCount > 0 ? Math.min(100, Math.round(ready / c.targetCount * 100)) : 0;
        return `<div class="concept-card" data-cat="${escAttr(c.id)}">
          <button type="button" class="concept-card-delete" data-del="${escAttr(c.id)}" ${c.drinks.length ? 'disabled title="Smazat jde jen prázdná kategorie"' : ''}>×</button>
          <div class="concept-card-title">${esc(c.name)}</div>
          <div class="concept-card-sub">${ready} z ${c.targetCount} drinky</div>
          <div class="concept-progress-bar"><div class="concept-progress-fill" style="width:${pct}%"></div></div>
          <div class="concept-card-sub">${ready} Ready · ${konceptCount} konceptů</div>
          ${c.deadline ? `<div class="concept-card-deadline">Deadline: ${formatDeadline(c.deadline)}</div>` : ''}
        </div>`;
      }).join('') || '<div class="empty"><div>Zatím žádná kategorie.</div></div>'}
    </div>
  `;
  container.querySelector('#cc-back').addEventListener('click', () => {
    conceptsStage = 'years';
    conceptsCategoryFormOpen = false;
    renderConcepts();
  });
  container.querySelector('#cc-new').addEventListener('click', () => {
    conceptCategoryDraft = emptyCategory();
    editingCategoryId = null;
    conceptsCategoryFormOpen = true;
    renderConcepts();
  });
  if (conceptsCategoryFormOpen) bindCategoryForm(container, renderConcepts);
  container.querySelectorAll('[data-cat]').forEach(el => {
    el.addEventListener('click', e => {
      if (e.target.closest('[data-del]')) return;
      currentCategoryId = el.dataset.cat;
      conceptsStage = 'drinks';
      renderConcepts();
    });
  });
  container.querySelectorAll('[data-del]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      if (btn.disabled) return;
      if (!confirm('Smazat tuhle kategorii?')) return;
      const yearId = currentYearId, catId = btn.dataset.del;
      const removeCat = c => { const y = c.years.find(y => y.id === yearId); if (y) y.categories = y.categories.filter(cat => cat.id !== catId); };
      removeCat(concepts);
      saveConcepts(removeCat).then(renderConcepts);
      renderConcepts();
    });
  });
}

function renderConceptDrinks(container) {
  const category = findCategory(currentYearId, currentCategoryId);
  if (!category) { conceptsStage = 'categories'; return renderConcepts(); }
  const readyDrinks = category.drinks.filter(d => d.status === 'ready');
  const unpushed = readyDrinks.filter(d => !d.pushedToSheet);
  container.innerHTML = `
    <button class="back-btn" id="cd-back">← Zpět</button>
    <div class="concept-heading"><h2>${esc(category.name)}</h2>
      <button class="concept-btn concept-btn-primary" id="cd-new-drink">+ Nový drink</button>
    </div>
    <div class="concept-card-sub">${readyDrinks.length} z ${category.targetCount} drinky${category.deadline ? ' · Deadline: ' + formatDeadline(category.deadline) : ''}</div>
    ${category.briefing ? `<div class="concept-briefing">${esc(category.briefing)}</div>` : ''}
    ${category.recommendedIngredients.length ? `<div class="concept-chips">${category.recommendedIngredients.map(i => `<span class="concept-chip">${esc(i)}</span>`).join('')}</div>` : ''}
    <div class="concept-form-actions" style="margin:12px 0">
      <button type="button" class="concept-btn" id="cd-edit-cat">Upravit kategorii</button>
      <button type="button" class="concept-btn" id="cd-export">Export CSV (Ready)</button>
      <button type="button" class="concept-btn concept-btn-primary" id="cd-push" ${unpushed.length ? '' : 'disabled'}>Nahrát do Sheetu${unpushed.length ? ` (${unpushed.length})` : ''}</button>
      <button type="button" class="concept-btn" id="cd-sync">Synchronizovat teď</button>
    </div>
    <p class="concept-card-sub" id="cd-push-msg">${esc(conceptsPushMsg)}</p>
    ${conceptsCsvOpen ? `<textarea class="concept-csv-out" readonly>${esc(categoryCsv(category, readyDrinks))}</textarea>
      <div class="concept-form-actions" style="margin-top:8px"><button type="button" class="concept-btn" id="cd-csv-copy">Zkopírovat</button></div>` : ''}
    ${category.drinks.map(d => `
      <div class="concept-drink-card" data-drink="${escAttr(d.id)}">
        <button type="button" class="concept-drink-remove" data-del-drink="${escAttr(d.id)}">×</button>
        <div class="concept-drink-name">${esc(d.name) || '(bez názvu)'}${d.nameEn ? ` <span class="concept-drink-name-en">/ ${esc(d.nameEn)}</span>` : ''}<span class="concept-badge concept-badge-${d.status}">${d.status === 'ready' ? 'Ready' : 'Koncept'}</span>${d.pushedToSheet ? '<span class="concept-badge concept-badge-pushed">✓ v Sheetu</span>' : ''}</div>
        <div class="concept-drink-meta">${[d.author, d.glass, d.method, d.tasteProfile].filter(Boolean).join(' · ')}</div>
        <div class="concept-drink-comp">${esc(d.composition.map(compRowText).filter(Boolean).join(', '))}</div>
      </div>`).join('') || '<div class="empty"><div>Zatím žádný drink v téhle kategorii.</div></div>'}
  `;
  container.querySelector('#cd-back').addEventListener('click', () => {
    conceptsStage = 'categories';
    conceptsCsvOpen = false;
    conceptsPushMsg = '';
    renderConcepts();
  });
  container.querySelector('#cd-new-drink').addEventListener('click', () => {
    editingDrinkId = null;
    conceptDraft = emptyDrink();
    conceptsStage = 'drink-form';
    renderConcepts();
  });
  container.querySelector('#cd-edit-cat').addEventListener('click', () => {
    conceptCategoryDraft = JSON.parse(JSON.stringify(category));
    editingCategoryId = category.id;
    conceptsCategoryFormOpen = true;
    conceptsStage = 'categories';
    renderConcepts();
  });
  container.querySelector('#cd-export').addEventListener('click', () => {
    conceptsCsvOpen = !conceptsCsvOpen;
    renderConcepts();
  });
  const copyBtn = container.querySelector('#cd-csv-copy');
  if (copyBtn) copyBtn.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(categoryCsv(category, readyDrinks)); copyBtn.textContent = 'Zkopírováno ✓'; }
    catch { alert('Nepodařilo se zkopírovat, označ text ručně.'); }
  });
  const pushBtn = container.querySelector('#cd-push');
  const pushMsg = container.querySelector('#cd-push-msg');
  pushBtn.addEventListener('click', async () => {
    if (!unpushed.length) return;
    pushBtn.disabled = true;
    pushMsg.textContent = 'Nahrávám…';
    try {
      const res = await fetch('/api/push-to-sheet', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ rows: categoryRows(category, unpushed) }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Zápis do Sheetu selhal.');
      const pushedIds = unpushed.map(d => d.id);
      const pushedAt = Date.now();
      const markPushed = c => {
        const cat = (c.years.find(y => y.id === currentYearId) || {}).categories?.find(cc => cc.id === currentCategoryId);
        if (cat) cat.drinks.filter(d => pushedIds.includes(d.id)).forEach(d => { d.pushedToSheet = true; d.pushedAt = pushedAt; });
      };
      markPushed(concepts);
      await saveConcepts(markPushed);
      conceptsPushMsg = `Nahráno ${data.appended} drinků do Sheetu.`;
      renderConcepts();
    } catch (err) {
      pushBtn.disabled = false;
      conceptsPushMsg = `Chyba: ${err.message}`;
      pushMsg.textContent = conceptsPushMsg;
    }
  });
  const syncBtn = container.querySelector('#cd-sync');
  syncBtn.addEventListener('click', async () => {
    syncBtn.disabled = true;
    conceptsPushMsg = 'Spouštím synchronizaci…';
    pushMsg.textContent = conceptsPushMsg;
    try {
      const res = await fetch('/api/trigger-sync', { method: 'POST' });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Spuštění synchronizace selhalo.');
      conceptsPushMsg = 'Synchronizace spuštěná, za pár minut se projeví v receptáři.';
    } catch (err) {
      conceptsPushMsg = `Chyba: ${err.message}`;
    } finally {
      syncBtn.disabled = false;
      pushMsg.textContent = conceptsPushMsg;
    }
  });
  container.querySelectorAll('[data-drink]').forEach(el => {
    el.addEventListener('click', e => {
      if (e.target.closest('[data-del-drink]')) return;
      editingDrinkId = el.dataset.drink;
      conceptDraft = JSON.parse(JSON.stringify(findDrink(currentYearId, currentCategoryId, editingDrinkId)));
      conceptsStage = 'drink-form';
      renderConcepts();
    });
  });
  container.querySelectorAll('[data-del-drink]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      if (!confirm('Smazat tenhle drink?')) return;
      const yearId = currentYearId, catId = currentCategoryId, drinkId = btn.dataset.delDrink;
      const removeDrink = c => {
        const cat = (c.years.find(y => y.id === yearId) || {}).categories?.find(cc => cc.id === catId);
        if (cat) cat.drinks = cat.drinks.filter(d => d.id !== drinkId);
      };
      removeDrink(concepts);
      saveConcepts(removeDrink).then(renderConcepts);
      renderConcepts();
    });
  });
}

// Custom suggestion dropdown (not <datalist> — unreliable on mobile Safari
// especially) shared by author/ingredient/glass/garnish fields. Up to 8
// matches, category-recommended ones first with a badge.
function acMatches(list, query, recommended) {
  const q = normalize(query || '');
  const rec = recommended.filter(i => !q || normalize(i).includes(q)).map(v => ({ value: v, recommended: true }));
  const rest = list.filter(i => !recommended.includes(i) && (!q || normalize(i).includes(q))).map(v => ({ value: v, recommended: false }));
  return [...rec, ...rest].slice(0, 8);
}
function acListHtml(matches) {
  return matches.map(m => `<div class="ac-item" data-value="${escAttr(m.value)}">${esc(m.value)}${m.recommended ? '<span class="ac-badge">Doporučené</span>' : ''}</div>`).join('');
}

function renderConceptDrinkForm(container) {
  const draft = conceptDraft;
  const category = findCategory(currentYearId, currentCategoryId);
  const suggestions = {
    author: { list: collectAuthors(), recommended: [] },
    ingredient: { list: collectIngredientSuggestions(), recommended: (category && category.recommendedIngredients) || [] },
    glass: { list: collectGlasses(), recommended: [] },
    garnish: { list: collectGarnishes(), recommended: [] },
  };
  const acField = (ac, id, value, placeholder) => `
    <div class="ac-wrap">
      <input id="${id}" class="ac-input" data-ac="${ac}" type="text" autocomplete="off" value="${escAttr(value)}" placeholder="${escAttr(placeholder)}">
      <div class="ac-list" hidden></div>
    </div>`;

  container.innerHTML = `
    <button class="back-btn" id="cf-back">← Zpět</button>
    <div class="concept-heading"><h2>${editingDrinkId ? 'Upravit drink' : 'Nový drink'}</h2></div>
    <div class="concept-form">
      <label>Název (CZ)<input id="cf-name" type="text" value="${escAttr(draft.name)}" placeholder="Název drinku"></label>
      <label>Název (EN)<input id="cf-name-en" type="text" value="${escAttr(draft.nameEn)}" placeholder="English name"></label>
      <label>Autor${acField('author', 'cf-author', draft.author, 'Kdo zapisuje')}</label>

      <div class="concept-status-toggle">
        <button type="button" class="status-btn${draft.status === 'koncept' ? ' active' : ''}" data-status="koncept">Koncept</button>
        <button type="button" class="status-btn${draft.status === 'ready' ? ' active' : ''}" data-status="ready">Ready</button>
      </div>
      <div class="concept-status-hint">Koncept se ještě ladí. Ready vyžaduje vyplněné složení, sklo, postup a dekoraci.</div>

      <div class="concept-field-label">Složení</div>
      <div id="cf-composition">
        ${draft.composition.map((row, i) => `
          <div class="cf-comp-row">
            <div class="ac-wrap">
              <input class="ac-input cf-comp-ingredient" data-ac="ingredient" data-i="${i}" type="text" autocomplete="off" value="${escAttr(row.ingredient)}" placeholder="Surovina">
              <div class="ac-list" hidden></div>
            </div>
            <div class="cf-comp-qty-row">
              <input class="cf-comp-amount" data-i="${i}" type="text" inputmode="decimal" value="${escAttr(row.amount)}" placeholder="množství">
              <select class="cf-comp-unit" data-i="${i}">${COMP_UNITS.map(u => `<option value="${u}"${u === row.unit ? ' selected' : ''}>${u}</option>`).join('')}</select>
              <button type="button" class="cf-comp-remove" data-i="${i}" aria-label="Smazat surovinu">×</button>
            </div>
          </div>`).join('')}
      </div>
      <button type="button" id="cf-comp-add" class="concept-add-line">+ Přidat surovinu</button>

      <label>Sklo${acField('glass', 'cf-glass', draft.glass, 'např. Broušená whiskovka')}</label>

      <div class="concept-field-label">Postup</div>
      <div class="concept-tag-row">${PREP_TAGS.map(t => `<button type="button" class="concept-tag" data-tag="${escAttr(t)}">${t}</button>`).join('')}</div>
      <textarea id="cf-method" rows="2" placeholder="Shake, double strain…">${esc(draft.method)}</textarea>

      <label>Dekorace${acField('garnish', 'cf-garnish', draft.garnish, 'Garnish')}</label>

      <div class="concept-field-label">Preps (nepovinné)</div>
      <textarea id="cf-preps" rows="2" placeholder="Recept na cordial/sirup/espuma…">${esc(draft.preps)}</textarea>

      <label>Alergeny (nepovinné)<input id="cf-allergens" type="text" value="${escAttr(draft.allergens)}" placeholder="např. vejce, sója"></label>

      <div class="concept-field-label">Pro lístek (export, nepovinné)</div>
      <label>Chuťový profil (CZ, 3 slova přes •)<input id="cf-taste" type="text" value="${escAttr(draft.tasteProfile)}" placeholder="krátký • umami • výživný"></label>
      <label>Chuťový profil (EN)<input id="cf-taste-en" type="text" value="${escAttr(draft.tasteProfileEn)}" placeholder="short • umami • hearty"></label>
      <label>Popis na lístek (CZ)<textarea id="cf-menu-desc" rows="2" placeholder="Složení pro hosta, celé názvy značek, bez množství">${esc(draft.menuDescription)}</textarea></label>
      <label>Popis na lístek (EN)<textarea id="cf-menu-desc-en" rows="2" placeholder="Guest-facing description, English">${esc(draft.menuDescriptionEn)}</textarea></label>
      <div class="concept-field-row">
        <label>Cena<input id="cf-price" type="text" inputmode="numeric" value="${escAttr(draft.price)}" placeholder="245"></label>
        <label>Objem<input id="cf-volume" type="text" value="${escAttr(draft.volume)}" placeholder="např. 12 cl"></label>
      </div>
      <label>Sekce na lístku<input id="cf-menu-section" type="text" value="${escAttr(draft.menuSection)}" placeholder="např. Signature koktejly"></label>
      <div class="concept-field-row">
        <label>Platí od<input id="cf-valid-from" type="date" value="${escAttr(draft.validFrom)}"></label>
        <label>Platí do<input id="cf-valid-to" type="date" value="${escAttr(draft.validTo)}"></label>
      </div>

      <div class="concept-form-actions-sticky">
        <div class="concept-form-error" id="cf-error" hidden></div>
        <div class="concept-form-actions">
          <button type="button" class="concept-btn concept-save" id="cf-save">Uložit</button>
          ${editingDrinkId ? '<button type="button" class="concept-btn concept-delete" id="cf-delete">Smazat drink</button>' : ''}
        </div>
      </div>
    </div>
  `;

  container.querySelector('#cf-back').addEventListener('click', () => {
    conceptsStage = 'drinks';
    conceptDraft = null;
    renderConcepts();
  });
  container.querySelector('#cf-name').addEventListener('input', e => draft.name = e.target.value);
  container.querySelector('#cf-name-en').addEventListener('input', e => draft.nameEn = e.target.value);
  container.querySelector('#cf-allergens').addEventListener('input', e => draft.allergens = e.target.value);
  container.querySelector('#cf-method').addEventListener('input', e => draft.method = e.target.value);
  container.querySelector('#cf-preps').addEventListener('input', e => draft.preps = e.target.value);
  container.querySelector('#cf-taste').addEventListener('input', e => draft.tasteProfile = e.target.value);
  container.querySelector('#cf-taste-en').addEventListener('input', e => draft.tasteProfileEn = e.target.value);
  container.querySelector('#cf-menu-desc').addEventListener('input', e => draft.menuDescription = e.target.value);
  container.querySelector('#cf-menu-desc-en').addEventListener('input', e => draft.menuDescriptionEn = e.target.value);
  container.querySelector('#cf-price').addEventListener('input', e => draft.price = e.target.value);
  container.querySelector('#cf-volume').addEventListener('input', e => draft.volume = e.target.value);
  container.querySelector('#cf-menu-section').addEventListener('input', e => draft.menuSection = e.target.value);
  container.querySelector('#cf-valid-from').addEventListener('input', e => draft.validFrom = e.target.value);
  container.querySelector('#cf-valid-to').addEventListener('input', e => draft.validTo = e.target.value);

  container.querySelectorAll('.status-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      draft.status = btn.dataset.status;
      container.querySelectorAll('.status-btn').forEach(b => b.classList.toggle('active', b === btn));
    });
  });
  container.querySelectorAll('.concept-tag').forEach(btn => {
    btn.addEventListener('click', () => {
      const tag = btn.dataset.tag;
      draft.method = draft.method ? `${draft.method}, ${tag}` : tag;
      container.querySelector('#cf-method').value = draft.method;
    });
  });

  // Autocomplete fields (author, ingredient×n, glass, garnish) share one binding.
  function setAcValue(input, value) {
    input.value = value;
    if (input.id === 'cf-author') draft.author = value;
    else if (input.id === 'cf-glass') draft.glass = value;
    else if (input.id === 'cf-garnish') draft.garnish = value;
    else if (input.dataset.ac === 'ingredient') draft.composition[Number(input.dataset.i)].ingredient = value;
  }
  container.querySelectorAll('.ac-input').forEach(input => {
    const list = input.nextElementSibling;
    const { list: items, recommended } = suggestions[input.dataset.ac];
    const refresh = () => {
      const matches = acMatches(items, input.value, recommended);
      list.innerHTML = acListHtml(matches);
      list.hidden = !matches.length;
    };
    input.addEventListener('focus', refresh);
    input.addEventListener('input', () => { setAcValue(input, input.value); refresh(); });
    input.addEventListener('blur', () => setTimeout(() => { list.hidden = true; }, 150));
    list.addEventListener('mousedown', e => {
      const item = e.target.closest('.ac-item');
      if (!item) return;
      e.preventDefault();
      setAcValue(input, item.dataset.value);
      list.hidden = true;
      if (input.dataset.ac === 'ingredient') {
        const amountInput = container.querySelector(`.cf-comp-amount[data-i="${input.dataset.i}"]`);
        if (amountInput) amountInput.focus();
      }
    });
  });

  function focusCompIngredient(i) {
    const input = container.querySelector(`.cf-comp-ingredient[data-i="${i}"]`);
    if (input) input.focus();
  }
  function addCompRowAfter(i) {
    draft.composition.splice(i + 1, 0, emptyCompRow());
    renderConceptDrinkForm(container);
    focusCompIngredient(i + 1);
  }

  container.querySelectorAll('.cf-comp-ingredient, .cf-comp-amount').forEach(input => {
    input.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      addCompRowAfter(Number(input.dataset.i));
    });
  });
  container.querySelectorAll('.cf-comp-amount').forEach(input => {
    input.addEventListener('input', () => { draft.composition[Number(input.dataset.i)].amount = input.value; });
  });
  container.querySelectorAll('.cf-comp-unit').forEach(sel => {
    sel.addEventListener('change', () => { draft.composition[Number(sel.dataset.i)].unit = sel.value; });
  });
  container.querySelectorAll('.cf-comp-remove').forEach(btn => {
    btn.addEventListener('click', () => {
      const i = Number(btn.dataset.i);
      if (draft.composition.length > 1) draft.composition.splice(i, 1);
      else draft.composition[0] = emptyCompRow();
      renderConceptDrinkForm(container);
    });
  });
  container.querySelector('#cf-comp-add').addEventListener('click', () => {
    draft.composition.push(emptyCompRow());
    renderConceptDrinkForm(container);
    focusCompIngredient(draft.composition.length - 1);
  });

  container.querySelector('#cf-save').addEventListener('click', () => {
    const errorEl = container.querySelector('#cf-error');
    const showError = msg => { errorEl.textContent = msg; errorEl.hidden = false; errorEl.scrollIntoView({ block: 'nearest' }); };
    draft.name = draft.name.trim();
    if (!draft.name) { showError('Vyplň název drinku.'); return; }
    draft.composition = draft.composition.filter(compRowFilled);
    if (!draft.composition.length) draft.composition = [emptyCompRow()];
    if (draft.status === 'ready') {
      const missing = [];
      if (!draft.composition.some(compRowFilled)) missing.push('složení');
      if (!draft.glass.trim()) missing.push('sklo');
      if (!draft.method.trim()) missing.push('postup');
      if (!draft.garnish.trim()) missing.push('dekoraci');
      if (missing.length) { showError(`Pro stav Ready ještě chybí: ${missing.join(', ')}.`); return; }
    }
    errorEl.hidden = true;
    const yearId = currentYearId, catId = currentCategoryId;
    const draftCopy = JSON.parse(JSON.stringify(draft));
    const applyDrink = c => {
      const cat = (c.years.find(y => y.id === yearId) || {}).categories?.find(cc => cc.id === catId);
      if (!cat) return;
      const idx = cat.drinks.findIndex(d => d.id === draftCopy.id);
      if (idx === -1) cat.drinks.push(draftCopy);
      else cat.drinks[idx] = draftCopy;
    };
    applyDrink(concepts);
    conceptsStage = 'drinks';
    conceptDraft = null;
    editingDrinkId = null;
    saveConcepts(applyDrink).then(renderConcepts);
    renderConcepts();
  });
  const delBtn = container.querySelector('#cf-delete');
  if (delBtn) delBtn.addEventListener('click', () => {
    if (!confirm('Smazat tenhle drink?')) return;
    const yearId = currentYearId, catId = currentCategoryId, drinkId = draft.id;
    const removeDrink = c => {
      const cat = (c.years.find(y => y.id === yearId) || {}).categories?.find(cc => cc.id === catId);
      if (cat) cat.drinks = cat.drinks.filter(d => d.id !== drinkId);
    };
    removeDrink(concepts);
    conceptsStage = 'drinks';
    conceptDraft = null;
    editingDrinkId = null;
    saveConcepts(removeDrink).then(renderConcepts);
    renderConcepts();
  });
}

// ── EXPORT DRINKŮ (Export drinků spec, 2026-12-30) ──
// Two output shapes from the same selected drinks: "tabulka podkladů"
// (COB_PRINT_INDD_EDIT layout, CZ cols B-D / EN cols F-H, signatures get
// 3 rows — name+price, chuťový profil, popis) and "web" (one row per drink,
// CZ/EN exported separately since that's how the site itself switches).
// Edits typed into the Export tab are transient (exportEdits, not persisted)
// — concept drinks' authoritative fields live in Koncepty; this just lets
// whoever runs the export (e.g. confirming cena) adjust before copy/download
// without a trip back to the drink's own form.
const EXPORT_CHECKED_KEY = 'cobra-export-checked';
function loadExportChecked() {
  try { return new Set(JSON.parse(localStorage.getItem(EXPORT_CHECKED_KEY) || '[]')); }
  catch { return new Set(); }
}
function saveExportChecked(set) { localStorage.setItem(EXPORT_CHECKED_KEY, JSON.stringify(Array.from(set))); }
let exportSelectedCats = loadExportChecked();
let exportEdits = {};
let exportWebLang = 'cz';

const MENU_STRIP_UNITS = ['cl', 'ml', 'dl', 'g', 'ks', 'dash', 'kapky', 'lžíce', 'lžička'];
const MENU_STRIP_RE = new RegExp(`^[\\d.,/]+\\s*(?:${MENU_STRIP_UNITS.join('|')})\\.?\\s*`, 'i');
function stripQty(s) { return String(s || '').replace(MENU_STRIP_RE, '').trim(); }

function recipeToExportRow(r) {
  const isNealko = r.category === 'nealko' || (r.tags || []).includes('nealko');
  return {
    exportId: 'recipe:' + r.id, kind: 'recipe',
    threeRow: r.category === 'signatures' || r.category === 'old_signatures',
    name: r.name, nameEn: '', isNealko,
    tasteProfile: '', tasteProfileEn: '',
    menuDescription: (r.ingredients || []).map(stripQty).filter(Boolean).join(', '), menuDescriptionEn: '',
    price: '', volume: '', allergens: '',
    menuSection: r.category_label || r.category,
    validFrom: '', validTo: '',
  };
}
function conceptDrinkToExportRow(d, category) {
  return {
    exportId: 'concept:' + d.id, kind: 'concept', threeRow: true,
    name: d.name, nameEn: d.nameEn || '', isNealko: /\bN\/A$/i.test(d.name.trim()),
    tasteProfile: d.tasteProfile || '', tasteProfileEn: d.tasteProfileEn || '',
    menuDescription: d.menuDescription || d.composition.map(compRowText).filter(Boolean).map(stripQty).join(', '),
    menuDescriptionEn: d.menuDescriptionEn || '',
    price: d.price || '', volume: d.volume || '', allergens: d.allergens || '',
    menuSection: d.menuSection || category.name,
    validFrom: d.validFrom || '', validTo: d.validTo || '',
  };
}

function collectExportCategories() {
  const cats = [];
  sortCats(Object.keys(CAT_LABELS)).forEach(key => {
    const count = recipes.filter(r => r.category === key).length;
    if (count) cats.push({ exportKey: 'recipe:' + key, label: CAT_LABELS[key], count });
  });
  (concepts?.years || []).forEach(y => (y.categories || []).forEach(c => {
    const readyCount = c.drinks.filter(d => d.status === 'ready').length;
    if (readyCount) cats.push({ exportKey: 'concept:' + y.id + ':' + c.id, label: `${c.name} (koncepty ${y.id})`, count: readyCount });
  }));
  return cats;
}

function gatherExportRows() {
  const rows = [];
  exportSelectedCats.forEach(key => {
    if (key.startsWith('recipe:')) {
      const catKey = key.slice('recipe:'.length);
      recipes.filter(r => r.category === catKey).forEach(r => rows.push(recipeToExportRow(r)));
    } else if (key.startsWith('concept:')) {
      const [, yearId, catId] = key.split(':');
      const category = findCategory(yearId, catId);
      if (category) category.drinks.filter(d => d.status === 'ready').forEach(d => rows.push(conceptDrinkToExportRow(d, category)));
    }
  });
  rows.forEach(r => { if (exportEdits[r.exportId]) Object.assign(r, exportEdits[r.exportId]); });
  return rows;
}

function exportMissing(row) {
  const missing = [];
  if (!row.tasteProfile) missing.push('chuťový profil');
  if (!row.menuDescription) missing.push('popis');
  if (!row.price) missing.push('cena');
  return missing;
}

function exportDisplayName(name, nameEn, isNealko, lang) {
  const base = String(lang === 'en' ? nameEn : name || '').replace(/\s*N\/A$/i, '').trim();
  if (!base) return '';
  return isNealko ? `${base} (N/A)` : base;
}

// Signatures get 3 rows (name+cena / chuťový profil / popis), everything
// else 1 row (name + cena) — per spec. CZ in B-D, EN in F-H, column E is a
// spacer (matches the gap in COB_PRINT_INDD_EDIT; col A "STRANA" untouched).
function buildPrintRows(rows) {
  const sections = {};
  rows.forEach(r => (sections[r.menuSection || '(bez sekce)'] ||= []).push(r));
  const out = [];
  Object.keys(sections).sort().forEach(sec => {
    out.push(['', sec, '', '', '', sec, '', '']);
    sections[sec].forEach(r => {
      const nameCz = exportDisplayName(r.name, r.nameEn, r.isNealko, 'cz');
      const nameEn = exportDisplayName(r.name, r.nameEn, r.isNealko, 'en');
      if (r.threeRow) {
        out.push(['', nameCz, r.price, '', '', nameEn, r.price, '']);
        out.push(['', r.tasteProfile, '', '', '', r.tasteProfileEn, '', '']);
        out.push(['', r.menuDescription, '', '', '', r.menuDescriptionEn, '', '']);
      } else {
        out.push(['', nameCz, '', r.price, '', nameEn, '', r.price]);
      }
    });
  });
  return out;
}

function platiStr(r) {
  if (!r.validFrom && !r.validTo) return '';
  if (r.validFrom && r.validTo) return `${r.validFrom} – ${r.validTo}`;
  return r.validFrom ? `od ${r.validFrom}` : `do ${r.validTo}`;
}

// CZ/EN exported separately — matches how the website itself switches
// language, instead of one bilingual sheet like the print table.
function buildWebRows(rows, lang) {
  const header = ['Sekce', 'Platí', 'Vaří', 'Název', 'Popis', 'Chuťový profil', 'Objem', 'Cena', 'Alergeny'];
  const body = rows.map(r => [
    r.menuSection, platiStr(r), '',
    exportDisplayName(r.name, r.nameEn, r.isNealko, lang),
    lang === 'en' ? r.menuDescriptionEn : r.menuDescription,
    lang === 'en' ? r.tasteProfileEn : r.tasteProfile,
    r.volume, r.price, r.allergens,
  ]);
  return [header, ...body];
}

function tsvCell(v) { return String(v ?? '').replace(/[\t\n]/g, ' '); }
async function copyRowsToClipboard(rows, btn) {
  try {
    await navigator.clipboard.writeText(rows.map(r => r.map(tsvCell).join('\t')).join('\n'));
    if (btn) { const t = btn.textContent; btn.textContent = 'Zkopírováno ✓'; setTimeout(() => { btn.textContent = t; }, 1500); }
  } catch { alert('Nepodařilo se zkopírovat, zkus to znovu.'); }
}
function downloadXlsx(rows, filename, sheetName) {
  const ws = XLSX.utils.aoa_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([out], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}

function renderExport(container) {
  const cats = collectExportCategories();
  const rows = gatherExportRows();

  const catListHtml = cats.length
    ? cats.map(c => `<button type="button" class="setup-chip${exportSelectedCats.has(c.exportKey) ? ' active' : ''}" data-cat="${escAttr(c.exportKey)}">${esc(c.label)} (${c.count})</button>`).join('')
    : '<div class="empty"><div>Zatím nejsou žádné kategorie k exportu.</div></div>';

  const rowsHtml = rows.map(r => {
    const missing = exportMissing(r);
    return `
      <div class="export-row" data-id="${escAttr(r.exportId)}">
        <div class="export-row-name">${esc(r.name)}${r.nameEn ? ` <span class="concept-drink-name-en">/ ${esc(r.nameEn)}</span>` : ''}</div>
        <div class="export-row-missing">${missing.length ? `Chybí: ${missing.join(', ')}` : ''}</div>
        <div class="concept-field-row">
          <label>Chuťový profil CZ<input type="text" data-f="tasteProfile" value="${escAttr(r.tasteProfile)}" placeholder="krátký • umami • výživný"></label>
          <label>Cena<input type="text" inputmode="numeric" data-f="price" value="${escAttr(r.price)}" placeholder="245"></label>
        </div>
        <label>Popis na lístek CZ<input type="text" data-f="menuDescription" value="${escAttr(r.menuDescription)}"></label>
        <label>Sekce na lístku<input type="text" data-f="menuSection" value="${escAttr(r.menuSection)}"></label>
      </div>`;
  }).join('');

  container.innerHTML = `
    <button class="back-btn" id="exp-back">← Zpět</button>
    <div class="concept-heading"><h2>Export drinků</h2></div>
    <div class="concept-field-label">Kategorie k exportu</div>
    <div class="setup-filter">${catListHtml}</div>
    ${rows.length ? `<div class="export-rows">${rowsHtml}</div>` : '<div class="empty"><div>Zaškrtni kategorii výš.</div></div>'}
    ${rows.length ? `
      <div class="concept-field-label" style="margin-top:16px">Export pro tabulku podkladů (COB_PRINT_INDD_EDIT)</div>
      <div class="concept-form-actions">
        <button type="button" class="concept-btn" id="exp-print-copy">Zkopírovat</button>
        <button type="button" class="concept-btn" id="exp-print-dl">Stáhnout .xlsx</button>
      </div>
      <div class="concept-field-label" style="margin-top:16px">Export pro web</div>
      <div class="concept-status-toggle">
        <button type="button" class="status-btn${exportWebLang === 'cz' ? ' active' : ''}" data-lang="cz">Čeština</button>
        <button type="button" class="status-btn${exportWebLang === 'en' ? ' active' : ''}" data-lang="en">English</button>
      </div>
      <div class="concept-form-actions" style="margin-top:8px">
        <button type="button" class="concept-btn" id="exp-web-copy">Zkopírovat</button>
        <button type="button" class="concept-btn" id="exp-web-dl">Stáhnout .xlsx</button>
      </div>` : ''}
  `;

  container.querySelector('#exp-back').addEventListener('click', () => {
    conceptsStage = 'years';
    renderConcepts();
  });
  container.querySelectorAll('.setup-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const key = chip.dataset.cat;
      if (exportSelectedCats.has(key)) exportSelectedCats.delete(key); else exportSelectedCats.add(key);
      saveExportChecked(exportSelectedCats);
      renderExport(container);
    });
  });

  container.querySelectorAll('.export-row [data-f]').forEach(input => {
    input.addEventListener('input', () => {
      const rowEl = input.closest('.export-row');
      const id = rowEl.dataset.id;
      exportEdits[id] = exportEdits[id] || {};
      exportEdits[id][input.dataset.f] = input.value;
      const row = rows.find(r => r.exportId === id);
      if (!row) return;
      row[input.dataset.f] = input.value;
      rowEl.querySelector('.export-row-missing').textContent = (() => {
        const missing = exportMissing(row);
        return missing.length ? `Chybí: ${missing.join(', ')}` : '';
      })();
    });
  });

  container.querySelectorAll('.status-btn[data-lang]').forEach(btn => {
    btn.addEventListener('click', () => { exportWebLang = btn.dataset.lang; renderExport(container); });
  });

  const printCopyBtn = container.querySelector('#exp-print-copy');
  if (printCopyBtn) printCopyBtn.addEventListener('click', () => copyRowsToClipboard(buildPrintRows(rows), printCopyBtn));
  const printDlBtn = container.querySelector('#exp-print-dl');
  if (printDlBtn) printDlBtn.addEventListener('click', () => downloadXlsx(buildPrintRows(rows), 'kucharka-export-tabulka.xlsx', 'Export'));
  const webCopyBtn = container.querySelector('#exp-web-copy');
  if (webCopyBtn) webCopyBtn.addEventListener('click', () => copyRowsToClipboard(buildWebRows(rows, exportWebLang), webCopyBtn));
  const webDlBtn = container.querySelector('#exp-web-dl');
  if (webDlBtn) webDlBtn.addEventListener('click', () => downloadXlsx(buildWebRows(rows, exportWebLang), `kucharka-export-web-${exportWebLang}.xlsx`, 'Web'));
}

// ── NAVIGATION ──
function showView(view) {
  document.getElementById('list-view').style.display = view === 'recipes' ? 'block' : 'none';
  document.getElementById('bottles-view').style.display = view === 'bottles' ? 'block' : 'none';
  document.getElementById('setup-view').style.display = view === 'setup' ? 'block' : 'none';
  document.getElementById('concepts-view').style.display = view === 'koncepty' ? 'block' : 'none';
  document.getElementById('manual-view').style.display = view === 'manual' ? 'block' : 'none';
  document.querySelector('.tabs').style.display = view === 'recipes' ? 'flex' : 'none';
  currentView = view;

  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.querySelector(`.nav-btn[data-view="${view}"]`).classList.add('active');

  document.getElementById('search').value = '';
  if (view === 'recipes') renderList();
  if (view === 'bottles') renderBottles();
  if (view === 'setup') renderSetup();
  if (view === 'koncepty') renderConcepts();
}

// ── INIT ──
document.addEventListener('DOMContentLoaded', () => {
  loadData();
  loadConcepts().then(updateConceptsNavBadge);

  document.getElementById('search').addEventListener('input', () => {
    if (currentView === 'recipes') renderList();
    if (currentView === 'bottles') renderBottles();
    if (currentView === 'setup') renderSetup();
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js');
  }
});
