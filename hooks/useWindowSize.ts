import { useState, useEffect, useMemo } from 'react';

const useWindowSize = () => {
    const [windowWidth, setWindowWidth] = useState<number>(() => {
        if (typeof window !== 'undefined') {
            return window.innerWidth;
        }
        return 1200;
    });

    const [windowHeight, setWindowHeight] = useState<number>(() => {
        if (typeof window !== 'undefined') {
            return window.innerHeight;
        }
        return 1200;
    });

    useEffect(() => {
        const handleResize = () => {
            setWindowWidth(window.innerWidth);
            setWindowHeight(window.innerHeight);
        };

        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    const breakpoints = useMemo(() => ({
        isMobile: windowWidth < 468,
        isSmallTablet: windowWidth < 655,
        isMediumTablet: windowWidth < 788,
        isLargeTablet: windowWidth < 900,
        isTablet: windowWidth < 1067,
        isLaptop: windowWidth <= 1068,
        isSmallLaptop: windowWidth <= 1208,
        isMediumLaptop: windowWidth <= 1320,
        isLargeLaptop: windowWidth <= 1400,
        isDesktop: windowWidth >= 1401
    }), [windowWidth]);

    return {
        windowWidth,
        windowHeight,
        ...breakpoints
    };
};

export default useWindowSize;