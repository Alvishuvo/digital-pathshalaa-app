const menuButton = document.querySelector('.nav-toggle');
const navigation = document.querySelector('#site-nav');
const desktop = matchMedia('(min-width: 48rem)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const receiptKey = 'digital-pathshalaa-order-receipt';

function setMenu(open) {
  navigation.hidden = !open;
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
}

setMenu(desktop.matches);
menuButton.hidden = false;
desktop.addEventListener('change', () => setMenu(desktop.matches));
menuButton.addEventListener('click', () => setMenu(navigation.hidden));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !desktop.matches && !navigation.hidden) {
    setMenu(false);
    menuButton.focus();
  }
});

async function readJSON(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Could not load ${path}`);
  return response.json();
}

function internationalNumber(number) {
  if (/^01[0-9]{9}$/.test(number)) return `88${number}`;
  if (/^\+?[1-9][0-9]{7,14}$/.test(number)) return number.replace(/^\+/, '');
  return '';
}

function readReceipt() {
  try {
    const receipt = sessionStorage.getItem(receiptKey);
    sessionStorage.removeItem(receiptKey);
    const order = JSON.parse(receipt);
    if (order && Date.now() - order.created < 300000 && typeof order.product === 'string' && typeof order.transaction === 'string') return order;
  } catch {
    return null;
  }
  return null;
}

function saveReceipt(product, transaction, text) {
  try {
    sessionStorage.setItem(receiptKey, JSON.stringify({ product, transaction, text, created: Date.now() }));
    return true;
  } catch {
    return false;
  }
}

const receiptLink = document.querySelector('[data-order-receipt]');
const receipt = receiptLink ? readReceipt() : null;
const settingsRequest = readJSON('/data/settings.json').catch(() => null);

settingsRequest.then((settings) => {
  if (!settings) return;
  document.querySelectorAll('[data-contact]').forEach((anchor) => {
    const key = anchor.dataset.contact;
    const number = settings[key];
    const international = internationalNumber(number);
    if (!international) return;

    if (key === 'phone') {
      anchor.href = `tel:+${international}`;
    } else {
      const url = new URL(`https://wa.me/${international}`);
      if (anchor === receiptLink && receipt) {
        url.searchParams.set('text', typeof receipt.text === 'string' && receipt.text ? receipt.text : `হ্যালো Digital Pathshalaa, আমার অর্ডারটি যাচাই করুন।\nProduct: ${receipt.product}\nTrxID: ${receipt.transaction}`);
      } else if (anchor.dataset.waText) {
        url.searchParams.set('text', anchor.dataset.waText);
      }
      anchor.href = url.href;
    }

    const numberLabel = anchor.querySelector('[data-contact-number]');
    if (numberLabel) numberLabel.textContent = number;
  });
});

const reveals = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
  entries.forEach(({ target, isIntersecting }) => {
    if (!isIntersecting) return;
    reveals.unobserve(target);
    target.classList.remove('reveal-pending');
    if (!reducedMotion.matches) target.classList.add('reveal-enter');
  });
}, { threshold: 0.1 }) : null;

function observeReveals(elements) {
  if (!reveals || reducedMotion.matches) return;
  elements.forEach((target) => {
    if (target.getBoundingClientRect().top < window.innerHeight) return;
    target.classList.add('reveal-pending');
    reveals.observe(target);
  });
}

observeReveals(document.querySelectorAll('.section-head, .category, .steps > li, .feature, .faq details, .banner'));

const catalog = document.querySelector('[data-catalog]');

if (catalog) {
  const params = new URLSearchParams(location.search);
  const productId = params.get('id');
  const status = document.querySelector('#catalog-status');
  const currency = new Intl.NumberFormat('en-BD', { style: 'currency', currency: 'BDT', maximumFractionDigits: 2, minimumFractionDigits: 0 });
  const labels = { course: 'Video Course', ebook: 'E-book', subscription: 'Subscription' };

  function element(tag, classes, text) {
    const node = document.createElement(tag);
    if (classes) node.className = classes;
    if (text) node.textContent = text;
    return node;
  }

  function link(url, text, classes) {
    const anchor = element('a', classes, text);
    anchor.href = url;
    return anchor;
  }

  function cover(product, index) {
    const artwork = element('div', `cover ${product.type} tone-${index % 3}`);
    artwork.setAttribute('aria-hidden', 'true');
    if (product.cover) {
      const image = element('img');
      image.src = product.cover;
      image.alt = '';
      image.loading = catalog.dataset.catalog === 'detail' ? 'eager' : 'lazy';
      image.decoding = 'async';
      artwork.append(image);
    } else {
      const design = element('span', 'cover-design', product.type === 'ebook' ? '▤' : product.type === 'subscription' ? '✦' : '▷');
      artwork.append(element('span', 'cover-label', labels[product.type]), design, element('span', 'cover-title', product.title));
    }
    return artwork;
  }

  function productCard(product, index) {
    const article = element('article', 'product-card');
    const anchor = link(`/product/${encodeURIComponent(product.id)}/`, '', 'product-link');
    const body = element('div', 'product-body');
    body.append(element('p', 'eyebrow', labels[product.type]), element('h3', '', product.title), element('p', 'description', product.shortDescription));
    const footer = element('div', 'product-bottom');
    if (product.badge) footer.append(element('span', 'pill', product.badge));
    if (product.price !== null) footer.append(element('strong', '', currency.format(product.price)));
    footer.append(element('span', 'product-arrow', '↗'));
    body.append(footer);
    anchor.append(cover(product, index), body);
    article.append(anchor);
    return article;
  }

  function showProducts(products) {
    const filters = document.querySelector('#filters');
    const allowed = ['course', 'ebook', 'subscription'];
    const groupTitles = { ebook: 'E-books', subscription: 'Subscriptions', course: 'Courses' };
    const groupOrder = ['ebook', 'subscription', 'course'];
    const parent = catalog.parentElement;
    function clearGroups() {
      parent.querySelectorAll('[data-catalog-group]').forEach((node) => node.remove());
      catalog.hidden = false;
    }
    function render(filter) {
      if (reveals) Array.from(catalog.children).forEach((card) => reveals.unobserve(card));
      clearGroups();
      const indexed = products.map((product, index) => ({ product, index }));
      if (!filters) {
        const cards = indexed.slice(0, 3).map(({ product, index }) => productCard(product, index));
        catalog.replaceChildren(...cards);
        observeReveals(cards);
        status.textContent = cards.length ? '' : 'এই বিভাগে এখন কোনো প্রোডাক্ট নেই।';
        return;
      }
      filters.querySelectorAll('button').forEach((button) => {
        button.setAttribute('aria-pressed', String(button.value === filter));
      });
      if (filter) {
        const cards = indexed.filter(({ product }) => product.type === filter).map(({ product, index }) => productCard(product, index));
        catalog.replaceChildren(...cards);
        observeReveals(cards);
        if (cards.length) status.textContent = '';
        else if (filter === 'course') status.replaceChildren('ভিডিও কোর্স শীঘ্রই আসছে। এখন আমাদের ', link('/shop/?type=ebook', 'ই-বুকগুলো দেখুন →', 'text-link'));
        else status.textContent = 'এই বিভাগে এখন কোনো প্রোডাক্ট নেই।';
        return;
      }
      catalog.replaceChildren();
      catalog.hidden = true;
      const all = [];
      groupOrder.forEach((type) => {
        const items = indexed.filter(({ product }) => product.type === type);
        if (!items.length) return;
        const section = element('div', 'catalog-group');
        section.dataset.catalogGroup = type;
        const head = element('div', 'section-head');
        head.append(element('h2', '', groupTitles[type]));
        head.lang = 'en';
        const grid = element('div', 'grid courses-grid');
        const cards = items.map(({ product, index }) => productCard(product, index));
        grid.append(...cards);
        section.append(head, grid);
        parent.append(section);
        all.push(...cards);
      });
      observeReveals(all);
      status.textContent = all.length ? '' : 'এখন কোনো প্রোডাক্ট নেই।';
    }

    function readFilter() {
      const current = new URLSearchParams(location.search).get('type');
      return allowed.includes(current) ? current : '';
    }

    render(filters ? readFilter() : '');
    if (!filters) return;
    filters.hidden = false;
    filters.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button || !allowed.includes(button.value)) return;
      const next = button.value === readFilter() ? '' : button.value;
      const url = new URL(location.href);
      if (!next) url.searchParams.delete('type');
      else url.searchParams.set('type', next);
      history.pushState(null, '', url);
      render(next);
    });
    window.addEventListener('popstate', () => render(readFilter()));
  }

  function showDetail(products) {
    const index = products.findIndex((product) => product.id === productId);
    if (index === -1) {
      status.textContent = 'প্রোডাক্টটি খুঁজে পাওয়া যায়নি। অন্য প্রোডাক্ট দেখতে Shop-এ যান।';
      return;
    }

    const product = products[index];
    const title = `${product.title} | Digital Pathshalaa`;
    const canonical = `https://digitalpathshalaa.com/product/${encodeURIComponent(product.id)}/`;
    document.title = title;
    document.querySelector('link[rel="canonical"]').href = canonical;
    document.querySelector('meta[name="description"]').content = product.shortDescription;
    document.querySelector('meta[property="og:title"]').content = title;
    document.querySelector('meta[property="og:description"]').content = product.shortDescription;
    document.querySelector('meta[property="og:url"]').content = canonical;

    const description = element('div', 'detail-copy');
    description.append(element('p', 'eyebrow', labels[product.type]), element('h1', '', product.title));
    if (product.badge) description.append(element('span', 'pill', product.badge));
    description.append(element('p', 'lede', product.longDescription));
    const count = product.type === 'course' ? product.lessons : product.type === 'ebook' ? product.pages : product.duration;
    if (count != null) description.append(element('p', 'product-meta', product.type === 'subscription' ? `মেয়াদ: ${count}` : `${count} ${product.type === 'course' ? 'lessons' : 'pages'}`));
    if (product.price !== null) description.append(element('p', 'price', currency.format(product.price)));
    const learn = element('ul', 'learn-list');
    product.learn.forEach((item) => learn.append(element('li', '', item)));
    description.append(element('h2', '', 'What You’ll Learn'), learn);
    const actions = element('div', 'actions');
    actions.append(link(`/order/?id=${encodeURIComponent(product.id)}`, 'Buy Now →', 'button'));
    description.append(actions);
    if (product.price === null) description.append(element('p', 'availability', 'দাম জানতে WhatsApp করুন। দাম নিশ্চিত না হওয়া পর্যন্ত টাকা পাঠাবেন না।'));
    catalog.append(cover(product, index), description);
    status.textContent = '';
  }

  async function populateOrder(products) {
    const settings = await settingsRequest;
    const select = catalog.elements.namedItem('product');
    const availability = document.querySelector('#order-availability');
    const price = document.querySelector('#order-price');
    const inquiry = document.querySelector('#price-inquiry');
    const methods = catalog.querySelector('.payment-methods');
    const radios = Array.from(methods.querySelectorAll('input'));
    const details = document.querySelector('#order-details');
    const destination = document.querySelector('#payment-destination');
    const paymentNumber = document.querySelector('#payment-number');
    const paymentType = document.querySelector('#payment-type');
    const copyStatus = document.querySelector('#copy-status');
    const orderStatus = document.querySelector('#order-status');
    const amount = catalog.elements.namedItem('amount-paid');
    const submitButton = catalog.querySelector('button[type="submit"]');
    const selectedProduct = () => products.find((product) => product.id === select.value);
    const isPriced = (product) => Number.isFinite(product?.price) && product.price > 0;
    const enabledMethods = radios.filter(({ value }) => {
      const number = settings?.payments?.[value]?.number;
      return Boolean(internationalNumber(number)) || (value === 'rocket' && /^01[0-9]{10}$/.test(number));
    });
    radios.forEach((radio) => { radio.disabled = !enabledMethods.includes(radio); });

    function updateAvailability() {
      const product = selectedProduct();
      const priced = isPriced(product);
      const ready = priced && enabledMethods.length > 0;
      methods.disabled = !ready;
      const method = ready ? enabledMethods.find((radio) => radio.checked) : null;
      const payment = method ? settings.payments[method.value] : null;

      price.textContent = priced ? currency.format(product.price) : '—';
      price.hidden = Boolean(product && !priced);
      inquiry.hidden = !product || priced;
      availability.textContent = product && !priced
        ? 'দাম নিশ্চিত না হওয়া পর্যন্ত টাকা পাঠাবেন না।'
        : priced && !ready ? 'পেমেন্টের তথ্য পাওয়া যাচ্ছে না। WhatsApp-এ যোগাযোগ করুন।' : '';
      details.disabled = !payment;
      destination.hidden = !payment;
      paymentNumber.value = payment?.number ?? '';
      paymentType.textContent = payment?.type ?? '';
      copyStatus.textContent = '';
      amount.setCustomValidity('');
    }

    if (!products.length) {
      status.textContent = 'এখন কোনো প্রোডাক্ট উপলভ্য নেই।';
      return;
    }
    products.forEach((product) => select.add(new Option(product.title, product.id)));
    if (products.some((product) => product.id === productId)) select.value = productId;
    status.textContent = productId && !select.value ? 'লিংকের প্রোডাক্টটি পাওয়া যায়নি। তালিকা থেকে একটি প্রোডাক্ট বেছে নিন।' : '';
    select.disabled = false;
    select.addEventListener('change', () => {
      status.textContent = '';
      updateAvailability();
    });
    methods.addEventListener('change', updateAvailability);
    amount.addEventListener('input', () => amount.setCustomValidity(''));
    const email = catalog.elements.namedItem('email');
    const emailHint = email.closest('label')?.querySelector('small');
    const updateEmailHint = () => {
      if (!emailHint) return;
      emailHint.textContent = selectedProduct()?.type === 'subscription' ? ({ 'youtube-premium': 'ইমেইল · YouTube-এ ব্যবহার করা আপনার Gmail, এখানেই ইনভাইট যাবে', 'canva-premium': 'ইমেইল · আপনার Canva অ্যাকাউন্টের ইমেইল, এখানেই ইনভাইট যাবে', 'zoom-premium': 'ইমেইল · আপনার Zoom অ্যাকাউন্টের ইমেইল, এখানেই ইনভাইট যাবে', 'chatgpt-plus': 'ইমেইল · আপনার যোগাযোগের ইমেইল; লগইন তথ্য WhatsApp-এ যাবে', 'elevenlabs-ai-voice': 'ইমেইল · আপনার যোগাযোগের ইমেইল; অ্যাক্সেসের তথ্য WhatsApp-এ যাবে', 'capcut-pro': 'ইমেইল · আপনার যোগাযোগের ইমেইল; লগইন তথ্য WhatsApp-এ যাবে' }[selectedProduct()?.id] || 'ইমেইল · আপনার অ্যাকাউন্টের ইমেইল, এখানেই ইনভাইট যাবে') : 'ইমেইল · ই-বুক পাঠাতে লাগবে';
    };
    select.addEventListener('change', updateEmailHint);
    updateEmailHint();
    const checkEmail = () => {
      email.setCustomValidity('');
      if (email.validity.valueMissing) email.setCustomValidity(selectedProduct()?.type === 'subscription' ? (['chatgpt-plus', 'elevenlabs-ai-voice', 'capcut-pro'].includes(selectedProduct()?.id) ? 'আপনার যোগাযোগের ইমেইল দিন।' : 'ইনভাইট পাঠানোর জন্য আপনার অ্যাকাউন্টের ইমেইল দিন।') : 'ই-বুক পাঠানোর জন্য আপনার ইমেইল দিন।');
      else if (email.validity.typeMismatch) email.setCustomValidity('সঠিক ইমেইল দিন, যেমন: name@gmail.com');
    };
    email.addEventListener('input', checkEmail);
    email.addEventListener('invalid', checkEmail);
    document.querySelector('#copy-payment').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(paymentNumber.value);
        copyStatus.textContent = 'নম্বরটি কপি হয়েছে।';
      } catch {
        paymentNumber.focus();
        paymentNumber.select();
        copyStatus.textContent = 'সরাসরি কপি করা যায়নি। নম্বরটি নির্বাচন করা আছে, ম্যানুয়ালি কপি করুন।';
      }
    });

    catalog.addEventListener('submit', async (event) => {
      event.preventDefault();
      const product = selectedProduct();
      if (details.disabled || submitButton.disabled || !isPriced(product)) return;
      if (amount.valueAsNumber !== product.price) {
        amount.setCustomValidity(`প্রোডাক্টের দাম ${currency.format(product.price)}। পরিমাণটি মিলিয়ে দেখুন।`);
        amount.reportValidity();
        return;
      }

      const formData = new FormData(catalog);
      if (formData.get('bot-field')) return;
      const field = (name) => String(formData.get(name) || '').trim();
      const methodNames = { bkash: 'bKash', nagad: 'Nagad', rocket: 'Rocket' };
      const method = field('payment-method');
      const payment = settings?.payments?.[method];
      const whatsapp = internationalNumber(settings?.whatsapp);
      if (!whatsapp) {
        orderStatus.classList.add('error');
        orderStatus.textContent = 'WhatsApp নম্বর পাওয়া যায়নি। Contact পেজ থেকে আমাদের সাথে যোগাযোগ করুন।';
        return;
      }
      const lines = [
        'নতুন অর্ডার — Digital Pathshalaa',
        `Product: ${product.title}`,
        `Price: ${currency.format(product.price)}`,
        `Payment: ${methodNames[method] || method}${payment?.type ? ` (${payment.type})` : ''}`,
        `Sender number: ${field('sender-number')}`,
        `TrxID: ${field('transaction-id')}`,
        `Amount paid: ${field('amount-paid')}`,
        `Name: ${field('name')}`,
        `Phone: ${field('phone')}`,
      ];
      if (field('email')) lines.push(`Email: ${field('email')}`);
      if (field('reference')) lines.push(`Reference: ${field('reference')}`);
      if (field('message')) lines.push(`Message: ${field('message')}`);
      const text = lines.join('\n');
      const url = new URL(`https://wa.me/${whatsapp}`);
      url.searchParams.set('text', text);
      saveReceipt(product.title, field('transaction-id'), text);
      orderStatus.classList.remove('error');
      orderStatus.textContent = 'WhatsApp খুলছে… মেসেজটি Send করুন।';
      window.open(url.href, '_blank', 'noopener');
      submitButton.disabled = true;
      if (settings?.orderEmailKey) {
        const mail = new FormData();
        mail.append('access_key', settings.orderEmailKey);
        mail.append('subject', `নতুন অর্ডার: ${product.title} — ${field('name')}`);
        mail.append('from_name', 'Digital Pathshalaa Website');
        mail.append('Product', product.title);
        mail.append('Price', currency.format(product.price));
        mail.append('Payment', `${methodNames[method] || method}${payment?.type ? ` (${payment.type})` : ''}`);
        mail.append('Sender number', field('sender-number'));
        mail.append('TrxID', field('transaction-id'));
        mail.append('Amount paid', field('amount-paid'));
        mail.append('Name', field('name'));
        mail.append('Phone', field('phone'));
        mail.append('email', field('email'));
        if (field('reference')) mail.append('Reference', field('reference'));
        if (field('message')) mail.append('Message', field('message'));
        try {
          await Promise.race([
            fetch('https://api.web3forms.com/submit', { method: 'POST', body: mail, keepalive: true }),
            new Promise((resolve) => setTimeout(resolve, 4000)),
          ]);
        } catch {
          // the WhatsApp message still carries the order
        }
      }
      location.assign(catalog.action);
    });
    updateAvailability();
  }

  readJSON('/data/products.json')
    .then((products) => {
      if (catalog.dataset.catalog === 'detail') showDetail(products);
      else if (catalog.dataset.catalog === 'order') return populateOrder(products);
      else showProducts(products);
    })
    .catch(() => {
      status.textContent = 'প্রোডাক্টের তথ্য লোড হয়নি। পেজটি আবার খুলুন অথবা WhatsApp-এ যোগাযোগ করুন।';
    });
}

/* ---- PWA: service worker + install prompt ---- */
(function () {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js').catch(function () {}); });
  }
  var deferred = null;
  var btn = document.getElementById('pwa-install');
  var isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); deferred = e;
    if (btn) btn.hidden = false;
    if (!isStandalone && !sessionStorage.getItem('dp-install-dismissed') && location.pathname !== '/app/') showBanner();
  });
  function showBanner() {
    var b = document.createElement('div');
    b.className = 'pwa-banner';
    b.innerHTML = '<img src="/icons/icon-192.png" width="44" height="44" alt=""><div><strong>Digital Pathshalaa অ্যাপ</strong><span>হোম স্ক্রিনে যোগ করুন — এক ট্যাপে স্টোর</span></div><button type="button" class="button" data-pwa="install">Install</button><button type="button" class="pwa-close" aria-label="বন্ধ করুন" data-pwa="close">×</button>';
    document.body.appendChild(b);
    b.addEventListener('click', function (e) {
      var a = e.target.closest('[data-pwa]'); if (!a) return;
      if (a.dataset.pwa === 'install') doInstall();
      sessionStorage.setItem('dp-install-dismissed', '1'); b.remove();
    });
  }
  function doInstall() { if (!deferred) return; deferred.prompt(); deferred.userChoice.then(function () { deferred = null; if (btn) btn.hidden = true; }); }
  if (btn) btn.addEventListener('click', doInstall);
})();
