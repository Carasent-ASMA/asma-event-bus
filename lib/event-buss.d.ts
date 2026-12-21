type EventBusNamesEnum = 'app-artifact' | 'app-calendar' | 'app-tasks' | 'ao-app-directory' | 'app-directory' | 'app-chat' | 'app-consents' | 'app-office' | 'auth-bindings' | 'asma-theme' | 'app-notification' | 'asma-overrides' | 'app-navigation' | 'legacy-portal' | 'app-crm' | 'app-storage' | 'app-qnreditor';
type fn = <T>(arg: T) => void;
interface Registry {
    unregister: fn;
}
/**
 * How a dispatch reaches a subscriber that registers after it.
 *
 * - `'last'` (the default, and what a boolean third argument means): the bus keeps the last value and replays it to
 *   every later subscriber. A newer dispatch overwrites an older one before anyone has seen it.
 * - `'queue'`: nothing is overwritten. With subscribers present the value goes to them at once and is not kept. With
 *   none, it waits in a per-event queue, and the first subscriber to register receives every waiting value once, in
 *   order. Use it for events that each carry work, where losing an earlier dispatch loses that work (ASMA-7484).
 */
export type EventBusDelivery = 'last' | 'queue';
export interface DispatchOptions {
    /** Defaults to `'last'`. */
    delivery?: EventBusDelivery;
    /** `'last'` only: keep the value for later subscribers. Defaults to `true`, as the boolean argument did. */
    persist?: boolean;
}
/** What a bus instance can do; absent on an instance created by a release before 0.13. */
export interface EventBusFeatures {
    deliveryQueue?: boolean;
}
/** At most this many values wait in one event's queue; the oldest is dropped first, so an unheard event cannot grow. */
export declare const MAX_QUEUED_DISPATCHES = 50;
declare global {
    interface Window {
        ASMA_EVENT_BUS?: Record<string, {
            dispatch: (event: any, arg: any, options?: boolean | DispatchOptions) => void;
            register: (event: any, callback: (arg: any) => void | Promise<any>) => Registry;
            features?: EventBusFeatures;
        }>;
    }
}
declare global {
    interface Window {
        rawWindow?: typeof window;
    }
}
/**
 * Whether `bus` delivers `{ delivery: 'queue' }` dispatches as a queue.
 *
 * One instance per bus name lives on `window` and the first copy of this library to load creates it, so a page can
 * hold an instance from an older release even when the caller was built against this one. An older instance treats
 * the options object as "persist", which is today's last-value behaviour: safe, but not a queue. Callers that rely on
 * queueing check this and keep their own fallback.
 */
export declare function supportsDeliveryQueue(bus: {
    features?: EventBusFeatures;
}): boolean;
export declare function EventBus<E>(name: EventBusNamesEnum, local_idx?: number): {
    dispatch: <Key extends keyof E>(event: Key, arg: E[Key], options?: boolean | DispatchOptions) => void;
    register: <Key extends keyof E>(event: Key, callback: (val: E[Key]) => void | Promise<any>) => {
        unregister: () => void;
    };
    features?: EventBusFeatures;
};
export {};
//# sourceMappingURL=event-buss.d.ts.map