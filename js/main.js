import { WEB3FORMS_ACCESS_KEY } from './config.js';
import { state, buildMailtoHref, openMailDraft, sendViaWeb3Forms } from './state.js';
import { loadCatalogData } from './catalog-loader.js';
import { updateBadges, renderCart, closeCart, initCartEvents } from './cart.js';
import {
  renderCatalog,
  updatePopularCategoryCounts,
  closeProductModal,
  initCatalogEvents,
} from './catalog-ui.js';
import { closeCheckoutModal, initCheckoutEvents } from './checkout.js';

function initConsultAndContactForms() {
  const consultModal = document.getElementById('consult-modal');

  function openConsultModal(topic) {
    document.getElementById('consult-topic').value = topic || 'Підбір сантехніки';
    document.getElementById('consult-status').classList.add('hidden');
    consultModal.classList.remove('hidden');
    consultModal.classList.add('flex');
    document.body.classList.add('overflow-hidden');
  }

  function closeConsultModal() {
    consultModal.classList.add('hidden');
    consultModal.classList.remove('flex');
    document.body.classList.remove('overflow-hidden');
  }

  document.querySelectorAll('[data-open-consult]').forEach((btn) =>
    btn.addEventListener('click', () => openConsultModal(btn.getAttribute('data-open-consult')))
  );
  document.getElementById('consult-close').addEventListener('click', closeConsultModal);
  consultModal.addEventListener('click', (e) => {
    if (e.target === consultModal) closeConsultModal();
  });

  function attachLeadForm(formId, statusId, onSuccess) {
    const form = document.getElementById(formId);
    const status = document.getElementById(statusId);
    const submitBtn = form.querySelector('button[type="submit"]');
    const defaultText = submitBtn ? submitBtn.textContent : '';

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = form.querySelector('input[name="name"]').value.trim();
      const phone = form.querySelector('input[name="phone"]').value.trim();
      if (!name || phone.replace(/\D/g, '').length < 9) {
        status.textContent = 'Вкажіть, будь ласка, коректне ім’я та номер телефону.';
        status.className =
          'rounded-[6px] p-3 text-xs font-medium bg-[#ECEBEB] text-[#292E2B] border border-[#737B75]';
        return;
      }
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Надсилаємо...';
      }
      try {
        await onSuccess(name, phone, form, status);
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = defaultText;
        }
      }
    });
  }

  attachLeadForm('contact-form', 'contact-form-status', async (name, phone, form, status) => {
    const subject = `Зворотний дзвінок Hydronom — ${name}`;
    const body = `Ім’я: ${name}\n\nТелефон: ${phone}\n\nКоментар: Запит на зворотний дзвінок із сайту Hydronom.`;

    if (WEB3FORMS_ACCESS_KEY.trim()) {
      try {
        await sendViaWeb3Forms(subject, { 'Ім’я': name, Телефон: phone, Тип: 'Зворотний дзвінок' });
        status.textContent = `Дякуємо, ${name}! Запит успішно надіслано менеджеру.`;
        status.className =
          'rounded-[6px] p-3 text-xs font-medium bg-[#7F9083]/15 text-[#292E2B] border border-[#7F9083]';
        form.reset();
        return;
      } catch {}
    }

    const href = buildMailtoHref(subject, body);
    openMailDraft(subject, body);
    status.innerHTML = `Відкрито лист у поштовому клієнті. Якщо вікно пошти не з’явилось, <a href="${href}" class="underline font-semibold">натисніть тут</a> або зателефонуйте +38 (066) 505 59 56.`;
    status.className =
      'rounded-[6px] p-3 text-xs font-medium bg-[#7F9083]/15 text-[#292E2B] border border-[#7F9083]';
    form.reset();
  });

  attachLeadForm('consult-form', 'consult-status', async (name, phone, form, status) => {
    const topic = form.querySelector('input[name="topic"]').value.trim() || 'Підбір сантехніки';
    const subject = `Консультація Hydronom — ${topic}`;
    const body = `Запит: ${topic}\n\nІм’я: ${name}\n\nТелефон: ${phone}`;

    if (WEB3FORMS_ACCESS_KEY.trim()) {
      try {
        await sendViaWeb3Forms(subject, { Запит: topic, 'Ім’я': name, Телефон: phone });
        status.textContent = `Дякуємо, ${name}! Запит на підбір успішно надіслано.`;
        status.className =
          'rounded-[6px] p-3 text-xs font-medium bg-[#7F9083]/15 text-[#292E2B] border border-[#7F9083]';
        form.reset();
        setTimeout(closeConsultModal, 1800);
        return;
      } catch {}
    }

    const href = buildMailtoHref(subject, body);
    openMailDraft(subject, body);
    status.innerHTML = `Відкрито лист для консультації. Якщо пошта не відкрилась, <a href="${href}" class="underline font-semibold">надішліть вручну</a>.`;
    status.className =
      'rounded-[6px] p-3 text-xs font-medium bg-[#7F9083]/15 text-[#292E2B] border border-[#7F9083]';
    form.reset();
  });

  return { openConsultModal, closeConsultModal };
}

function initHeaderAndNavigation(closeConsultModal) {
  const contactBtn = document.getElementById('header-contact-toggle');
  const contactPopover = document.getElementById('header-contact-popover');

  contactBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = !contactPopover.classList.contains('hidden');
    contactPopover.classList.toggle('hidden', isOpen);
    contactBtn.setAttribute('aria-expanded', String(!isOpen));
  });

  document.addEventListener('click', (e) => {
    if (!contactPopover.contains(e.target) && e.target !== contactBtn) {
      contactPopover.classList.add('hidden');
      contactBtn.setAttribute('aria-expanded', 'false');
    }
  });

  document.getElementById('header-search-btn').addEventListener('click', () => {
    const input = document.getElementById('catalog-search');
    document.getElementById('catalog').scrollIntoView({ behavior: 'smooth' });
    setTimeout(() => input.focus(), 350);
  });

  document.getElementById('header-wishlist-btn').addEventListener('click', () => {
    state.favoritesOnly = !state.favoritesOnly;
    renderCatalog();
    document.getElementById('catalog').scrollIntoView({ behavior: 'smooth' });
  });

  const mobileMenuBtn = document.getElementById('mobile-menu-btn');
  const mobileMenu = document.getElementById('mobile-menu');
  const iconOpen = document.getElementById('menu-icon-open');
  const iconClose = document.getElementById('menu-icon-close');
  const toggleMobileMenu = (closeOnly = false) => {
    const open = closeOnly ? false : mobileMenu.classList.contains('hidden');
    mobileMenu.classList.toggle('hidden', !open);
    iconOpen.classList.toggle('hidden', open);
    iconClose.classList.toggle('hidden', !open);
    mobileMenuBtn.setAttribute('aria-expanded', String(open));
  };
  mobileMenuBtn.addEventListener('click', () => toggleMobileMenu());
  document
    .querySelectorAll('.mobile-nav-link')
    .forEach((l) => l.addEventListener('click', () => toggleMobileMenu(true)));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeProductModal();
      closeCart();
      closeCheckoutModal();
      closeConsultModal();
      contactPopover.classList.add('hidden');
      contactBtn.setAttribute('aria-expanded', 'false');
    }
  });
}

async function bootstrap() {
  const { openConsultModal, closeConsultModal } = initConsultAndContactForms();
  initHeaderAndNavigation(closeConsultModal);
  initCartEvents();
  initCatalogEvents(openConsultModal);
  initCheckoutEvents();

  updateBadges();
  renderCatalog();

  await loadCatalogData();
  updatePopularCategoryCounts();
  updateBadges();
  renderCatalog();
  renderCart();
}

bootstrap();
