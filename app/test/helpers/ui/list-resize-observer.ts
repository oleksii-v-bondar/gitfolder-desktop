/**
 * A ResizeObserver stub that gives observed elements a fixed size so
 * virtualized lists render their rows in jsdom.
 */
export class ListResizeObserver implements ResizeObserver {
  public constructor(private readonly callback: ResizeObserverCallback) {}

  public observe(target: Element) {
    Object.defineProperties(target, {
      offsetWidth: { configurable: true, value: 500 },
      offsetHeight: { configurable: true, value: 700 },
    })
    this.callback(
      [
        {
          target,
          contentRect: new DOMRect(0, 0, 500, 700),
          borderBoxSize: [],
          contentBoxSize: [],
          devicePixelContentBoxSize: [],
        },
      ],
      this
    )
  }

  public unobserve() {}

  public disconnect() {}
}
