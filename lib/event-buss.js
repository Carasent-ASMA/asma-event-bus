/** At most this many values wait in one event's queue; the oldest is dropped first, so an unheard event cannot grow. */
export const MAX_QUEUED_DISPATCHES = 50;
const getKeys = Object.keys;
const realWindow = window.rawWindow || window;
/**
 * Whether `bus` delivers `{ delivery: 'queue' }` dispatches as a queue.
 *
 * One instance per bus name lives on `window` and the first copy of this library to load creates it, so a page can
 * hold an instance from an older release even when the caller was built against this one. An older instance treats
 * the options object as "persist", which is today's last-value behaviour: safe, but not a queue. Callers that rely on
 * queueing check this and keep their own fallback.
 */
export function supportsDeliveryQueue(bus) {
    return bus.features?.deliveryQueue === true;
}
export function EventBus(name, local_idx) {
    const name_idx = local_idx ? `${name}-${local_idx}` : name;
    if (realWindow.ASMA_EVENT_BUS?.[name_idx]) {
        return realWindow.ASMA_EVENT_BUS[name_idx];
    }
    const subscribers = {};
    const storage = {};
    /** `'queue'` dispatches no subscriber has seen yet, per event. */
    const queues = {};
    let nextId = 0;
    /**
     * @param options - `true`/`false` or `{ persist }` for last-value delivery (default: persist); `{ delivery: 'queue' }`
     * to queue the value for a subscriber that has not registered yet. See {@link EventBusDelivery}.
     */
    function dispatch(event, arg, options = true) {
        if (typeof options === 'object' && options.delivery === 'queue') {
            dispatchQueued(event, arg);
            return;
        }
        const shouldPersist = typeof options === 'boolean' ? options : (options.persist ?? true);
        storage[event] = arg;
        const subscriber = subscribers[event];
        if (subscriber) {
            getKeys(subscriber).forEach((key) => subscriber[key]?.(storage[event]));
        }
        if (!shouldPersist) {
            delete storage[event];
        }
    }
    function dispatchQueued(event, arg) {
        const subscriber = subscribers[event];
        const keys = subscriber ? getKeys(subscriber) : [];
        if (subscriber && keys.length) {
            keys.forEach((key) => subscriber[key]?.(arg));
            return;
        }
        const queue = queues[event] ?? [];
        queues[event] = queue;
        queue.push(arg);
        if (queue.length > MAX_QUEUED_DISPATCHES)
            queue.splice(0, queue.length - MAX_QUEUED_DISPATCHES);
    }
    function register(event, callback) {
        const id = getNextId();
        if (!subscribers[event]) {
            subscribers[event] = {};
        }
        subscribers[event][id] = callback;
        if (storage[event]) {
            callback(storage[event]);
        }
        const queued = queues[event];
        if (queued?.length) {
            delete queues[event];
            queued.forEach((val) => callback(val));
        }
        return {
            unregister: () => {
                // deepcode ignore DeleteOfNonProperty: <this is intended>
                delete subscribers[event]?.[id];
                if (Object.keys(subscribers[event] || {}).length === 0) {
                    delete subscribers[event];
                    delete storage[event];
                }
            },
        };
    }
    function getNextId() {
        return nextId++;
    }
    const features = { deliveryQueue: true };
    const fns = {
        dispatch,
        register,
        features,
    };
    if (!realWindow.ASMA_EVENT_BUS) {
        realWindow.ASMA_EVENT_BUS = {};
    }
    realWindow.ASMA_EVENT_BUS[name_idx] = fns;
    return fns;
}
//# sourceMappingURL=event-buss.js.map