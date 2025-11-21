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

export const pageAnimation = async (): Promise<void> => {
    try {
        hideNewContent();
        await waitForDOMReady();

        document.dispatchEvent(new Event('startViewTransition'));

        const oldAnimation = document.documentElement.animate(
            [
                { opacity: 1, filter: "blur(0px)" },
                {  opacity: 0, filter: "blur(10px)" },
            ],
            {
                duration: 1000,
                easing: "cubic-bezier(0.87, 0, 0.13, 1)",
                fill: "forwards",
                pseudoElement: "::view-transition-old(root)",
            }
        );
        
        showNewContent();

        const newAnimation = document.documentElement.animate(
            [
                { opacity: 0, filter: "blur(10px)" },
                { opacity: 1, filter: "blur(0px)" },
            ],
            {
                duration: 1000,
                easing: "cubic-bezier(0.87, 0, 0.13, 1)",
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
