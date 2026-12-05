const siteHeader = /<header\b[^>]*\bclass="site-header"[^>]*>[\s\S]*?<\/header>/i;
const desktopNavigation = /<nav\b[^>]*\bclass="site-nav"[^>]*>([\s\S]*?)<\/nav>/i;
const mobileMenu = /<details class="mobile-site-menu">[\s\S]*?<\/details>/i;
const mobileStyles = /<link\b[^>]*\bhref=["']\/assets\/mobile-site-header\.css(?:\?v=[^"']+)?["'][^>]*>/i;
const polishStyles = /<link\b[^>]*\bhref=["']\/assets\/polish\.css(?:\?v=[^"']+)?["'][^>]*>/i;

export function withStaticMobileHeader(html) {
  const updated = html.replace(siteHeader, header => {
    const desktop = desktopNavigation.exec(header);
    if (!desktop) return header;
    const menu = '<details class="mobile-site-menu">'
      + '<summary class="menu-toggle" aria-label="Navigation menu"><span aria-hidden="true"></span><span aria-hidden="true"></span><span aria-hidden="true"></span></summary>'
      + '<nav class="mobile-nav-links" aria-label="Primary navigation">' + desktop[1] + '</nav></details>';
    if (mobileMenu.test(header)) return header.replace(mobileMenu, () => menu);
    return header.replace(desktopNavigation, nav => menu + nav);
  });
  if (!mobileMenu.test(updated)) return updated;
  const styles = mobileStyles.exec(updated)?.[0] ?? '<link rel="stylesheet" href="/assets/mobile-site-header.css">';
  const withoutStyles = updated.replace(mobileStyles, '');
  if (polishStyles.test(withoutStyles)) return withoutStyles.replace(polishStyles, link => link + styles);
  return withoutStyles.replace(/<\/head>/i, head => styles + head);
}
