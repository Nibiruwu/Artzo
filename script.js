document.addEventListener('DOMContentLoaded', () => {
    document.documentElement.classList.add('js-hover');

    // --- 1. Scroll-Aware Artwork Hover Highlight (zero forced reflows) ---
    const galleryGrid = document.querySelector('.gallery-grid');
    const galleryItems = galleryGrid
        ? Array.from(galleryGrid.querySelectorAll('.gallery-item-link'))
        : [];

    if (galleryGrid && galleryItems.length > 0) {
        let gridRect = null;
        let itemRects = [];
        let lastPointerX = -1;
        let lastPointerY = -1;
        let pointerActive = false;
        let activeItem = null;
        let dimmerActive = false;
        let gapClearTimer = null;
        let hoverRafId = null;
        let measureRafId = null;

        const setDimmer = (on) => {
            if (dimmerActive === on) return;
            dimmerActive = on;
            document.body.classList.toggle('has-artwork-hover', on);
            galleryGrid.classList.toggle('has-artwork-hover', on);
        };

        const clearHoverImmediate = () => {
            if (gapClearTimer !== null) {
                clearTimeout(gapClearTimer);
                gapClearTimer = null;
            }
            if (activeItem) {
                activeItem.classList.remove('is-hovered');
                activeItem = null;
            }
            setDimmer(false);
        };

        const updateHover = () => {
            hoverRafId = null;

            if (
                !pointerActive ||
                lastPointerX < 0 ||
                lastPointerY < 0 ||
                lastPointerX >= document.documentElement.clientWidth ||
                lastPointerY >= window.innerHeight
            ) {
                clearHoverImmediate();
                return;
            }

            const docX = lastPointerX + window.scrollX;
            const docY = lastPointerY + window.scrollY;

            const insideGrid =
                gridRect !== null &&
                docY >= gridRect.top &&
                docY <= gridRect.bottom &&
                docX >= gridRect.left &&
                docX <= gridRect.right;

            let hit = null;
            if (insideGrid) {
                for (let i = 0; i < itemRects.length; i++) {
                    const r = itemRects[i];
                    if (docY >= r.top && docY <= r.bottom && docX >= r.left && docX <= r.right) {
                        hit = r.el;
                        break;
                    }
                }
            }

            if (hit !== activeItem) {
                if (activeItem) {
                    activeItem.classList.remove('is-hovered');
                }
                if (hit) {
                    hit.classList.add('is-hovered');
                }
                activeItem = hit;
            }

            if (hit) {
                if (gapClearTimer !== null) {
                    clearTimeout(gapClearTimer);
                    gapClearTimer = null;
                }
                setDimmer(true);
            } else if (dimmerActive) {
                if (insideGrid) {
                    // Brief grace window when crossing the gap between artworks
                    if (gapClearTimer === null) {
                        gapClearTimer = setTimeout(() => {
                            gapClearTimer = null;
                            if (!activeItem) {
                                setDimmer(false);
                            }
                        }, 80);
                    }
                } else {
                    if (gapClearTimer !== null) {
                        clearTimeout(gapClearTimer);
                        gapClearTimer = null;
                    }
                    setDimmer(false);
                }
            }
        };

        const scheduleHoverUpdate = () => {
            if (hoverRafId === null) {
                hoverRafId = requestAnimationFrame(updateHover);
            }
        };

        const measureGallery = () => {
            measureRafId = null;
            const scrollX = window.scrollX;
            const scrollY = window.scrollY;

            const g = galleryGrid.getBoundingClientRect();
            gridRect = {
                left: g.left + scrollX,
                right: g.right + scrollX,
                top: g.top + scrollY,
                bottom: g.bottom + scrollY
            };

            itemRects = galleryItems.map((el) => {
                const r = el.getBoundingClientRect();
                return {
                    el,
                    left: r.left + scrollX,
                    right: r.right + scrollX,
                    top: r.top + scrollY,
                    bottom: r.bottom + scrollY
                };
            });

            if (pointerActive) {
                updateHover();
            }
        };

        const scheduleMeasure = () => {
            if (measureRafId === null) {
                measureRafId = requestAnimationFrame(measureGallery);
            }
        };

        measureGallery();

        galleryGrid.querySelectorAll('img').forEach((img) => {
            if (!img.complete) {
                img.addEventListener('load', scheduleMeasure, { once: true });
            }
        });

        window.addEventListener('load', scheduleMeasure);
        window.addEventListener('resize', scheduleMeasure, { passive: true });
        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(scheduleMeasure);
        }
        if (typeof ResizeObserver !== 'undefined') {
            const resizeObserver = new ResizeObserver(scheduleMeasure);
            resizeObserver.observe(document.body);
            resizeObserver.observe(galleryGrid);
        }

        window.addEventListener(
            'pointermove',
            (e) => {
                if (e.pointerType === 'touch') return;
                lastPointerX = e.clientX;
                lastPointerY = e.clientY;
                pointerActive = true;
                scheduleHoverUpdate();
            },
            { passive: true }
        );

        window.addEventListener(
            'wheel',
            (e) => {
                lastPointerX = e.clientX;
                lastPointerY = e.clientY;
                pointerActive = true;
                scheduleHoverUpdate();
            },
            { passive: true }
        );

        window.addEventListener(
            'scroll',
            () => {
                if (pointerActive) {
                    scheduleHoverUpdate();
                }
            },
            { passive: true }
        );

        window.addEventListener(
            'pointerdown',
            (e) => {
                if (e.pointerType === 'touch') {
                    pointerActive = false;
                    clearHoverImmediate();
                }
            },
            { passive: true }
        );

        document.addEventListener('mouseleave', () => {
            pointerActive = false;
            clearHoverImmediate();
        });

        window.addEventListener('blur', () => {
            pointerActive = false;
            clearHoverImmediate();
        });

        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                pointerActive = false;
                clearHoverImmediate();
            }
        });
    }

    // --- 2. Parallax Fallback (only if browser lacks CSS Scroll-Driven Animations) ---
    const supportsScrollTimeline =
        typeof CSS !== 'undefined' &&
        typeof CSS.supports === 'function' &&
        CSS.supports('animation-timeline', 'view()') &&
        CSS.supports('view-timeline-name', '--parallax-view') &&
        CSS.supports('animation-range', 'cover 0% cover 100%');

    if (!supportsScrollTimeline) {
        const parallaxItems = Array.from(document.querySelectorAll('.parallax-bg')).map((bg) => ({
            bg,
            section: bg.parentElement,
            top: 0,
            height: 0
        }));

        if (parallaxItems.length > 0) {
            const measureParallax = () => {
                const scrollY = window.scrollY;
                for (let i = 0; i < parallaxItems.length; i++) {
                    const item = parallaxItems[i];
                    const rect = item.section.getBoundingClientRect();
                    item.top = rect.top + scrollY;
                    item.height = rect.height;
                }
            };

            const updateParallax = () => {
                const scrolled = window.scrollY;
                const vh = window.innerHeight;
                for (let i = 0; i < parallaxItems.length; i++) {
                    const item = parallaxItems[i];
                    if (scrolled + vh > item.top && scrolled < item.top + item.height) {
                        const yPos = (scrolled - item.top) * 0.3;
                        item.bg.style.transform = `translate3d(0, ${yPos}px, 0)`;
                    }
                }
            };

            measureParallax();
            updateParallax();

            window.addEventListener('scroll', updateParallax, { passive: true });
            window.addEventListener(
                'resize',
                () => {
                    measureParallax();
                    updateParallax();
                },
                { passive: true }
            );
            window.addEventListener('load', () => {
                measureParallax();
                updateParallax();
            });
            if (typeof ResizeObserver !== 'undefined') {
                const parallaxObserver = new ResizeObserver(() => {
                    measureParallax();
                    updateParallax();
                });
                parallaxObserver.observe(document.body);
            }
        }
    }

    // --- 3. Smooth scroll for anchor links ---
    document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth'
                });
            }
        });
    });
});
