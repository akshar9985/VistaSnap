import { AgentBranding, PropertyListing } from '../types/models';

function escapeHtml(raw: string): string {
  return raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function slugifyAddress(address: string): string {
  const cleaned = address.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return cleaned || 'property-listing';
}

export function generatePropertyWebsiteHTML(listing: PropertyListing, branding: AgentBranding): string {
  const palette =
    listing.websiteTheme === 'editorialDark'
      ? { bg: '#0B1120', card: '#1E293B', text: '#F8FAFC', muted: '#94A3B8', accent: '#38BDF8', border: '#334155' }
      : listing.websiteTheme === 'coastalBlue'
      ? { bg: '#F0F9FF', card: '#FFFFFF', text: '#0C4A6E', muted: '#0369A1', accent: '#0284C7', border: '#BAE6FD' }
      : { bg: '#F8FAFC', card: '#FFFFFF', text: '#0F172A', muted: '#475569', accent: '#0284C7', border: '#E2E8F0' };

  const heroPhoto = listing.photos.find((p) => p.isHero) ?? listing.photos[0];
  const heroBg = heroPhoto ? escapeHtml(heroPhoto.uri) : '';

  const galleryHtml = listing.photos
    .map((photo, idx) => {
      const disclosureBadges = photo.disclosures.map((d) => `<span class="badge">${escapeHtml(d.label)}</span>`).join('');
      const watermarkOverlay = !photo.isUnlocked ? `<div class="wm">PREVIEW • VISTASNAP</div>` : '';
      return `
        <figure class="photo-card">
          <div class="photo-wrap">
            <img src="${escapeHtml(photo.uri)}" alt="${escapeHtml(photo.roomTag)} photo ${idx + 1}" loading="lazy" />
            ${watermarkOverlay}
            <div class="badges">${disclosureBadges}</div>
          </div>
          <figcaption>${escapeHtml(photo.roomTag)}</figcaption>
        </figure>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(listing.address)} | Property Showcase</title>
  <style>
    :root { --bg:${palette.bg}; --card:${palette.card}; --text:${palette.text}; --muted:${palette.muted}; --accent:${palette.accent}; --border:${palette.border}; }
    * { box-sizing:border-box; margin:0; padding:0; }
    body { font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; background:var(--bg); color:var(--text); line-height:1.55; }
    .hero { position:relative; min-height:62vh; display:flex; align-items:flex-end; background:#0F172A url('${heroBg}') center/cover no-repeat; color:#FFF; }
    .hero::after { content:""; position:absolute; inset:0; background:linear-gradient(180deg,rgba(15,23,42,0.18) 0%,rgba(15,23,42,0.82) 100%); }
    .hero-inner { position:relative; z-index:2; max-width:1120px; width:100%; margin:0 auto; padding:48px 24px; }
    .mls-pill { display:inline-block; background:rgba(2,132,199,0.9); padding:5px 12px; border-radius:999px; font-size:12px; font-weight:700; margin-bottom:12px; }
    h1 { font-size:clamp(28px,4.5vw,48px); font-weight:800; margin-bottom:6px; }
    .subtitle { font-size:18px; opacity:0.88; margin-bottom:18px; }
    .price { font-size:28px; font-weight:800; color:#7DD3FC; }
    .container { max-width:1120px; margin:0 auto; padding:36px 24px; }
    .specs { display:grid; grid-template-columns:repeat(auto-fit,minmax(150px,1fr)); gap:14px; margin-bottom:32px; }
    .spec-box { background:var(--card); border:1px solid var(--border); border-radius:14px; padding:18px; text-align:center; }
    .spec-val { font-size:22px; font-weight:800; color:var(--accent); }
    .spec-lbl { font-size:12px; color:var(--muted); text-transform:uppercase; }
    .section-title { font-size:22px; font-weight:700; margin:28px 0 14px; }
    .desc { color:var(--muted); max-width:780px; margin-bottom:24px; font-size:16px; }
    .gallery { display:grid; grid-template-columns:repeat(auto-fill,minmax(290px,1fr)); gap:18px; }
    .photo-card { background:var(--card); border:1px solid var(--border); border-radius:14px; overflow:hidden; }
    .photo-wrap { position:relative; aspect-ratio:4/3; background:#0F172A; }
    .photo-wrap img { width:100%; height:100%; object-fit:cover; display:block; }
    .wm { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; color:rgba(255,255,255,0.55); font-weight:800; letter-spacing:0.12em; font-size:14px; }
    .badges { position:absolute; bottom:10px; left:10px; display:flex; gap:6px; flex-wrap:wrap; }
    .badge { background:rgba(15,23,42,0.78); color:#FFF; font-size:11px; font-weight:600; padding:4px 9px; border-radius:999px; }
    figcaption { padding:12px 14px; font-weight:600; font-size:14px; }
    .agent-card { margin-top:42px; background:var(--card); border:1px solid var(--border); border-radius:18px; padding:28px; display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:20px; }
    .cta-btn { display:inline-block; background:var(--accent); color:#FFF; text-decoration:none; font-weight:700; padding:13px 24px; border-radius:12px; }
    footer { text-align:center; color:var(--muted); font-size:12px; padding:36px 24px; }
  </style>
</head>
<body>
  <header class="hero">
    <div class="hero-inner">
      ${listing.mlsNumber ? `<div class="mls-pill">MLS® #${escapeHtml(listing.mlsNumber)}</div>` : ''}
      <h1>${escapeHtml(listing.address)}</h1>
      <div class="subtitle">${escapeHtml(listing.cityProvince)}</div>
      ${listing.price ? `<div class="price">${escapeHtml(listing.price)}</div>` : ''}
    </div>
  </header>
  <main class="container">
    <section class="specs">
      <div class="spec-box"><div class="spec-val">${escapeHtml(listing.bedrooms || '—')}</div><div class="spec-lbl">Bedrooms</div></div>
      <div class="spec-box"><div class="spec-val">${escapeHtml(listing.bathrooms || '—')}</div><div class="spec-lbl">Bathrooms</div></div>
      <div class="spec-box"><div class="spec-val">${escapeHtml(listing.squareFeet || '—')}</div><div class="spec-lbl">Sq. Ft.</div></div>
      <div class="spec-box"><div class="spec-val">${listing.photos.length}</div><div class="spec-lbl">HDR Photos</div></div>
    </section>
    <h2 class="section-title">About This Property</h2>
    <p class="desc">${escapeHtml(listing.description || 'Professionally photographed with wide-angle HDR lighting.')}</p>
    <h2 class="section-title">Property Gallery</h2>
    <section class="gallery">${galleryHtml}</section>
    <section class="agent-card">
      <div>
        <div style="font-size:12px;text-transform:uppercase;color:var(--accent);font-weight:700;">Listed By</div>
        <h3 style="font-size:22px;margin:4px 0;">${escapeHtml(branding.agentName || 'Listing Specialist')}</h3>
        <div style="color:var(--muted);">${escapeHtml(branding.brokerageName || 'Real Estate Brokerage')}</div>
        <div style="margin-top:8px;font-size:14px;color:var(--muted);">${escapeHtml(branding.phone)} ${branding.email ? '• ' + escapeHtml(branding.email) : ''}</div>
      </div>
      <div><a class="cta-btn" href="mailto:${escapeHtml(branding.email || 'info@example.com')}?subject=Showing%20Inquiry:%20${encodeURIComponent(listing.address)}">Book a Private Showing</a></div>
    </section>
  </main>
  <footer>Powered by VistaSnap Real Estate Media • Digitally enhanced photos are clearly labeled above.</footer>
</body>
</html>`;
}
