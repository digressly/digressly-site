// Digressly's website: the waitlist forms, sections that fade in as they
// scroll into view, and a line under the bar once the page scrolls.

// The waitlist: a Google Apps Script web app that adds each address to a
// Google Sheet (docs/waitlist.md has its code and how to deploy it). Until it
// is set, joining opens an email to contact@digressly.com instead.
const WAITLIST_URL = 'https://script.google.com/macros/s/AKfycbytp9vq81q9a8PCuO_-1kLfecJUpXMsW81oczd5RgNGZ1iv2Rqv6FlaVJKlucGRJgKY/exec';
const CONTACT = 'contact@digressly.com';

const toast = document.querySelector('.toast');
let toastTimer;
function say(text) {
  if (!toast) return;
  toast.textContent = text;
  toast.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('on'), 4200);
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

for (const el of document.querySelectorAll('[data-copy]')) {
  el.addEventListener('click', async () => {
    const text = el.getAttribute('data-copy');
    say((await copy(text)) ? `Copied: ${text}` : text);
  });
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Where the visitor came from: ?ref=… (a link we shared), else the referring site. */
function source() {
  const ref = new URLSearchParams(location.search).get('ref');
  if (ref) return ref.slice(0, 80);
  try {
    return document.referrer ? new URL(document.referrer).hostname : '';
  } catch {
    return '';
  }
}

async function join(fields) {
  const body = new URLSearchParams(fields);
  try {
    const res = await fetch(WAITLIST_URL, { method: 'POST', body });
    const data = await res.json();
    return data.ok === true;
  } catch {
    // The script answered in a way this page may not read (a redirect, CORS):
    // send it once more without reading the answer. The sheet keeps each
    // address once, so a second arrival changes nothing.
    try {
      await fetch(WAITLIST_URL, { method: 'POST', body, mode: 'no-cors' });
      return true;
    } catch {
      return false;
    }
  }
}

for (const form of document.querySelectorAll('form.waitlist')) {
  const msg = form.querySelector('.msg');
  const button = form.querySelector('button[type="submit"]');
  const original = msg?.textContent ?? '';
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const email = form.elements.email.value.trim();
    const note = form.elements.note?.value.trim() ?? '';
    if (form.elements.website?.value) return; // a bot filled the hidden field
    if (!EMAIL.test(email)) {
      msg.textContent = 'Please enter a valid email address.';
      msg.classList.add('err');
      form.elements.email.focus();
      return;
    }
    msg.classList.remove('err');
    msg.textContent = original;

    if (!WAITLIST_URL) {
      const text = `Hi Digressly,\n\nPlease add me to the waitlist: ${email}${note ? `\n\nWhat I'd learn with it: ${note}` : ''}\n\nThanks!`;
      location.href = `mailto:${CONTACT}?subject=${encodeURIComponent('Digressly waitlist')}&body=${encodeURIComponent(text)}`;
      // Without an email app nothing opens, so say where to write.
      msg.textContent = `Send the email that opens to join. If none opened, write to ${CONTACT} from ${email}.`;
      return;
    }

    button.disabled = true;
    const label = button.innerHTML;
    button.textContent = 'Joining…';
    const ok = await join({ email, note, ref: source(), page: location.pathname });
    button.disabled = false;
    button.innerHTML = label;
    if (!ok) {
      msg.textContent = `That did not go through. Please try again, or write to ${CONTACT}.`;
      msg.classList.add('err');
      return;
    }
    form.classList.add('done');
    form.innerHTML = '';
    const done = document.createElement('p');
    done.className = 'done-note';
    done.textContent = `You're on the list. We'll write to ${email} when your invite is ready.`;
    form.append(done);
  });
}

// The demo plays only while it is on screen, and not at all for visitors who
// asked their system for less motion (they get its controls instead).
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
for (const video of document.querySelectorAll('video.demo')) {
  if (still) {
    video.removeAttribute('autoplay');
    video.pause();
    video.controls = true;
    continue;
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) video.play().catch(() => {});
        else video.pause();
      }
    }).observe(video);
  }
}

const nav = document.querySelector('.nav');
const onScroll = () => nav?.classList.toggle('scrolled', window.scrollY > 8);
addEventListener('scroll', onScroll, { passive: true });
onScroll();

const items = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window) {
  const seen = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add('in');
        seen.unobserve(e.target);
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
  );
  for (const el of items) seen.observe(el);
} else {
  for (const el of items) el.classList.add('in');
}
