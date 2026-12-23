/* SSNC continuous homepage, with traditional standalone-page navigation.
 * Content is read from the existing pages rather than copied. Each imported
 * page is isolated in a shadow root so its own desktop/mobile styles and
 * IDs do not leak into Home or into other pages. Never execute fetched scripts.
 */
(() => {
    'use strict';

    const pages = [
        { key: 'about', label: 'About', href: 'about.html' },
        { key: 'legacy', label: 'Legacy', href: 'legacy.html' },
        { key: 'services', label: 'Services', href: 'services.html' },
        { key: 'education', label: 'Education', href: 'Education.html' },
        { key: 'consultation', label: 'Consultation', href: 'Consultation.html' }
    ];

    const main = document.querySelector('body.ssnc-home > main#main-content');
    const header = document.querySelector('.ssnc-header');
    // Keep the original homepage and working links as the fallback on old browsers.
    if (!main || !header || !Element.prototype.attachShadow ||
        typeof CSSStyleSheet === 'undefined' || !CSSStyleSheet.prototype.replaceSync ||
        main.dataset.ssncContinuous) return;

    main.dataset.ssncContinuous = 'true';

    const rootURL = new URL('.', document.baseURI);
    // Netlify Pretty URLs can rewrite index.html to / and About.html
    // to /about. Normalize only for matching; never change the anchor href.
    function navPath(href) {
        return new URL(href, rootURL).pathname
            .replace(/\/index\.html$/i, '/')
            .replace(/\.html$/i, '')
            .replace(/\/+$/, '')
            .toLowerCase();
    }

    const navItems = [
        { key: 'home', href: 'index.html' }, ...pages
    ].map(page => ({
        ...page,
        pathname: navPath(page.href)
    }));
    const sections = [];
    const cssCache = new Map();
    let nextPage = 0;
    let loading = false;
    let frame = 0;
    let activeKey = '';
    let observer;
    const footer = document.getElementById('ssnc-contact');
    const contactTab = header.querySelector('.ssnc-contact-tab');
    let contactLoading = false;
    let followFooter = false;

    // A contact click should reveal the real shared footer immediately, even
    // on a fresh homepage. Fill the pages above it in the background, holding
    // the footer in place until the visitor begins their own interaction.
    function preserveFooterPosition(change) {
        const before = followFooter && footer ? footer.getBoundingClientRect().top : null;
        change();
        if (before !== null) {
            const difference = footer.getBoundingClientRect().top - before;
            if (Math.abs(difference) > 1) {
                window.scrollBy({ top: difference, behavior: 'instant' });
            }
        }
    }

    function openContact() {
        if (!footer) return;
        if (nextPage < pages.length) {
            contactLoading = true;
            followFooter = true;
            observer?.disconnect();
            document.body.classList.add('ssnc-contact-revealed');
        }
        header.querySelector('.ssnc-mobile-menu')?.removeAttribute('open');
        footer.focus({ preventScroll: true });
        footer.scrollIntoView({ behavior: 'instant', block: 'start' });
        if (contactLoading && !loading) loadNext();
    }

    function releaseFooter() { followFooter = false; }
    // Never pull someone back to the footer when they choose to scroll away.
    addEventListener('wheel', releaseFooter, { passive: true });
    addEventListener('touchstart', releaseFooter, { passive: true });
    addEventListener('pointerdown', releaseFooter, { passive: true });
    addEventListener('keydown', releaseFooter);

    // Preserve original page selectors, including body.ssnc-page and main.
    // The shadow body is a div, and original main becomes a region to avoid
    // multiple main landmarks in the combined document.
    function localSelector(selector) {
        return selector
            .replace(/(^|[\s>+~,(])(html|body|main)(?=$|[\s>+~,.#:[)])/g,
                (match, before, tag) => before + ({
                    html: ':host',
                    body: ':is(body,:where([data-ssnc-scroll-body]))',
                    main: ':is(main,:where([data-ssnc-scroll-main]))'
                })[tag])
            .replace(/:root\b/g, ':host');
    }

    function absoluteCSSUrls(css, base) {
        return css.replace(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*?))\s*\)/gi,
            (original, a, b, c) => {
                const path = (a ?? b ?? c ?? '').trim();
                if (!path || /^(?:#|data:|blob:)/i.test(path)) return original;
                try { return 'url("' + new URL(path, base).href.replace(/"/g, '%22') + '")'; }
                catch { return original; }
            });
    }

    function localRules(rules) {
        return Array.from(rules, rule => {
            if (rule.type === CSSRule.STYLE_RULE) {
                return localSelector(rule.selectorText) + '{' + rule.style.cssText + '}';
            }
            if (rule.cssRules && rule.type !== CSSRule.KEYFRAMES_RULE) {
                const opening = rule.cssText.indexOf('{');
                return rule.cssText.slice(0, opening + 1) + localRules(rule.cssRules) + '}';
            }
            return rule.cssText;
        }).join('\n');
    }

    function localCSS(css, base) {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(absoluteCSSUrls(css, base));
        return localRules(sheet.cssRules);
    }

    async function fetchText(url) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 15000);
        try {
            const result = await fetch(url, {
                credentials: 'same-origin',
                signal: controller.signal
            });
            if (!result.ok || new URL(result.url || url, rootURL).origin !== rootURL.origin) {
                throw new Error('Could not load ' + url);
            }
            return await result.text();
        } finally {
            clearTimeout(timeout);
        }
    }

    function localStylesheet(url) {
        if (!cssCache.has(url)) {
            const task = fetchText(url).then(css => localCSS(css, url));
            cssCache.set(url, task);
            task.catch(() => cssCache.delete(url));
        }
        return cssCache.get(url);
    }

    async function pageStyles(doc, url) {
        // Keep stylesheet order identical to the standalone page.
        const nodes = Array.from(doc.head.querySelectorAll('style, link[rel="stylesheet"]'));
        return Promise.all(nodes.map(async node => {
            if (node.tagName === 'STYLE') {
                return { css: localCSS(node.textContent, url), media: node.media };
            }
            const href = new URL(node.getAttribute('href'), url);
            if (href.origin === rootURL.origin) {
                return { css: await localStylesheet(href.href), media: node.media };
            }
            // The existing page already loads this stylesheet (e.g. Swiper).
            return { href: href.href, media: node.media };
        }));
    }

    function addStyles(shadow, descriptors) {
        const pending = [];
        for (const descriptor of descriptors) {
            if (descriptor.css !== undefined) {
                const style = document.createElement('style');
                if (descriptor.media) style.media = descriptor.media;
                style.textContent = descriptor.css;
                shadow.append(style);
            } else {
                const link = document.createElement('link');
                link.rel = 'stylesheet';
                link.href = descriptor.href;
                if (descriptor.media) link.media = descriptor.media;
                pending.push(new Promise(resolve => {
                    let timer;
                    const done = () => { clearTimeout(timer); resolve(); };
                    link.addEventListener('load', done, { once: true });
                    link.addEventListener('error', done, { once: true });
                    timer = setTimeout(done, 2500);
                }));
                shadow.append(link);
            }
        }
        return Promise.all(pending);
    }

    function importContent(node, page) {
        const imported = document.importNode(node, true);
        const buttons = Array.from(imported.querySelectorAll('button[onclick]'));
        if (page.key === 'services') {
            for (const button of buttons) {
                const match = /^toggleService\(['"]([\w-]+)['"]\)$/.exec(button.getAttribute('onclick'));
                if (match) {
                    button.dataset.ssncService = match[1];
                    button.setAttribute('aria-controls', match[1]);
                    button.setAttribute('aria-expanded', 'false');
                    button.type = 'button';
                }
            }
        }
        // Do not execute any script or inline event handler from fetched pages.
        imported.querySelectorAll('script, iframe, object, embed, base, link, style').forEach(el => el.remove());
        for (const el of [imported, ...imported.querySelectorAll('*')]) {
            for (const attr of Array.from(el.attributes)) {
                if (/^on/i.test(attr.name) || attr.name === 'srcdoc' ||
                    (/^(href|src|action|formaction|xlink:href)$/i.test(attr.name) &&
                    /^\s*javascript:/i.test(attr.value))) {
                    el.removeAttribute(attr.name);
                }
            }
            if (el.tagName === 'IMG' && el.hasAttribute('src')) {
                el.loading = 'lazy';
                el.decoding = 'async';
                el.removeAttribute('fetchpriority');
            }
        }
        if (imported.tagName !== 'MAIN') return imported;
        const region = document.createElement('div');
        for (const attr of Array.from(imported.attributes)) region.setAttribute(attr.name, attr.value);
        region.dataset.ssncScrollMain = '';
        // The outer section already has an accessible label and the real main
        // landmark belongs to Home. IDs are local to this shadow root.
        region.removeAttribute('role');
        region.append(...imported.childNodes);
        return region;
    }

    function setupServices(shadow) {
        const buttons = Array.from(shadow.querySelectorAll('[data-ssnc-service]'));
        const details = Array.from(shadow.querySelectorAll('.service-detail'));
        const images = Array.from(shadow.querySelectorAll('.service-image'));
        for (const button of buttons) {
            button.addEventListener('click', () => {
                const selected = shadow.getElementById(button.dataset.ssncService);
                if (!selected) return;
                const open = selected.classList.contains('hidden');
                for (const detail of details) detail.classList.toggle('hidden', detail !== selected || !open);
                for (const img of images) {
                    const detail = shadow.getElementById(img.id.replace(/^img-/, ''));
                    img.classList.toggle('hidden', Boolean(detail && !detail.classList.contains('hidden')));
                }
                for (const b of buttons) {
                    b.setAttribute('aria-expanded', String(b === button && open));
                }
                scheduleSpy();
            });
        }
    }

    function setupLegacy(shadow) {
        const overlay = shadow.getElementById('photo-lightbox');
        const image = shadow.getElementById('photo-view');
        const caption = shadow.getElementById('photo-description');
        const close = shadow.getElementById('photo-close');
        if (!overlay || !image || !caption || !close) return;
        let lastFocus;
        let previousOverflow = '';
        function dismiss() {
            if (overlay.getAttribute('aria-hidden') !== 'false') return;
            overlay.setAttribute('aria-hidden', 'true');
            image.removeAttribute('src');
            document.body.style.overflowY = previousOverflow;
            lastFocus?.focus({ preventScroll: true });
        }
        for (const link of shadow.querySelectorAll('a[data-lightbox]')) {
            link.addEventListener('click', event => {
                // Keep open-in-new-tab and other standard modified clicks.
                if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                lastFocus = link;
                image.src = link.href;
                image.alt = link.querySelector('img')?.alt || 'Community event photograph';
                caption.textContent = image.alt;
                overlay.setAttribute('aria-hidden', 'false');
                previousOverflow = document.body.style.overflowY;
                document.body.style.overflowY = 'hidden';
                close.focus({ preventScroll: true });
            });
        }
        close.addEventListener('click', dismiss);
        overlay.addEventListener('click', event => { if (event.target === overlay) dismiss(); });
        document.addEventListener('keydown', event => {
            if (overlay.getAttribute('aria-hidden') !== 'false') return;
            if (event.key === 'Escape') dismiss();
            if (event.key === 'Tab') { event.preventDefault(); close.focus({ preventScroll: true }); }
        });
    }

    function setupEducation(shadow, section, stylesReady) {
        const slider = shadow.querySelector('.principles-swiper');
        if (!slider) return;
        // Initialise near the displayed section so hidden content does not
        // start another continuously running carousel far below the viewport.
        const start = async () => {
            await stylesReady;
            if (slider.swiper || !section.isConnected) return;
            if (typeof window.Swiper === 'function') {
                const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
                new window.Swiper(slider, {
                    loop: true,
                    autoplay: reducedMotion ? false : { delay: 3000, disableOnInteraction: false },
                    effect: 'fade',
                    speed: reducedMotion ? 0 : 1000
                });
            } else {
                // CDN unavailable: keep the educational pictures readable.
                slider.classList.add('ssnc-slider-fallback');
                const style = document.createElement('style');
                style.textContent = '.ssnc-slider-fallback .swiper-wrapper{display:block!important;height:auto!important}.ssnc-slider-fallback .swiper-slide{width:100%!important;height:auto!important;opacity:1!important;transform:none!important}';
                shadow.append(style);
            }
        };
        if ('IntersectionObserver' in window) {
            const visibility = new IntersectionObserver(entries => {
                if (entries.some(entry => entry.isIntersecting)) {
                    visibility.disconnect();
                    start().catch(console.warn);
                }
            }, { rootMargin: '200px 0px' });
            visibility.observe(section);
        } else {
            start().catch(console.warn);
        }
    }

    const marker = document.createElement('div');
    marker.className = 'ssnc-continuous-pending';
    marker.setAttribute('role', 'status');
    marker.setAttribute('aria-live', 'polite');
    main.append(marker);
    document.body.classList.add('ssnc-continuous-loading');

    function labelMarker(page) {
        marker.replaceChildren(document.createTextNode('Continue to '));
        const link = document.createElement('a');
        link.href = page.href;
        link.textContent = page.label;
        marker.append(link, document.createTextNode('…'));
    }

    async function mount(page) {
        const url = new URL(page.href, rootURL);
        const html = await fetchText(url.href);
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const sourceHeader = doc.querySelector('body > .ssnc-header');
        const sourceFooter = doc.querySelector('body > .ssnc-footer');
        if (!sourceHeader || !sourceFooter || !doc.body.classList.contains('ssnc-' + page.key)) {
            throw new Error('Unexpected page structure: ' + page.href);
        }
        const nodes = [];
        let node = sourceHeader.nextElementSibling;
        while (node && node !== sourceFooter) {
            if (['MAIN', 'SECTION', 'DIV', 'ARTICLE'].includes(node.tagName)) nodes.push(node);
            node = node.nextElementSibling;
        }
        if (node !== sourceFooter || !nodes.length) throw new Error('Missing page content');
        const descriptors = await pageStyles(doc, url.href);

        const section = document.createElement('section');
        section.className = 'ssnc-continuous-page';
        section.id = 'ssnc-continuous-' + page.key;
        section.dataset.ssncPage = page.key;
        section.setAttribute('aria-label', page.label);

        const shadow = section.attachShadow({ mode: 'open' });
        const stylesReady = addStyles(shadow, descriptors);
        const body = document.createElement('div');
        body.className = doc.body.className;
        body.dataset.ssncScrollBody = '';
        // An empty hidden header preserves adjacent-sibling padding selectors
        // from the original page without showing a second header or menu.
        const headerMarker = document.createElement('header');
        headerMarker.className = 'ssnc-header';
        headerMarker.hidden = true;
        headerMarker.setAttribute('aria-hidden', 'true');
        headerMarker.style.setProperty('display', 'none', 'important');
        body.append(headerMarker);
        for (const content of nodes) body.append(importContent(content, page));
        if (page.key === 'legacy') {
            const lightbox = doc.getElementById('photo-lightbox');
            if (lightbox) body.append(importContent(lightbox, page));
        }
        shadow.append(body);

        // Use native document scrolling, never an iframe or nested scrollbar.
        preserveFooterPosition(() => main.insertBefore(section, marker));
        sections.push({ key: page.key, el: section });
        resizeObserver?.observe(section);
        if (page.key === 'services') setupServices(shadow);
        if (page.key === 'legacy') setupLegacy(shadow);
        if (page.key === 'education') setupEducation(shadow, section, stylesReady);
        stylesReady.then(scheduleSpy);
        return section;
    }

    function showFailure(page) {
        const notice = document.createElement('section');
        notice.className = 'ssnc-continuous-error';
        notice.dataset.ssncPage = page.key;
        notice.setAttribute('aria-label', page.label);
        const message = document.createElement('p');
        message.textContent = page.label + ' could not be loaded here.';
        const link = document.createElement('a');
        link.href = page.href;
        link.textContent = 'Open ' + page.label + ' directly';
        notice.append(message, link);
        preserveFooterPosition(() => main.insertBefore(notice, marker));
        // All remaining sections remain available even if one fetch fails.
        sections.push({ key: page.key, el: notice });
        resizeObserver?.observe(notice);
    }

    async function loadNext() {
        if (loading || nextPage >= pages.length) return;
        loading = true;
        observer?.disconnect();
        const page = pages[nextPage];
        labelMarker(page);
        try {
            await mount(page);
        } catch (error) {
            console.warn('SSNC continuous section:', page.key, error);
            showFailure(page);
        } finally {
            nextPage++;
            loading = false;
            if (nextPage === pages.length) {
                preserveFooterPosition(() => {
                    marker.remove();
                    document.body.classList.remove('ssnc-continuous-loading', 'ssnc-contact-revealed');
                });
                contactLoading = false;
                followFooter = false;
            } else {
                labelMarker(pages[nextPage]);
                if (contactLoading) loadNext();
                else observeMarker();
            }
            scheduleSpy();
        }
    }

    function observeMarker() {
        if (observer) observer.observe(marker);
        else loadNext();
    }

    function updateSpy() {
        frame = 0;
        const line = Math.max(0, Math.min(innerHeight - 1, header.getBoundingClientRect().bottom + 12));
        let current = 'home';
        for (const section of sections) {
            if (section.el.getBoundingClientRect().top <= line) current = section.key;
            else break;
        }
        // At the very bottom, the last short section can be entirely visible
        // without its start ever reaching the sticky header.
        if (nextPage === pages.length && scrollY + innerHeight >= document.documentElement.scrollHeight - 3) {
            current = sections.at(-1)?.key || current;
        }
        if (activeKey === current) return;
        activeKey = current;
        for (const link of header.querySelectorAll('nav a[href]')) {
            const path = navPath(link.getAttribute('href'));
            const item = navItems.find(entry => entry.pathname === path);
            if (!item) continue;
            if (item.key === current) {
                link.setAttribute('aria-current', current === 'home' ? 'page' : 'location');
            } else {
                link.removeAttribute('aria-current');
            }
        }
        // Intentionally do not cancel clicks, replace URLs, or change history.
    }

    function scheduleSpy() {
        if (!frame) frame = requestAnimationFrame(updateSpy);
    }

    const resizeObserver = 'ResizeObserver' in window ? new ResizeObserver(scheduleSpy) : null;
    resizeObserver?.observe(header);
    resizeObserver?.observe(main);
    addEventListener('scroll', scheduleSpy, { passive: true });
    addEventListener('resize', scheduleSpy, { passive: true });
    addEventListener('pageshow', scheduleSpy);

    if ('IntersectionObserver' in window) {
        observer = new IntersectionObserver(entries => {
            if (entries.some(entry => entry.isIntersecting)) loadNext();
        }, { rootMargin: '1200px 0px' });
    }
    labelMarker(pages[0]);
    contactTab?.addEventListener('click', event => {
        if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        if (!footer) return;
        event.preventDefault();
        if (location.hash !== '#ssnc-contact') {
            history.pushState(null, '', '#ssnc-contact');
        }
        openContact();
    });
    addEventListener('hashchange', () => {
        if (location.hash === '#ssnc-contact') openContact();
    });
    if (location.hash === '#ssnc-contact' && footer) openContact();
    else observeMarker();
    scheduleSpy();
})();
