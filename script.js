(function () {
    'use strict';

    const body = document.body;
    const header = document.querySelector('.site-header');
    const menuToggle = document.querySelector('.menu-toggle');
    const navLinks = document.querySelector('.nav-links');
    const navItems = navLinks ? [...navLinks.querySelectorAll('a[href^="#"]')] : [];
    const navSectionIds = new Set(navItems.map(link => link.hash.slice(1)));
    const themeToggle = document.querySelector('.theme-toggle');
    const themeColor = document.querySelector('meta[name="theme-color"]');
    const contactForm = document.getElementById('contact-form');
    const formStatus = document.getElementById('form-status');
    const successMessage = document.getElementById('form-success-message');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    body.classList.add('js-enabled');

    function setTheme(isDark) {
        document.documentElement.classList.toggle('dark-mode', isDark);
        document.documentElement.classList.toggle('light-mode', !isDark);
        themeColor?.setAttribute('content', isDark ? '#121820' : '#ffffff');
        if (!themeToggle) return;

        themeToggle.setAttribute('aria-pressed', String(isDark));
        themeToggle.setAttribute('aria-label', isDark ? 'Switch to light theme' : 'Switch to dark theme');
    }

    function initializeTheme() {
        let isDark = false;
        try {
            const stored = localStorage.getItem('theme');
            isDark = stored ? stored === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
        } catch (error) {
            console.warn('The saved theme preference could not be read.', error);
        }
        setTheme(isDark);

        themeToggle?.addEventListener('click', () => {
            const nextThemeIsDark = !document.documentElement.classList.contains('dark-mode');
            setTheme(nextThemeIsDark);
            try {
                localStorage.setItem('theme', nextThemeIsDark ? 'dark' : 'light');
            } catch (error) {
                console.warn('The theme preference could not be saved.', error);
            }
        });
    }

    function closeMenu(returnFocus = false) {
        if (!menuToggle || !navLinks) return;
        menuToggle.setAttribute('aria-expanded', 'false');
        navLinks.classList.remove('is-open');
        if (returnFocus) menuToggle.focus();
    }

    function initializeNavigation() {
        if (!header) return;

        menuToggle?.addEventListener('click', () => {
            const isOpen = menuToggle.getAttribute('aria-expanded') !== 'true';
            menuToggle.setAttribute('aria-expanded', String(isOpen));
            navLinks?.classList.toggle('is-open', isOpen);
        });

        navItems.forEach(link => link.addEventListener('click', () => closeMenu()));

        document.addEventListener('keydown', event => {
            if (event.key === 'Escape' && menuToggle?.getAttribute('aria-expanded') === 'true') {
                closeMenu(true);
            }
        });

        const mobileBreakpoint = window.matchMedia('(max-width: 820px)');
        mobileBreakpoint.addEventListener('change', () => closeMenu());

        let scrollQueued = false;
        function updateHeader() {
            header.classList.toggle('scrolled', window.scrollY > 20);

            let currentSection = 'home';
            const offset = header.offsetHeight + 40;
            document.querySelectorAll('main section[id]').forEach(section => {
                if (navSectionIds.has(section.id) && section.getBoundingClientRect().top <= offset) {
                    currentSection = section.id;
                }
            });

            navItems.forEach(link => {
                if (link.hash === `#${currentSection}`) {
                    link.setAttribute('aria-current', 'location');
                } else {
                    link.removeAttribute('aria-current');
                }
            });
            scrollQueued = false;
        }

        window.addEventListener('scroll', () => {
            if (scrollQueued) return;
            scrollQueued = true;
            window.requestAnimationFrame(updateHeader);
        }, { passive: true });
        updateHeader();
    }

    function initializeReveals() {
        const revealItems = document.querySelectorAll('[data-reveal]');
        if (reducedMotion.matches || !('IntersectionObserver' in window)) {
            revealItems.forEach(item => item.classList.add('is-visible'));
            return;
        }

        const observer = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;
                entry.target.classList.add('is-visible');
                observer.unobserve(entry.target);
            });
        }, { threshold: 0.12 });

        revealItems.forEach(item => observer.observe(item));
    }

    function initializeContactForm() {
        if (!contactForm || !formStatus || !successMessage) return;

        contactForm.addEventListener('submit', async event => {
            event.preventDefault();
            if (!contactForm.reportValidity()) return;

            const submitButton = contactForm.querySelector('[type="submit"]');
            if (!submitButton || submitButton.disabled) return;

            submitButton.disabled = true;
            contactForm.setAttribute('aria-busy', 'true');
            formStatus.dataset.state = 'pending';
            formStatus.setAttribute('role', 'status');
            formStatus.setAttribute('aria-live', 'polite');
            formStatus.textContent = 'Sending your message…';

            try {
                const response = await fetch(contactForm.action, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json'
                    },
                    body: JSON.stringify(Object.fromEntries(new FormData(contactForm)))
                });
                const result = await response.json();

                if (!response.ok || !result || result.success !== true) {
                    const message = result && typeof result.message === 'string'
                        ? result.message
                        : 'Your message could not be sent. Please try again.';
                    throw new Error(message);
                }

                formStatus.textContent = '';
                delete formStatus.dataset.state;
                contactForm.hidden = true;
                successMessage.hidden = false;
                successMessage.focus();
            } catch (error) {
                console.warn('Contact form submission failed.', error);
                formStatus.dataset.state = 'error';
                formStatus.setAttribute('role', 'alert');
                formStatus.setAttribute('aria-live', 'assertive');
                formStatus.textContent = error.message || 'Your message could not be sent. Check your connection and try again.';
            } finally {
                submitButton.disabled = false;
                contactForm.removeAttribute('aria-busy');
            }
        });
    }

    function initializeCctvCalculator() {
        const form = document.getElementById('cctv-form');
        const result = document.getElementById('cctv-result');
        const status = document.getElementById('cctv-status');
        if (!form || !result || !status) return;

        const resolutionInput = form.elements.resolution;
        const codecInput = form.elements.codec;
        const bitrateInput = form.elements.bitrate;
        const standardDrives = [1, 2, 3, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22];
        const maxDrive = standardDrives[standardDrives.length - 1];

        function formatSize(bytes) {
            const megabytes = Math.round((bytes / 1e6) * 10) / 10;
            if (megabytes < 1000) {
                return `${megabytes.toFixed(1)} MB`;
            }
            const gigabytes = Math.round((bytes / 1e9) * 10) / 10;
            if (gigabytes < 1000) {
                return `${gigabytes.toFixed(1)} GB`;
            }
            return `${(bytes / 1e12).toFixed(2)} TB`;
        }

        function syncBitrate() {
            const base = Number.parseFloat(resolutionInput.value);
            const factor = Number.parseFloat(codecInput.value);
            if (Number.isFinite(base) && Number.isFinite(factor)) {
                bitrateInput.value = (base * factor).toFixed(1);
            }
        }

        function recommendDrive(totalTerabytes) {
            const needed = totalTerabytes * 1.1;
            if (needed <= maxDrive) {
                const size = standardDrives.find(value => value >= needed) || maxDrive;
                return `${size} TB drive (single)`;
            }
            const count = Math.ceil(needed / maxDrive);
            const perDrive = needed / count;
            const size = standardDrives.find(value => value >= perDrive) || maxDrive;
            return `${count} × ${size} TB drives`;
        }

        function clearOutput() {
            result.hidden = true;
            result.textContent = '';
            status.textContent = '';
            delete status.dataset.state;
        }

        function fail(message, showErrors) {
            clearOutput();
            if (showErrors) {
                status.dataset.state = 'error';
                status.textContent = message;
            }
        }

        function calculate(showErrors) {
            const cameras = Number.parseFloat(form.elements.cameras.value);
            const bitrate = Number.parseFloat(bitrateInput.value);
            const hours = Number.parseFloat(form.elements.hours.value);
            const days = Number.parseFloat(form.elements.days.value);

            if (!Number.isInteger(cameras) || cameras < 1 || cameras > 256) {
                return fail('Enter a whole number of cameras between 1 and 256.', showErrors);
            }
            if (!Number.isFinite(bitrate) || bitrate < 0.1 || bitrate > 50) {
                return fail('Enter a bitrate between 0.1 and 50 Mbps per camera.', showErrors);
            }
            if (!Number.isFinite(hours) || hours < 0.5 || hours > 24) {
                return fail('Recording hours per day must be between 0.5 and 24.', showErrors);
            }
            if (!Number.isFinite(days) || days < 1 || days > 365) {
                return fail('Retention must be between 1 and 365 days.', showErrors);
            }

            const bytesPerCameraDay = (bitrate * 1e6 * hours * 3600) / 8;
            const perCameraTotal = bytesPerCameraDay * days * 1.05;
            const totalBytes = perCameraTotal * cameras;
            const totalTerabytes = totalBytes / 1e12;

            result.innerHTML = `
                <dl class="result-list">
                    <div><dt>Footage per camera / day</dt><dd>${formatSize(bytesPerCameraDay)}</dd></div>
                    <div><dt>Total per camera (retention)</dt><dd>${formatSize(perCameraTotal)}</dd></div>
                    <div class="result-highlight"><dt>Total storage required</dt><dd>${formatSize(totalBytes)}</dd></div>
                    <div><dt>Recommended disk</dt><dd>${recommendDrive(totalTerabytes)}</dd></div>
                </dl>
                <p class="result-note">${cameras} cameras × ${bitrate} Mbps, recorded ${hours} h/day and kept ${days} days, including 5% filesystem overhead. The disk recommendation leaves about 10% free. Estimates only — confirm against your camera's specification.</p>
            `;
            result.hidden = false;
            status.textContent = '';
            delete status.dataset.state;
        }

        function handleLiveUpdate(event) {
            if (event.target === resolutionInput || event.target === codecInput) {
                syncBitrate();
            }
            calculate(false);
        }

        form.addEventListener('input', handleLiveUpdate);
        form.addEventListener('change', handleLiveUpdate);
        form.addEventListener('submit', event => {
            event.preventDefault();
            calculate(true);
        });
    }

    function initializeSubnetCalculator() {
        const form = document.getElementById('subnet-form');
        const result = document.getElementById('subnet-result');
        const status = document.getElementById('subnet-status');
        if (!form || !result || !status) return;

        const ipInput = form.elements.ip;
        const prefixInput = form.elements.prefix;

        function ipToInt(value) {
            const parts = value.trim().split('.');
            if (parts.length !== 4) return null;
            let total = 0;
            for (const part of parts) {
                if (!/^\d{1,3}$/.test(part)) return null;
                const octet = Number(part);
                if (octet < 0 || octet > 255) return null;
                total = total * 256 + octet;
            }
            return total >>> 0;
        }

        function intToIp(value) {
            const number = value >>> 0;
            return [
                (number >>> 24) & 255,
                (number >>> 16) & 255,
                (number >>> 8) & 255,
                number & 255
            ].join('.');
        }

        function addressClass(firstOctet) {
            if (firstOctet < 128) return 'A';
            if (firstOctet < 192) return 'B';
            if (firstOctet < 224) return 'C';
            if (firstOctet < 240) return 'D (multicast)';
            return 'E (reserved)';
        }

        function clearOutput() {
            result.hidden = true;
            result.textContent = '';
            status.textContent = '';
            delete status.dataset.state;
        }

        function fail(message, showErrors) {
            clearOutput();
            if (showErrors) {
                status.dataset.state = 'error';
                status.textContent = message;
            }
        }

        function calculate(showErrors) {
            const ipInteger = ipToInt(ipInput.value);
            if (ipInteger === null) {
                return fail('Enter a valid IPv4 address, for example 192.168.1.10.', showErrors);
            }
            const prefix = Number.parseInt(prefixInput.value, 10);
            if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) {
                return fail('The CIDR prefix must be a whole number between 0 and 32.', showErrors);
            }

            const mask = prefix === 0 ? 0 : (0xFFFFFFFF << (32 - prefix)) >>> 0;
            const wildcard = (~mask) >>> 0;
            const network = (ipInteger & mask) >>> 0;
            const broadcast = (network | wildcard) >>> 0;
            const totalAddresses = 2 ** (32 - prefix);
            const usableHosts = prefix <= 30 ? totalAddresses - 2 : (prefix === 31 ? 2 : 1);
            const firstHost = prefix <= 30 ? network + 1 : network;
            const lastHost = prefix <= 30 ? broadcast - 1 : broadcast;

            result.innerHTML = `
                <dl class="result-list">
                    <div class="result-highlight"><dt>Network address</dt><dd>${intToIp(network)}/${prefix}</dd></div>
                    <div><dt>Broadcast address</dt><dd>${intToIp(broadcast)}</dd></div>
                    <div><dt>Usable range</dt><dd>${intToIp(firstHost)} – ${intToIp(lastHost)}</dd></div>
                    <div><dt>Usable hosts</dt><dd>${usableHosts.toLocaleString('en-US')}</dd></div>
                    <div><dt>Subnet mask</dt><dd>${intToIp(mask)}</dd></div>
                    <div><dt>Wildcard mask</dt><dd>${intToIp(wildcard)}</dd></div>
                    <div><dt>Total addresses</dt><dd>${totalAddresses.toLocaleString('en-US')}</dd></div>
                    <div><dt>Class</dt><dd>Class ${addressClass((ipInteger >>> 24) & 255)}</dd></div>
                </dl>
                <p class="result-note">Network = address AND mask; broadcast = network OR wildcard. /31 (point-to-point) and /32 (single host) follow RFC 3021.</p>
            `;
            result.hidden = false;
            status.textContent = '';
            delete status.dataset.state;
        }

        form.addEventListener('input', () => calculate(false));
        form.addEventListener('submit', event => {
            event.preventDefault();
            calculate(true);
        });
    }

    const year = document.getElementById('current-year');
    if (year) year.textContent = String(new Date().getFullYear());

    initializeTheme();
    initializeNavigation();
    initializeReveals();
    initializeContactForm();
    initializeCctvCalculator();
    initializeSubnetCalculator();
})();
