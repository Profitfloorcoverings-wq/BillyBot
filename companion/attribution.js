// Companion is a web signup on every device. Preserve campaign fields only.
// The page's plan and next task must survive links from other sites.
try {
  const incoming = new URLSearchParams(location.search);
  for (const link of document.querySelectorAll('[data-companion-signup]')) {
    const target = new URL(link.href);
    for (const key of ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','fbclid','gclid']) {
      if (incoming.get(key)) target.searchParams.set(key, incoming.get(key).slice(0, 200));
    }
    if (document.referrer) {
      const host = new URL(document.referrer).hostname;
      if (host && host !== location.hostname) target.searchParams.set('ref', host);
    }
    link.href = target.href;
  }
} catch { /* Plain links remain usable. */ }
