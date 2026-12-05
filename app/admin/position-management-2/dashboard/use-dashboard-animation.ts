import * as React from "react";

export function useAnimatedReady(deps: React.DependencyList): boolean {
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    setReady(false);
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setReady(true));
    });
    return () => {
      cancelAnimationFrame(outer);
      if (inner) cancelAnimationFrame(inner);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return ready;
}

export function useCountUp(target: number, deps: React.DependencyList): number {
  const [val, setVal] = React.useState(0);
  const displayedValue = React.useRef(0);

  React.useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const duration = 450;
    const from = displayedValue.current;

    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(from + (target - from) * eased);
      displayedValue.current = next;
      setVal(next);
      if (t < 1) raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, ...deps]);

  return val;
}
