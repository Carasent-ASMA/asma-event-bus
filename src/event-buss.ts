type EventBusNamesEnum =
    | 'app-artifact'
    | 'app-calendar'
    | 'app-tasks'
    | 'ao-app-directory'
    | 'app-directory'
    | 'app-chat'
    | 'app-consents'
    | 'app-office'
    | 'auth-bindings'
    | 'asma-theme'
    | 'app-notification'
    | 'asma-overrides'
    | 'app-navigation'
    | 'legacy-portal'
    | 'app-crm'
    | 'app-storage'
    | 'app-qnreditor'

type fn = <T>(arg: T) => void

interface Registry {
    unregister: fn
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
export type EventBusDelivery = 'last' | 'queue'

export interface DispatchOptions {
    /** Defaults to `'last'`. */
    delivery?: EventBusDelivery
    /** `'last'` only: keep the value for later subscribers. Defaults to `true`, as the boolean argument did. */
    persist?: boolean
}

/** What a bus instance can do; absent on an instance created by a release before 0.13. */
export interface EventBusFeatures {
    deliveryQueue?: boolean
}

/** At most this many values wait in one event's queue; the oldest is dropped first, so an unheard event cannot grow. */
export const MAX_QUEUED_DISPATCHES = 50

declare global {
    interface Window {
        ASMA_EVENT_BUS?: Record<
            string,
            {
                dispatch: (event: any, arg: any, options?: boolean | DispatchOptions) => void
                register: (event: any, callback: (arg: any) => void | Promise<any>) => Registry
                features?: EventBusFeatures
            }
        >
    }
}

const getKeys = Object.keys as <T extends object>(obj: T) => Array<keyof T>

declare global {
    interface Window {
        rawWindow?: typeof window
    }
}

const realWindow = window.rawWindow || window

/**
 * Whether `bus` delivers `{ delivery: 'queue' }` dispatches as a queue.
 *
 * One instance per bus name lives on `window` and the first copy of this library to load creates it, so a page can
 * hold an instance from an older release even when the caller was built against this one. An older instance treats
 * the options object as "persist", which is today's last-value behaviour: safe, but not a queue. Callers that rely on
 * queueing check this and keep their own fallback.
 */
export function supportsDeliveryQueue(bus: { features?: EventBusFeatures }): boolean {
    return bus.features?.deliveryQueue === true
}

export function EventBus<E>(name: EventBusNamesEnum, local_idx?: number) {
    const name_idx = local_idx ? `${name}-${local_idx}` : name
    if (realWindow.ASMA_EVENT_BUS?.[name_idx]) {
        return realWindow.ASMA_EVENT_BUS[name_idx] as {
            dispatch: typeof dispatch
            register: typeof register
            features?: EventBusFeatures
        }
    }

    interface Callable {
        [key: number]: (val: any) => void
    }

    const subscribers = {} as Record<keyof E, Callable>

    const storage = {} as E

    /** `'queue'` dispatches no subscriber has seen yet, per event. */
    const queues = {} as Partial<Record<keyof E, E[keyof E][]>>

    let nextId = 0
    /**
     * @param options - `true`/`false` or `{ persist }` for last-value delivery (default: persist); `{ delivery: 'queue' }`
     * to queue the value for a subscriber that has not registered yet. See {@link EventBusDelivery}.
     */
    function dispatch<Key extends keyof E>(event: Key, arg: E[Key], options: boolean | DispatchOptions = true): void {
        if (typeof options === 'object' && options.delivery === 'queue') {
            dispatchQueued(event, arg)
            return
        }

        const shouldPersist = typeof options === 'boolean' ? options : (options.persist ?? true)

        storage[event] = arg

        const subscriber: Callable | undefined = subscribers[event]

        if (subscriber) {
            getKeys(subscriber).forEach((key) => subscriber[key]?.(storage[event]))
        }

        if (!shouldPersist) {
            delete storage[event]
        }
    }

    function dispatchQueued<Key extends keyof E>(event: Key, arg: E[Key]): void {
        const subscriber: Callable | undefined = subscribers[event]
        const keys = subscriber ? getKeys(subscriber) : []

        if (subscriber && keys.length) {
            keys.forEach((key) => subscriber[key]?.(arg))
            return
        }

        const queue = queues[event] ?? []
        queues[event] = queue
        queue.push(arg)
        if (queue.length > MAX_QUEUED_DISPATCHES) queue.splice(0, queue.length - MAX_QUEUED_DISPATCHES)
    }

    function register<Key extends keyof E>(event: Key, callback: (val: E[Key]) => void | Promise<any>) {
        const id = getNextId()

        if (!subscribers[event]) {
            subscribers[event] = {}
        }

        subscribers[event][id] = callback

        if (storage[event]) {
            callback(storage[event])
        }

        const queued = queues[event] as E[Key][] | undefined
        if (queued?.length) {
            delete queues[event]
            queued.forEach((val) => callback(val))
        }

        return {
            unregister: () => {
                // deepcode ignore DeleteOfNonProperty: <this is intended>
                delete subscribers[event]?.[id]

                if (Object.keys(subscribers[event] || {}).length === 0) {
                    delete subscribers[event]

                    delete storage[event]
                }
            },
        }
    }

    function getNextId(): number {
        return nextId++
    }
    const features: EventBusFeatures = { deliveryQueue: true }

    const fns = {
        dispatch,
        register,
        features,
    }

    if (!realWindow.ASMA_EVENT_BUS) {
        realWindow.ASMA_EVENT_BUS = {}
    }

    realWindow.ASMA_EVENT_BUS[name_idx] = fns

    return fns
}
