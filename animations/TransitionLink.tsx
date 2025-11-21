'use client';

import React, { forwardRef, useCallback, useRef } from 'react';
import { useTransitionRouter } from "next-view-transitions";
import { usePathname } from "next/navigation";
import Link from 'next/link';
import { LinkField } from '@prismicio/client';
import { pageAnimation } from '@/utils/pageTransition';

const getLinkUrl = (link: string | LinkField | undefined): string => {
    if (!link) return '';
    if (typeof link === 'string') return link;
    if ('link_type' in link) {
        if (link.link_type === 'Web') return link.url || '';
        else if (link.link_type === 'Document') return link.uid ? `/${link.uid}` : '/';
        else if (link.link_type === 'Media') return link.url || '';
    }
    return '';
};

type AnchorPropsWithoutHref = Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>;

interface TransitionLinkProps extends AnchorPropsWithoutHref {
    href: string | LinkField;
    children: React.ReactNode;
    className?: string;
    target?: string;
    rel?: string;
    scroll?: boolean;
    prefetch?: boolean;
}

const TransitionLink = forwardRef<HTMLAnchorElement, TransitionLinkProps>(
    ({ href, children, className, onClick, prefetch, ...props }, ref) => {
        const router = useTransitionRouter();
        const pathname = usePathname();
        const hrefString = getLinkUrl(href);
        const isNavigating = useRef(false);

        const handleClick = useCallback((e: React.MouseEvent<HTMLAnchorElement>) => {
            if (
                props.target === '_blank' ||
                hrefString.startsWith('http') ||
                hrefString.startsWith('mailto:') ||
                hrefString.startsWith('tel:') ||
                !hrefString ||
                hrefString === pathname ||
                isNavigating.current
            ) {
                if (onClick) onClick(e);
                return;
            }

            e.preventDefault();
            if (onClick) onClick(e);

            if (isNavigating.current) return;
            isNavigating.current = true;

            if (!document.startViewTransition) {
                router.push(hrefString);
                isNavigating.current = false;
                return;
            }

            try {
                router.push(hrefString, {
                    onTransitionReady: pageAnimation
                });
            } catch (error) {
                console.error("Transition error:", error);
                router.push(hrefString);
            } finally {
                setTimeout(() => {
                    isNavigating.current = false;
                }, 100);
            }
        }, [router, hrefString, onClick, props.target, pathname]);

        if (!hrefString) {
            return <span>{children}</span>;
        }

        return (
            <Link ref={ref} href={hrefString} className={className} onClick={handleClick} prefetch={prefetch}{...props}>
                {children}
            </Link>
        );
    }
);

TransitionLink.displayName = 'TransitionLink';

export default TransitionLink;