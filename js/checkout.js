import { ORDER_API_BASE_URL, OWNER_PAYMENT_DETAILS, WEB3FORMS_ACCESS_KEY } from './config.js';
import {
  state,
  findProduct,
  saveState,
  formatPrice,
  formatPriceGrn,
  escapeHtml,
  buildMailtoHref,
  sendViaWeb3Forms,
} from './state.js';
import { showToast, updateBadges, renderCart, openCart, closeCart } from './cart.js';
import { searchNpSettlements, fetchCityWarehouses } from './novaposhta.js';

const coState = {
  step1Done: false,
  step2Done: false,
  cityRef: 'e221d642-391c-11dd-90d9-001a92567626', // м. Чернівці за замовчуванням
  cityLabel: 'м. Чернівці, Чернівецька обл.',
  warehousesCache: [],
  requestKey: '',
};

function generateRequestKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeCheckoutPhone(raw) {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('380')) {
    return `+${digits}`;
  }
  if (digits.length === 10 && digits.startsWith('0')) {
    return `+38${digits}`;
  }
  return raw.replace(/[\s()-]/g, '');
}

const isCyrillicName = (val) => /^[А-ЯІЇЄҐа-яіїєґ'’\- ]{2,}$/.test(val.trim());

function populateInlineIban() {
  document.getElementById('co-inline-recipient').textContent = OWNER_PAYMENT_DETAILS.recipient;
  document.getElementById('co-inline-edrpou').textContent = OWNER_PAYMENT_DETAILS.edrpou;
  document.getElementById('co-inline-bank').textContent = `Рахунок IBAN (${OWNER_PAYMENT_DETAILS.bank})`;
  document.getElementById('co-inline-mfo').textContent = OWNER_PAYMENT_DETAILS.mfo
    ? `МФО банку: ${OWNER_PAYMENT_DETAILS.mfo}`
    : '';
  document.getElementById('co-inline-iban').textContent = OWNER_PAYMENT_DETAILS.iban;
  document.getElementById('co-inline-purpose').textContent = OWNER_PAYMENT_DETAILS.purpose;

  const sum = state.cart.reduce((acc, entry) => {
    const p = findProduct(entry.id);
    return acc + (p ? p.price * entry.qty : 0);
  }, 0);
  document.getElementById('co-inline-iban-sum').textContent = `Сума: ${formatPriceGrn(sum)}`;
}

function syncPaymentUi() {
  const isIban = document.querySelector('input[name="co-payment-method"]:checked').value === 'iban';
  document.getElementById('co-inline-iban-panel').classList.toggle('hidden', !isIban);
  document.getElementById('co-pay-iban-box').className = `rounded-[6px] border ${
    isIban ? 'border-[#7F9083]' : 'border-[#ECEBEB]'
  } transition-colors overflow-hidden`;
  document.getElementById('co-pay-cod-box').className = `flex items-start gap-3 p-4 rounded-[6px] border ${
    !isIban ? 'border-[#292E2B] bg-[#F7F8F6]/60' : 'border-[#ECEBEB]'
  } cursor-pointer transition-colors`;
  document.getElementById('co-agree-label').textContent = isIban
    ? 'Погоджуюсь з умовами замовлення та оплатою за вказаними реквізитами IBAN.'
    : 'Погоджуюсь з умовами оформлення замовлення, оплати при отриманні та доставки.';
  if (isIban) populateInlineIban();
}

function getDeliverySummary() {
  const cityInput = document.getElementById('co-city');
  const branchInput = document.getElementById('co-branch');
  const method = document.querySelector('input[name="co-delivery-method"]:checked').value;
    if (method === 'pickup') {
      return {
        method: 'pickup',
        apiType: 'branch',
        apiCity: 'м. Чернівці',
        apiDestination: 'Самовивіз із шоуруму Hydronom (вул. Шухевича, 7)',
        valid: true,
        label: 'Самовивіз із шоуруму Hydronom (м. Чернівці, вул. Шухевича, 7)',
        costLabel: 'Безкоштовно',
      };
    }
    const subtype = document.querySelector('input[name="co-np-subtype"]:checked').value;
    const city = cityInput.value.trim();
    const branch = branchInput.value.trim();
    const apiType =
      subtype === 'У поштомат' ? 'postomat' : subtype === 'Кур’єром' || subtype === "Кур'єром" ? 'courier' : 'branch';
    return {
      method: 'np',
      apiType,
      apiCity: city,
      apiDestination: branch,
      valid: city.length >= 2 && branch.length >= 1,
      label: `Нова Пошта (${subtype}): ${city}, ${branch}`,
      costLabel: 'за тарифами НП',
    };
}

function renderCheckoutSummary() {
  const itemsWrap = document.getElementById('co-summary-items');
  const countLabel = document.getElementById('co-summary-count');
  const totalQty = state.cart.reduce((s, i) => s + i.qty, 0);
  countLabel.textContent = `${totalQty} товар${totalQty === 1 ? '' : totalQty >= 2 && totalQty <= 4 ? 'и' : 'ів'}`;

  let sum = 0;
  itemsWrap.innerHTML = state.cart
    .map((entry) => {
      const p = findProduct(entry.id);
      if (!p) return '';
      const line = p.price * entry.qty;
      sum += line;
      return `
      <div class="flex items-center gap-3 text-xs">
        <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" onerror="this.onerror=null;this.src='./assets/faucet-chrome.jpg'" class="w-12 h-12 rounded-[4px] border border-[#ECEBEB] object-contain bg-[#FFFFFF] p-1 shrink-0" />
        <div class="flex-1 min-w-0">
          <p class="font-medium text-[#292E2B] truncate">${escapeHtml(p.name)}</p>
          <p class="text-[#737B75]">${escapeHtml(entry.color)} × ${entry.qty}</p>
        </div>
        <span class="font-semibold text-[#292E2B] shrink-0">${formatPrice(line)}</span>
      </div>`;
    })
    .join('');

  document.getElementById('co-sum-subtotal').textContent = formatPrice(sum);
  document.getElementById('co-sum-total').textContent = formatPrice(sum);
  document.getElementById('co-sum-delivery').textContent = getDeliverySummary().costLabel;
  populateInlineIban();
}

export function closeCheckoutModal() {
  const checkoutModal = document.getElementById('checkout-modal');
  checkoutModal.classList.add('hidden');
  checkoutModal.classList.remove('flex');
  document.body.classList.remove('overflow-hidden');
}

export function initCheckoutEvents() {
  const checkoutModal = document.getElementById('checkout-modal');
  const coFormView = document.getElementById('co-form-view');
  const coSuccessView = document.getElementById('co-success-view');
  const cityInput = document.getElementById('co-city');
  const cityDropdown = document.getElementById('co-city-dropdown');
  const branchInput = document.getElementById('co-branch');
  const branchDropdown = document.getElementById('co-branch-dropdown');
  const branchToggleBtn = document.getElementById('co-branch-toggle-btn');

  const bindCopyBtn = (btnId, getValue) => {
    const btn = document.getElementById(btnId);
    if (!btn) return;
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(getValue());
        showToast('Скопійовано в буфер обміну');
      } catch {
        showToast('Виділіть текст для копіювання');
      }
    });
  };
  bindCopyBtn('co-copy-recipient', () => OWNER_PAYMENT_DETAILS.recipient);
  bindCopyBtn('co-copy-edrpou', () => OWNER_PAYMENT_DETAILS.edrpou);
  bindCopyBtn('co-copy-iban', () => OWNER_PAYMENT_DETAILS.iban);
  bindCopyBtn('co-copy-purpose', () => OWNER_PAYMENT_DETAILS.purpose);

  function renderBranchDropdown(list) {
    if (!list || list.length === 0) {
      branchDropdown.innerHTML =
        '<div class="px-3.5 py-2.5 text-xs text-[#737B75]">Відділень за запитом не знайдено — змініть пошук або введіть вручну</div>';
      return;
    }
    branchDropdown.innerHTML = list
      .map(
        (w) => `
      <button type="button" data-branch-desc="${escapeHtml(w.Description)}" class="w-full text-left px-3.5 py-2.5 hover:bg-[#F7F8F6] text-[#292E2B] leading-snug">
        ${escapeHtml(w.Description)}
      </button>`
      )
      .join('');

    branchDropdown.querySelectorAll('[data-branch-desc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        branchInput.value = btn.getAttribute('data-branch-desc');
        branchDropdown.classList.add('hidden');
        document.getElementById('co-step2-err').classList.add('hidden');
      });
    });
  }

  async function loadNpBranches(findQuery = '') {
    const subtype = document.querySelector('input[name="co-np-subtype"]:checked').value;
    if (subtype === 'Кур’єром' || !coState.cityRef) {
      branchDropdown.classList.add('hidden');
      return;
    }
    branchDropdown.innerHTML =
      '<div class="px-3.5 py-2.5 text-xs text-[#737B75]">Завантаження відділень Нової Пошти...</div>';
    try {
      const filtered = await fetchCityWarehouses(coState.cityRef, findQuery, subtype);
      coState.warehousesCache = filtered;
      renderBranchDropdown(filtered);
    } catch {
      branchDropdown.innerHTML =
        '<div class="px-3.5 py-2.5 text-xs text-[#737B75]">Введіть номер відділення вручну</div>';
    }
  }

  async function selectNpCity(cityRef, presentName) {
    coState.cityRef = cityRef;
    coState.cityLabel = presentName;
    cityInput.value = presentName;
    cityDropdown.classList.add('hidden');
    branchInput.value = '';
    await loadNpBranches('');
    const subtype = document.querySelector('input[name="co-np-subtype"]:checked').value;
    if (subtype !== 'Кур’єром') {
      renderBranchDropdown(coState.warehousesCache);
      branchDropdown.classList.remove('hidden');
    }
  }

  let cityTimer = null;
  async function handleCitySearch(query) {
    if (query.trim().length < 2) {
      cityDropdown.classList.add('hidden');
      return;
    }
    try {
      const settlements = await searchNpSettlements(query, 20);
      if (settlements.length === 0) {
        cityDropdown.innerHTML =
          '<div class="px-3.5 py-2.5 text-xs text-[#737B75]">Населений пункт не знайдено</div>';
        cityDropdown.classList.remove('hidden');
        return;
      }
      cityDropdown.innerHTML = settlements
        .map(
          (a) => `
        <button type="button" data-city-ref="${escapeHtml(a.DeliveryCity)}" data-city-present="${escapeHtml(a.Present)}" class="w-full text-left px-3.5 py-2.5 hover:bg-[#F7F8F6] text-[#292E2B] flex items-center justify-between gap-2">
          <span>${escapeHtml(a.Present)}</span>
          <span class="text-[11px] text-[#737B75] shrink-0">${a.Warehouses} відд.</span>
        </button>`
        )
        .join('');
      cityDropdown.classList.remove('hidden');

      cityDropdown.querySelectorAll('[data-city-ref]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          selectNpCity(btn.getAttribute('data-city-ref'), btn.getAttribute('data-city-present'));
        });
      });
    } catch {
      cityDropdown.classList.add('hidden');
    }
  }

  cityInput.addEventListener('input', () => {
    coState.cityRef = '';
    clearTimeout(cityTimer);
    cityTimer = setTimeout(() => handleCitySearch(cityInput.value), 250);
  });
  cityInput.addEventListener('focus', () => {
    if (cityInput.value.trim().length >= 2) handleCitySearch(cityInput.value);
  });

  let branchTimer = null;
  branchInput.addEventListener('focus', async () => {
    const subtype = document.querySelector('input[name="co-np-subtype"]:checked').value;
    if (subtype === 'Кур’єром') return;
    branchDropdown.classList.remove('hidden');
    await loadNpBranches(branchInput.value);
  });
  branchInput.addEventListener('input', () => {
    const subtype = document.querySelector('input[name="co-np-subtype"]:checked').value;
    if (subtype === 'Кур’єром') return;
    branchDropdown.classList.remove('hidden');
    clearTimeout(branchTimer);
    branchTimer = setTimeout(() => loadNpBranches(branchInput.value), 250);
  });
  branchToggleBtn.addEventListener('click', async (e) => {
    e.stopPropagation();
    const subtype = document.querySelector('input[name="co-np-subtype"]:checked').value;
    if (subtype === 'Кур’єром') return;
    const willOpen = branchDropdown.classList.contains('hidden');
    if (willOpen) {
      branchDropdown.classList.remove('hidden');
      await loadNpBranches('');
    } else {
      branchDropdown.classList.add('hidden');
    }
  });

  document.addEventListener('click', (e) => {
    if (!cityDropdown.contains(e.target) && e.target !== cityInput) cityDropdown.classList.add('hidden');
    if (!branchDropdown.contains(e.target) && e.target !== branchInput && !branchToggleBtn.contains(e.target)) {
      branchDropdown.classList.add('hidden');
    }
  });

  function validateStep1() {
    const phone = document.getElementById('co-phone').value.trim();
    const last = document.getElementById('co-lastname').value.trim();
    const first = document.getElementById('co-firstname').value.trim();
    const err = document.getElementById('co-step1-err');

    if (phone.replace(/\D/g, '').length < 10) {
      err.textContent = 'Введіть коректний номер телефону (+380...).';
      err.classList.remove('hidden');
      return false;
    }
    if (!isCyrillicName(last) || !isCyrillicName(first)) {
      err.textContent = 'Введіть прізвище та ім’я кирилицею (мінімум 2 літери).';
      err.classList.remove('hidden');
      return false;
    }
    err.classList.add('hidden');
    coState.step1Done = true;
    document.getElementById('co-step1-summary').textContent = `${last} ${first} · ${phone}`;
    return true;
  }

  function validateStep2() {
    const info = getDeliverySummary();
    const err = document.getElementById('co-step2-err');
    if (!info.valid) {
      err.textContent = 'Оберіть населений пункт та відділення / поштомат / адресу доставки.';
      err.classList.remove('hidden');
      return false;
    }
    err.classList.add('hidden');
    coState.step2Done = true;
    document.getElementById('co-step2-summary').textContent = info.label;
    document.getElementById('co-sum-delivery').textContent = info.costLabel;
    return true;
  }

  function openCheckoutModal() {
    if (state.cart.length === 0) return;
    coState.requestKey = generateRequestKey();
    closeCart();
    coFormView.classList.remove('hidden');
    coSuccessView.classList.add('hidden');
    document.getElementById('co-submit-err').classList.add('hidden');
    renderCheckoutSummary();
    syncPaymentUi();
    checkoutModal.classList.remove('hidden');
    checkoutModal.classList.add('flex');
    document.body.classList.add('overflow-hidden');
    loadNpBranches('');
  }

  document.getElementById('open-checkout-modal-btn').addEventListener('click', openCheckoutModal);
  document.getElementById('co-close-btn').addEventListener('click', closeCheckoutModal);
  document.getElementById('co-back-to-cart').addEventListener('click', () => {
    closeCheckoutModal();
    openCart();
  });
  checkoutModal.addEventListener('click', (e) => {
    if (e.target === checkoutModal) closeCheckoutModal();
  });

  document.getElementById('co-step1-next').addEventListener('click', () => {
    if (validateStep1()) {
      document.getElementById('co-step1-body').classList.add('hidden');
      document.getElementById('co-step1-summary').classList.remove('hidden');
      document.getElementById('co-step1-edit').classList.remove('hidden');
      document.getElementById('co-step1-badge').className =
        'w-6 h-6 rounded-full bg-[#7F9083] text-white text-xs font-semibold flex items-center justify-center';
      document.getElementById('co-step2-card').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  });
  document.getElementById('co-step1-edit').addEventListener('click', () => {
    document.getElementById('co-step1-body').classList.remove('hidden');
    document.getElementById('co-step1-summary').classList.add('hidden');
    document.getElementById('co-step1-edit').classList.add('hidden');
    document.getElementById('co-step1-badge').className =
      'w-6 h-6 rounded-full bg-[#292E2B] text-white text-xs font-semibold flex items-center justify-center';
  });

  document.getElementById('co-step2-next').addEventListener('click', () => {
    if (validateStep2()) {
      document.getElementById('co-step2-body').classList.add('hidden');
      document.getElementById('co-step2-summary').classList.remove('hidden');
      document.getElementById('co-step2-edit').classList.remove('hidden');
      document.getElementById('co-step2-badge').className =
        'w-6 h-6 rounded-full bg-[#7F9083] text-white text-xs font-semibold flex items-center justify-center';
      document.getElementById('co-step3-card').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  });
  document.getElementById('co-step2-edit').addEventListener('click', () => {
    document.getElementById('co-step2-body').classList.remove('hidden');
    document.getElementById('co-step2-summary').classList.add('hidden');
    document.getElementById('co-step2-edit').classList.add('hidden');
    document.getElementById('co-step2-badge').className =
      'w-6 h-6 rounded-full bg-[#292E2B] text-white text-xs font-semibold flex items-center justify-center';
  });

  document.querySelectorAll('input[name="co-delivery-method"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      const isNp = radio.value === 'np' && radio.checked;
      document.getElementById('co-np-fields').classList.toggle('hidden', !isNp);
      document.getElementById('co-np-box').className = `rounded-[6px] border ${
        isNp ? 'border-[#292E2B]' : 'border-[#ECEBEB]'
      } p-4 space-y-3.5`;
      document.getElementById('co-pickup-box').className = `rounded-[6px] border ${
        !isNp ? 'border-[#292E2B]' : 'border-[#ECEBEB]'
      } p-4`;
      document.getElementById('co-sum-delivery').textContent = isNp ? 'за тарифами НП' : 'Безкоштовно';
    });
  });

  document.querySelectorAll('input[name="co-np-subtype"]').forEach((radio) => {
    radio.addEventListener('change', async () => {
      const label = document.getElementById('co-branch-label');
      branchInput.value = '';
      if (radio.value === 'У поштомат') {
        label.innerHTML = 'Поштомат Нової Пошти <span class="text-[#7F9083]">*</span>';
        branchInput.placeholder = 'Оберіть поштомат зі списку або введіть номер / вулицю...';
        branchToggleBtn.classList.remove('hidden');
        await loadNpBranches('');
      } else if (radio.value === 'Кур’єром') {
        label.innerHTML = 'Вулиця, будинок, квартира <span class="text-[#7F9083]">*</span>';
        branchInput.placeholder = 'Наприклад: вул. Головна, 25, кв. 10';
        branchToggleBtn.classList.add('hidden');
        branchDropdown.classList.add('hidden');
      } else {
        label.innerHTML = 'Відділення Нової Пошти <span class="text-[#7F9083]">*</span>';
        branchInput.placeholder = 'Оберіть відділення зі списку або введіть номер / вулицю...';
        branchToggleBtn.classList.remove('hidden');
        await loadNpBranches('');
      }
    });
  });

  document.querySelectorAll('[data-quick-city]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const cityName = btn.getAttribute('data-quick-city');
      cityInput.value = cityName;
      try {
        const list = await searchNpSettlements(cityName, 5);
        if (list[0] && list[0].DeliveryCity) {
          await selectNpCity(list[0].DeliveryCity, list[0].Present);
          return;
        }
      } catch {}
      branchInput.focus();
    });
  });

  document.querySelectorAll('input[name="co-payment-method"]').forEach((radio) => {
    radio.addEventListener('change', syncPaymentUi);
  });

  document.getElementById('co-comment-toggle').addEventListener('click', () => {
    document.getElementById('co-comment-wrap').classList.toggle('hidden');
    document.getElementById('co-comment-chevron').classList.toggle('rotate-180');
  });

  document.getElementById('co-confirm-btn').addEventListener('click', async () => {
    const errEl = document.getElementById('co-submit-err');
    if (!validateStep1()) {
      document.getElementById('co-step1-body').classList.remove('hidden');
      errEl.textContent = 'Заповніть, будь ласка, контактні дані (Крок 1).';
      errEl.classList.remove('hidden');
      return;
    }
    if (!validateStep2()) {
      document.getElementById('co-step2-body').classList.remove('hidden');
      errEl.textContent = 'Оберіть населений пункт та відділення / адресу доставки (Крок 2).';
      errEl.classList.remove('hidden');
      return;
    }
    if (!document.getElementById('co-agree-checkbox').checked) {
      errEl.textContent = 'Для продовження підтвердіть згоду з умовами замовлення.';
      errEl.classList.remove('hidden');
      return;
    }
    errEl.classList.add('hidden');

    const confirmBtn = document.getElementById('co-confirm-btn');
    confirmBtn.disabled = true;
    confirmBtn.textContent = 'Оформлюємо...';

    let orderNumberLabel = `#HD-${Math.floor(1000 + Math.random() * 9000)}`;
    const rawPhone = document.getElementById('co-phone').value.trim();
    const phone = normalizeCheckoutPhone(rawPhone);
    const last = document.getElementById('co-lastname').value.trim();
    const first = document.getElementById('co-firstname').value.trim();
    const fullName = `${last} ${first}`;
    const delInfo = getDeliverySummary();
    const payMethod = document.querySelector('input[name="co-payment-method"]:checked').value;
    const isIban = payMethod === 'iban';
    const payText = isIban ? 'Оплата за реквізитами (IBAN)' : 'Післяплата (накладений платіж)';
    const comment = document.getElementById('co-comment').value.trim();
    const paymentPurpose = OWNER_PAYMENT_DETAILS.purpose;

    const itemsLines = [];
    const apiItemsMap = new Map();
    let totalSum = 0;
    state.cart.forEach((entry) => {
      const p = findProduct(entry.id);
      if (!p) return;
      const lineSum = p.price * entry.qty;
      totalSum += lineSum;
      itemsLines.push(`${p.name} (${p.sku}) — ${entry.color} × ${entry.qty} — ${formatPriceGrn(lineSum)}`);
      apiItemsMap.set(p.sku, (apiItemsMap.get(p.sku) || 0) + entry.qty);
    });

    let sentAutomatically = false;
    if (ORDER_API_BASE_URL) {
      try {
        const apiRes = await fetch(`${ORDER_API_BASE_URL.replace(/\/$/, '')}/api/orders`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            requestKey: coState.requestKey || generateRequestKey(),
            customer: {
              phone,
              lastName: last,
              firstName: first,
            },
            delivery: {
              type: delInfo.apiType,
              city: delInfo.apiCity,
              destination: delInfo.apiDestination,
            },
            payment: {
              method: isIban ? 'iban' : 'cod',
            },
            items: Array.from(apiItemsMap.entries()).map(([productId, quantity]) => ({
              productId,
              quantity,
            })),
          }),
        });

        const apiData = await apiRes.json().catch(() => null);
        if (apiRes.status === 400 && apiData && apiData.error) {
          confirmBtn.disabled = false;
          confirmBtn.textContent = 'Замовлення підтверджую';
          errEl.textContent = apiData.error;
          errEl.classList.remove('hidden');
          return;
        }

        if (apiRes.ok && apiData && apiData.ok) {
          orderNumberLabel = `№${String(apiData.orderId).padStart(4, '0')}`;
          if (typeof apiData.totalAmount === 'number') {
            totalSum = apiData.totalAmount;
          }
          sentAutomatically = true;
        }
      } catch {}
    }

    const subject = `Замовлення Hydronom ${orderNumberLabel}`;
    const plainSummary = [
      subject,
      '',
      itemsLines.join('\n'),
      `Орієнтовна сума: ${formatPriceGrn(totalSum)}`,
      '',
      `Отримувач: ${fullName}`,
      `Телефон: ${phone}`,
      `Доставка: ${delInfo.label}`,
      `Оплата: ${payText}`,
      ...(isIban ? [`Призначення платежу: ${paymentPurpose}`] : []),
      ...(comment ? [`Коментар: ${comment}`] : []),
    ].join('\n');

    if (WEB3FORMS_ACCESS_KEY.trim()) {
      try {
        await sendViaWeb3Forms(subject, {
          Замовлення: itemsLines.join('\n'),
          'Орієнтовна сума': formatPriceGrn(totalSum),
          'Ім’я та прізвище': fullName,
          Телефон: phone,
          Доставка: delInfo.label,
          Оплата: payText,
          'Призначення платежу': isIban ? paymentPurpose : '—',
          Коментар: comment || '—',
        });
        sentAutomatically = true;
      } catch {}
    }

    confirmBtn.disabled = false;
    confirmBtn.textContent = 'Замовлення підтверджую';

    const mailHref = buildMailtoHref(subject, plainSummary);
    state.cart = [];
    saveState();
    updateBadges();
    renderCart();

    coFormView.classList.add('hidden');
    coSuccessView.classList.remove('hidden');

    const ibanCardHtml = isIban
      ? `
      <div class="rounded-[8px] bg-[#FFFFFF] border-2 border-[#7F9083] p-5 sm:p-6 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#ECEBEB]">
          <div>
            <p class="text-xs tracking-[0.08em] text-[#7F9083] font-medium">РЕКВІЗИТИ ДЛЯ ОПЛАТИ ЗА IBAN</p>
            <h4 class="font-display font-medium text-lg text-[#292E2B] mt-0.5">Сплатіть у додатку вашого банку</h4>
          </div>
          <span class="text-sm font-semibold text-[#292E2B] bg-[#F7F8F6] border border-[#ECEBEB] px-3 py-1.5 rounded-[6px]">
            Сума: ${formatPriceGrn(totalSum)}
          </span>
        </div>

        <div class="grid sm:grid-cols-2 gap-3 text-sm">
          <div class="rounded-[6px] bg-[#F7F8F6] p-3.5 flex items-center justify-between gap-2">
            <div class="min-w-0">
              <p class="text-[11px] text-[#737B75]">Отримувач</p>
              <p class="font-medium text-[#292E2B] break-words leading-snug">${escapeHtml(OWNER_PAYMENT_DETAILS.recipient)}</p>
            </div>
            <button type="button" data-copy-val="${escapeHtml(OWNER_PAYMENT_DETAILS.recipient)}" class="px-2.5 py-1 rounded-[4px] bg-[#FFFFFF] border border-[#ECEBEB] hover:border-[#292E2B] text-xs font-medium text-[#292E2B] shrink-0">
              Копіювати
            </button>
          </div>

          <div class="rounded-[6px] bg-[#F7F8F6] p-3.5 flex items-center justify-between gap-2">
            <div class="min-w-0">
              <p class="text-[11px] text-[#737B75]">Код отримувача (ЄДРПОУ / ІПН)</p>
              <p class="font-medium text-[#292E2B] font-mono">${escapeHtml(OWNER_PAYMENT_DETAILS.edrpou)}</p>
            </div>
            <button type="button" data-copy-val="${escapeHtml(OWNER_PAYMENT_DETAILS.edrpou)}" class="px-2.5 py-1 rounded-[4px] bg-[#FFFFFF] border border-[#ECEBEB] hover:border-[#292E2B] text-xs font-medium text-[#292E2B] shrink-0">
              Копіювати
            </button>
          </div>
        </div>

        <div class="rounded-[6px] bg-[#F7F8F6] p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div class="min-w-0">
            <p class="text-[11px] text-[#737B75]">Рахунок IBAN (${escapeHtml(OWNER_PAYMENT_DETAILS.bank)})</p>
            <p class="font-semibold text-sm sm:text-base text-[#292E2B] font-mono break-all">${escapeHtml(OWNER_PAYMENT_DETAILS.iban)}</p>
            ${OWNER_PAYMENT_DETAILS.mfo ? `<p class="text-[11px] text-[#737B75] mt-0.5">МФО банку: ${escapeHtml(OWNER_PAYMENT_DETAILS.mfo)}</p>` : ''}
          </div>
          <button type="button" data-copy-val="${escapeHtml(OWNER_PAYMENT_DETAILS.iban)}" class="px-3 py-1.5 rounded-[4px] bg-[#292E2B] text-white text-xs font-medium shrink-0">
            Копіювати IBAN
          </button>
        </div>

        <div class="rounded-[6px] bg-[#7F9083]/12 border border-[#7F9083]/40 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div class="min-w-0">
            <p class="text-[11px] text-[#737B75]">Призначення платежу (обов’язково вкажіть під час переказу)</p>
            <p class="font-semibold text-sm text-[#292E2B]">${escapeHtml(paymentPurpose)}</p>
          </div>
          <button type="button" data-copy-val="${escapeHtml(paymentPurpose)}" class="px-3 py-1.5 rounded-[4px] bg-[#7F9083] hover:bg-[#6f8073] text-white text-xs font-medium shrink-0">
            Копіювати призначення
          </button>
        </div>
      </div>`
      : '';

    coSuccessView.innerHTML = `
      <div class="max-w-3xl mx-auto space-y-5">
        <div class="rounded-[8px] bg-[#FFFFFF] border border-[#ECEBEB] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div class="space-y-1">
            <div class="inline-flex items-center gap-2 text-xs font-medium text-[#7F9083]">
              <span class="w-2 h-2 rounded-full bg-[#7F9083]"></span>
              <span>ЗАМОВЛЕННЯ ПРИЙНЯТО</span>
            </div>
            <h4 class="font-display font-medium text-xl sm:text-2xl text-[#292E2B]">
              Дякуємо, ${escapeHtml(first)}! Номер замовлення ${escapeHtml(orderNumberLabel)}
            </h4>
            <p class="text-xs sm:text-sm text-[#737B75]">
              ${
                sentAutomatically
                  ? `Дані замовлення автоматично відправлено менеджеру Hydronom. Зв’яжемося з вами за номером ${escapeHtml(phone)}.`
                  : `Менеджер зв’яжеться з вами за номером ${escapeHtml(phone)}. Нижче можна надіслати копію заявки на пошту або скопіювати її.`
              }
            </p>
          </div>
        </div>

        ${ibanCardHtml}

        <div class="rounded-[8px] bg-[#FFFFFF] border border-[#ECEBEB] p-5 space-y-3">
          <p class="text-xs font-medium text-[#737B75]">Деталі вашого замовлення</p>
          <pre class="whitespace-pre-wrap font-sans text-xs text-[#292E2B] bg-[#F7F8F6] border border-[#ECEBEB] rounded-[6px] p-3.5 leading-relaxed">${escapeHtml(plainSummary)}</pre>
          <div class="flex flex-wrap gap-2.5 pt-1">
            ${
              sentAutomatically
                ? ''
                : `<a href="${mailHref}" class="px-4 py-2.5 rounded-[6px] bg-[#292E2B] hover:bg-[#1a1e1c] text-white text-xs sm:text-sm font-medium transition-colors">Надіслати замовлення на пошту</a>`
            }
            <button type="button" id="co-copy-all-btn" class="px-4 py-2.5 rounded-[6px] border border-[#292E2B] text-[#292E2B] hover:bg-[#F7F8F6] text-xs sm:text-sm font-medium transition-colors">
              Скопіювати деталі замовлення
            </button>
            <button type="button" id="co-done-close-btn" class="px-4 py-2.5 rounded-[6px] bg-[#F7F8F6] hover:bg-[#ECEBEB] text-[#737B75] hover:text-[#292E2B] text-xs sm:text-sm font-medium transition-colors ml-auto">
              Повернутися до каталогу
            </button>
          </div>
        </div>
      </div>`;

    coSuccessView.querySelectorAll('[data-copy-val]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const val = btn.getAttribute('data-copy-val');
        try {
          await navigator.clipboard.writeText(val);
          showToast('Скопійовано в буфер обміну');
        } catch {
          showToast('Виділіть текст для копіювання');
        }
      });
    });

    document.getElementById('co-copy-all-btn').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(plainSummary);
        showToast('Текст замовлення скопійовано');
      } catch {
        showToast('Виділіть текст вище');
      }
    });

    document.getElementById('co-done-close-btn').addEventListener('click', closeCheckoutModal);
  });
}
