import { vi } from 'vitest';

// Mock next/image
vi.mock('next/image', () => ({
  default: (props: Record<string, unknown>) => {
    const { fill, ...rest } = props;
    return <img {...rest} data-fill={fill ? 'true' : undefined} />;
  },
}));

// Mock next/link
vi.mock('next/link', () => ({
  default: ({ children, ...props }: { children: React.ReactNode; [key: string]: unknown }) => (
    <a {...props}>{children}</a>
  ),
}));

// Mock next-view-transitions
vi.mock('next-view-transitions', () => ({
  Link: ({ children, ...props }: { children: React.ReactNode; [key: string]: unknown }) => (
    <a {...props}>{children}</a>
  ),
}));

// Mock TransitionLink
vi.mock('@/animations/TransitionLink', () => ({
  default: ({ children, ...props }: { children: React.ReactNode; [key: string]: unknown }) => (
    <a {...props}>{children}</a>
  ),
}));

// Mock AnimatedSubs
vi.mock('@/animations/AnimatedSubs', () => ({
  default: ({ phrase, as: Tag = 'span', ...props }: { phrase: string; as?: string; [key: string]: unknown }) => {
    const Component = Tag as keyof JSX.IntrinsicElements;
    return <Component {...props}>{phrase}</Component>;
  },
  __esModule: true,
}));
