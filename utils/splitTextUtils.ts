import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';

export interface SplitTextInstance {
  lines: HTMLElement[];
  revert: () => void;
}

/**
 * Creates a SplitText instance with proper line masking for overflow animations
 */
export const createSplitTextWithMask = (
  element: HTMLElement,
  options: { linesClass?: string } = {}
): SplitTextInstance => {
  // Create the split
  const split = new SplitText(element, {
    type: 'lines',
    linesClass: options.linesClass || 'split-line',
  }) as unknown as SplitTextInstance;

  // Wrap each line for masking
  split.lines.forEach(line => {
    const wrapper = document.createElement('div');
    wrapper.className = 'split-line-mask';
    wrapper.style.cssText = 'overflow:hidden;display:block;';

    // Use React-friendly DOM manipulation
    if (line.parentNode) {
      line.parentNode.insertBefore(wrapper, line);
      wrapper.appendChild(line);
    }
  });

  return split;
};

/**
 * Cleans up SplitText instances and their wrappers
 */
export const cleanupSplitText = (
  container: HTMLElement,
  splitInstances: SplitTextInstance[]
) => {
  // Revert splits first
  splitInstances.forEach(split => split?.revert?.());

  // Remove mask wrappers using querySelectorAll and forEach (more idiomatic)
  container.querySelectorAll('.split-line-mask').forEach(mask => {
    const parent = mask.parentNode;
    const children = Array.from(mask.childNodes);

    // Move children back to parent
    children.forEach(child => {
      if (parent) parent.insertBefore(child, mask);
    });

    // Remove the mask
    mask.remove();
  });

  // Kill all animations
  gsap.killTweensOf(container.querySelectorAll('*'));
};

