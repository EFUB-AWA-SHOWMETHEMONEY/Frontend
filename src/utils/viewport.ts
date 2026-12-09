export function viewportScale(
  viewportWidth: number,
  viewportHeight: number,
  designWidth: number,
  designHeight: number,
  maxScale = 1,
) {
  return Math.max(
    0,
    Math.min(maxScale, viewportWidth / designWidth, viewportHeight / designHeight),
  );
}

export function lockRootScroll() {
  const root = document.documentElement;
  const previousOverflow = root.style.overflow;
  const previousGutter = root.style.scrollbarGutter;
  root.style.overflow = 'hidden';
  root.style.scrollbarGutter = 'auto';
  return () => {
    root.style.overflow = previousOverflow;
    root.style.scrollbarGutter = previousGutter;
  };
}
