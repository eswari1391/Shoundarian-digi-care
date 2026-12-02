document.addEventListener('DOMContentLoaded', () => {
  const $ = id => document.getElementById(id);
  const nav = $('nav');
  const menuToggle = $('menuToggle');
  const header = $('header');
  const scrollProgress = $('scrollProgress');
  const form = $('bookingForm');
  const fields = $('formFields');
  const status = $('formStatus');
  const signInButton = $('googleSignInBtn');
  const signOutButton = $('signOutBtn');
  const signedUser = $('signedUser');
  const email = $('email');
  let auth;
  let db;
  let currentUser = null;

  const firebaseConfig = {
    apiKey: "AIzaSyCLtFkkpS3ZmbM5FpM_3siZZBXY3uTffZM",
    authDomain: "shoundarian-digi-care.firebaseapp.com",
    projectId:  "shoundarian-digi-care",
    storageBucket: "shoundarian-digi-care.firebasestorage.app",
    messagingSenderId: "375335117378",
    appId: "1:375335117378:web:1fb4e4af744ffc784bc3db"
  };

  const SHEET_URL = 'https://script.google.com/macros/s/AKfycbxOa9RuVzUGPSyZPJASWgEIYb1xyZ5WZjpxyZsA26QQd0plCOCJtLa9wlecKf82ciPJ/exec';

  function withTimeout(promise, ms, timeoutMessage) {
    let timer;
    return Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(timeoutMessage)), ms);
      })
    ]).finally(() => clearTimeout(timer));
  }

  function message(text, error = false) {
    status.textContent = text;
    status.style.color = error ? '#ff9696' : 'var(--cyan)';  
  }

  function getFriendlyError(error, fallback) {
    const code = error && error.code ? error.code : '';
    const msg = error && error.message ? error.message.toLowerCase() : '';

    if (code === 'auth/unauthorized-domain') {
      return 'Indha domain Firebase la authorize aagala. Authorized domains la add pannunga.';
    }
    if (code === 'auth/popup-blocked') {
      return 'Popup block aagirukku, allow pannunga.';
    }
    if (code === 'permission-denied') {
      return 'Permission denied. Firestore rules publish aagiyirukka nu check pannunga.';
    }
    if (msg.includes('timed out')) {
      return 'Database response late aagudhu. Firebase la Firestore database create/enable aagiyirukka nu check pannunga.';
    }
    if (
      !navigator.onLine ||
      code === 'auth/network-request-failed' ||
      code === 'unavailable' ||
      msg.includes('network') ||
      msg.includes('failed to fetch')
    ) {
      return 'Internet check pannunga.';
    }
    return fallback;
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  async function initFirebase() {
    if (
      !firebaseConfig.apiKey ||
      firebaseConfig.apiKey.startsWith('YOUR_') ||
      firebaseConfig.apiKey.startsWith('[PASTE_')
    ) {
      message('Add your Firebase configuration to enable sign-in.', true);
      return;
    }

    try {
      await loadScript('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
      await loadScript('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js');
      await loadScript('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js');

      firebase.initializeApp(firebaseConfig);
      auth = firebase.auth();
      db = firebase.firestore();
      auth.onAuthStateChanged(updateUser);
    } catch (error) {
      message(getFriendlyError(error, 'Authentication could not be loaded.'), true);
      console.error(error);
    }
  }

  function updateUser(user) {
    currentUser = user;

    if (!user) {
      signedUser.hidden = true;
      signInButton.hidden = false;
      fields.disabled = true;
      $('authHint').textContent = '① Sign in with Google to unlock the booking form.';
      email.value = '';
      return;
    }

    const name = user.displayName || 'Google User';
    const firstName = name.split(' ')[0];

    $('userName').textContent = name;
    $('userEmail').textContent = user.email || '';
    $('firstName').value = firstName;
    email.value = user.email || '';
    $('userAvatar').textContent = firstName.charAt(0).toUpperCase();

    if (user.photoURL) {
      $('userAvatar').style.backgroundImage = `url("${user.photoURL}")`;
      $('userAvatar').style.backgroundSize = 'cover';
      $('userAvatar').textContent = '';
    }

    signedUser.hidden = false;
    signInButton.hidden = true;
    fields.disabled = false;
    $('authHint').textContent = '✓ You are signed in. Complete your project request.';
  }

  async function signIn() {
    if (!auth) {
      message('Firebase is not configured yet.', true);
      return;
    }

    try {
      const provider = new firebase.auth.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await auth.signInWithPopup(provider);
      document.querySelector('#contact').scrollIntoView({ behavior: 'smooth' });
    } catch (error) {
      if (error.code !== 'auth/popup-closed-by-user') {
        message(getFriendlyError(error, error.message || 'Sign-in failed. Please try again.'), true);
      }
    }
  }

  function openBooking(service = '') {
    document.querySelector('#contact').scrollIntoView({ behavior: 'smooth' });

    setTimeout(() => {
      if (service) $('service').value = service;
      if (!currentUser) signIn();
    }, 500);
  }

  function updateScrollChrome() {
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const progress = scrollable > 0 ? (window.scrollY / scrollable) * 100 : 0;
    scrollProgress.style.width = `${progress}%`;
    header.classList.toggle('scrolled', window.scrollY > 18);
  }

  menuToggle.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    menuToggle.setAttribute('aria-expanded', String(open));
  });

  document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', () => nav.classList.remove('open'));
  });

  document.querySelectorAll('[data-book]').forEach(button => {
    button.addEventListener('click', () => openBooking());
  });

  document.querySelectorAll('[data-service]').forEach(button => {
    button.addEventListener('click', () => openBooking(button.dataset.service));
  });

  signInButton.addEventListener('click', signIn);

  signOutButton.addEventListener('click', async () => {
    if (!auth) return;
    try {
      await auth.signOut();
      form.reset();
      message('');
    } catch (error) {
      message(getFriendlyError(error, 'Could not sign out. Please try again.'), true);
      console.error(error);
    }
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();

    if (!currentUser || !db) {
      message('Please sign in with Google first.', true);
      return;
    }

    const firstName = $('firstName').value.trim();
    const lastName = $('lastName').value.trim();
    const phone = $('phone').value.trim();
    const service = $('service').value.trim();
    const details = $('message').value.trim();
    const phoneDigits = phone.replace(/\D/g, '');

    if (!firstName) {
      message('Please enter your first name.', true);
      return;
    }
    if (!lastName) {
      message('Please enter your last name.', true);
      return;
    }
    if (phoneDigits.length < 10) {
      message('Please enter a valid phone number with at least 10 digits.', true);
      return;
    }
    if (!service) {
      message('Please choose a service.', true);
      return;
    }

    const button = $('submitBooking');
    button.disabled = true;
    button.textContent = 'Sending...';

    const booking = {
      userId: currentUser.uid,
      userName: currentUser.displayName || '',
      userEmail: currentUser.email || '',
      firstName,
      lastName,
      phone,
      service,
      message: details,
      status: 'new',
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    };

    try {
      await withTimeout(
        db.collection('bookingRequests').add(booking),
        12000,
        'Firestore write timed out.'
      );

      try {
        if (!SHEET_URL || SHEET_URL.startsWith('[PASTE_')) {
          throw new Error('SHEET_URL is not configured.');
        }

        const idToken = await currentUser.getIdToken();
        const controller = new AbortController();
        const sheetTimer = setTimeout(() => controller.abort(), 12000);
        let response;

        try {
          response = await fetch(SHEET_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            signal: controller.signal,
            body: JSON.stringify({
              idToken,
              firstName,
              lastName,
              phone,
              service,
              message: details
            })
          });
        } finally {
          clearTimeout(sheetTimer);
        }

        const rawText = await response.text();
        let sheetResult = null;
        try {
          sheetResult = JSON.parse(rawText);
        } catch {
          // Ignore non-JSON response body
        }

        if (!response.ok || (sheetResult && sheetResult.ok === false)) {
          throw new Error((sheetResult && sheetResult.error) || `Sheet sync failed with status ${response.status}`);
        }
      } catch (sheetError) {
        console.error('Google Sheet sync failed:', sheetError);
      }

      form.reset();
      email.value = currentUser.email || '';
      message('Your project request was sent successfully.');
    } catch (error) {
      message(getFriendlyError(error, 'Could not send your request. Please try again.'), true);
      console.error(error);
    } finally {
      button.disabled = false;
      button.innerHTML = 'Send project request <span>→</span>';
    }
  });

  const sections = document.querySelectorAll('.page-section');
  const links = document.querySelectorAll('.nav-link');

  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        links.forEach(link => {
          link.classList.toggle('active', link.getAttribute('href') === `#${entry.target.id}`);
        });
      }
    });
  }, { rootMargin: '-35% 0px -55% 0px' });

  sections.forEach(section => observer.observe(section));
  window.addEventListener('scroll', updateScrollChrome, { passive: true });
  window.addEventListener('resize', updateScrollChrome);
  updateScrollChrome();

  const heroArt = document.querySelector('.hero-art');
  if (heroArt && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    heroArt.addEventListener('pointermove', event => {
      const bounds = heroArt.getBoundingClientRect();
      const x = ((event.clientX - bounds.left) / bounds.width) * 100;
      const y = ((event.clientY - bounds.top) / bounds.height) * 100;
      heroArt.style.setProperty('--mouse-x', `${x}%`);
      heroArt.style.setProperty('--mouse-y', `${y}%`);
    });
    heroArt.addEventListener('pointerleave', () => {
      heroArt.style.setProperty('--mouse-x', '50%');
      heroArt.style.setProperty('--mouse-y', '50%');
    });
  }

  const motionItems = document.querySelectorAll('.section-heading, .service-card, .content-grid article, .about-visual, .about-copy, .contact-intro, .contact-panel, footer');
  motionItems.forEach(item => item.classList.add('reveal-item'));

  const motionObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        motionObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  motionItems.forEach(item => motionObserver.observe(item));

  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && window.matchMedia('(pointer: fine)').matches) {
    document.querySelectorAll('.service-card, .content-grid article').forEach(card => {
      card.addEventListener('pointermove', event => {
        const bounds = card.getBoundingClientRect();
        const x = ((event.clientX - bounds.left) / bounds.width) * 100;
        const y = ((event.clientY - bounds.top) / bounds.height) * 100;
        const tiltX = ((x - 50) / 50) * 2.5;
        const tiltY = ((50 - y) / 50) * 2.5;
        card.style.setProperty('--pointer-x', `${x}%`);
        card.style.setProperty('--pointer-y', `${y}%`);
        card.style.setProperty('--tilt-x', `${tiltX}deg`);
        card.style.setProperty('--tilt-y', `${tiltY}deg`);
      });
      card.addEventListener('pointerleave', () => {
        card.style.setProperty('--pointer-x', '50%');
        card.style.setProperty('--pointer-y', '50%');
        card.style.setProperty('--tilt-x', '0deg');
        card.style.setProperty('--tilt-y', '0deg');
      });
    });
  }

  $('year').textContent = new Date().getFullYear();
  initFirebase();
});
