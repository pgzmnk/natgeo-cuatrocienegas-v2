const hideNewContent = () => {
    const style = document.createElement('style');
    style.id = 'transition-hide';
    style.textContent = `
        ::view-transition-new(root) {
            opacity: 0;
        }
    `;
    document.head.appendChild(style);
};

const showNewContent = () => {
    const style = document.getElementById('transition-hide');
    if (style) {
        style.remove();
    }
};

const waitForDOMReady = (): Promise<void> => {
    return new Promise((resolve) => {
        if (document.readyState === 'complete') {
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    resolve();
                });
            });
            return;
        }

        const checkReady = () => {
            if (document.readyState === 'complete') {
                requestAnimationFrame(() => {
                    requestAnimationFrame(() => {
                        resolve();
                    });
                });
            } else {
                setTimeout(checkReady, 10);
            }
        };

        checkReady();
    });
};

const prefersReducedMotion = (): boolean => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
};

export const pageAnimation = async (): Promise<void> => {
    try {
        hideNewContent();
        await waitForDOMReady();

        document.dispatchEvent(new Event('startViewTransition'));

        if (prefersReducedMotion()) {
            showNewContent();
            document.dispatchEvent(new Event('finishViewTransition'));
            return;
        }

        const oldAnimation = document.documentElement.animate(
            [
                { opacity: 1, transform: "scale(1)" },
                { opacity: 0, transform: "scale(1.012)" },
            ],
            {
                duration: 520,
                easing: "cubic-bezier(0.22, 0.61, 0.36, 1)",
                fill: "forwards",
                pseudoElement: "::view-transition-old(root)",
            }
        );
        
        showNewContent();

        const newAnimation = document.documentElement.animate(
            [
                { opacity: 0, transform: "scale(0.99)" },
                { opacity: 1, transform: "scale(1)" },
            ],
            {
                duration: 560,
                easing: "cubic-bezier(0.22, 0.61, 0.36, 1)",
                fill: "forwards",
                pseudoElement: "::view-transition-new(root)",
            }
        );

        await Promise.all([
            oldAnimation.finished,
            newAnimation.finished
        ]);

        document.dispatchEvent(new Event('finishViewTransition'));
    } catch (error) {
        console.error("Animation error:", error);
        showNewContent();
        document.dispatchEvent(new Event('finishViewTransition'));
    }
};
