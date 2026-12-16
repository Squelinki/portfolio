import { footer, nav, site } from '../content';
import { FooterSkyline } from './FooterSkyline';
import { LocalTime } from './LocalTime';

export function Footer() {
  return (
    <footer className="footer">
      <FooterSkyline />
      <div className="shell footer-inner">
        <p className="footer-thanks">{footer.thanks}</p>
        <nav aria-label="Footer" className="footer-nav">
          <ul>
            {nav.map((item) => (
              <li key={item.href}>
                <a href={item.href}>
                  <span>{item.time}</span> {item.label}
                </a>
              </li>
            ))}
            <li>
              <a href={site.linkedin} target="_blank" rel="noopener noreferrer">
                LinkedIn ↗
              </a>
            </li>
          </ul>
        </nav>
        <div className="footer-bottom">
          {/* The year of the build in the pre-rendered page; the browser's year after that. The
              credits are optional: left empty in the CMS, the line stops after the name. */}
          <p suppressHydrationWarning>
            © {new Date().getFullYear()} {site.name}
            {footer.credits?.trim() ? ` · ${footer.credits.trim()}` : null}
          </p>
          <p className="footer-clock">
            <span className="live-dot" aria-hidden="true" /> {site.city} <LocalTime />
          </p>
          <a href="#top" className="footer-top">
            {footer.backToTop} ↑
          </a>
        </div>
      </div>
    </footer>
  );
}
