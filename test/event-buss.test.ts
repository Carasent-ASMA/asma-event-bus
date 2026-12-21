/**
 * Event bus delivery tests. Run with `pnpm test` (Node's built-in runner; Node strips the types, no build step).
 *
 * The bus keeps its instances on `window`, so `window` is provided before the module loads, and every test takes its
 * own instance through the `local_idx` argument.
 */
import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'

Object.assign(globalThis, { window: globalThis })

const { EventBus, MAX_QUEUED_DISPATCHES, supportsDeliveryQueue } = await import('../src/event-buss.ts')

interface ITestEvents {
    work: { id: number }
    state: string
}

let nextIdx = 1
let bus: ReturnType<typeof EventBus<ITestEvents>>

beforeEach(() => {
    bus = EventBus<ITestEvents>('app-artifact', nextIdx++)
})

const collect = <T>(): { seen: T[]; push: (value: T) => void } => {
    const seen: T[] = []
    return { seen, push: (value: T) => void seen.push(value) }
}

describe('last-value delivery (unchanged default)', () => {
    it('replays only the last value to a subscriber that registers late', () => {
        bus.dispatch('state', 'first')
        bus.dispatch('state', 'second')

        const { seen, push } = collect<string>()
        bus.register('state', push)

        assert.deepEqual(seen, ['second'])
    })

    it('keeps the boolean argument meaning persist', () => {
        bus.dispatch('state', 'not kept', false)

        const { seen, push } = collect<string>()
        bus.register('state', push)

        assert.deepEqual(seen, [])
    })

    it('reads { persist: false } like false', () => {
        bus.dispatch('state', 'not kept', { persist: false })

        const { seen, push } = collect<string>()
        bus.register('state', push)

        assert.deepEqual(seen, [])
    })
})

describe("queue delivery ({ delivery: 'queue' })", () => {
    it('gives a late subscriber every waiting value once, in order', () => {
        bus.dispatch('work', { id: 1 }, { delivery: 'queue' })
        bus.dispatch('work', { id: 2 }, { delivery: 'queue' })

        const { seen, push } = collect<{ id: number }>()
        bus.register('work', push)

        assert.deepEqual(seen, [{ id: 1 }, { id: 2 }])
    })

    it('does not replay what was delivered to a subscriber that registers after it', () => {
        bus.dispatch('work', { id: 1 }, { delivery: 'queue' })
        bus.register('work', () => undefined)

        const late = collect<{ id: number }>()
        bus.register('work', late.push)

        assert.deepEqual(late.seen, [])
    })

    it('delivers straight to present subscribers and keeps nothing', () => {
        const first = collect<{ id: number }>()
        const second = collect<{ id: number }>()
        const { unregister } = bus.register('work', first.push)
        bus.register('work', second.push)

        bus.dispatch('work', { id: 1 }, { delivery: 'queue' })
        unregister(undefined)
        const late = collect<{ id: number }>()
        bus.register('work', late.push)

        assert.deepEqual(first.seen, [{ id: 1 }])
        assert.deepEqual(second.seen, [{ id: 1 }])
        assert.deepEqual(late.seen, [])
    })

    it('queues again once every subscriber has left', () => {
        const { unregister } = bus.register('work', () => undefined)
        unregister(undefined)

        bus.dispatch('work', { id: 3 }, { delivery: 'queue' })
        const { seen, push } = collect<{ id: number }>()
        bus.register('work', push)

        assert.deepEqual(seen, [{ id: 3 }])
    })

    it(`keeps at most ${MAX_QUEUED_DISPATCHES} waiting values, dropping the oldest`, () => {
        for (let id = 1; id <= MAX_QUEUED_DISPATCHES + 2; id++) bus.dispatch('work', { id }, { delivery: 'queue' })

        const { seen, push } = collect<{ id: number }>()
        bus.register('work', push)

        assert.equal(seen.length, MAX_QUEUED_DISPATCHES)
        assert.deepEqual(seen[0], { id: 3 })
        assert.deepEqual(seen.at(-1), { id: MAX_QUEUED_DISPATCHES + 2 })
    })

    it('does not touch the last value of the same event', () => {
        bus.dispatch('work', { id: 1 })
        bus.dispatch('work', { id: 2 }, { delivery: 'queue' })

        const { seen, push } = collect<{ id: number }>()
        bus.register('work', push)

        assert.deepEqual(seen, [{ id: 1 }, { id: 2 }])
    })
})

describe('supportsDeliveryQueue', () => {
    it('is true for an instance of this release', () => {
        assert.equal(supportsDeliveryQueue(bus), true)
    })

    it('is false for an instance an older release left on window', () => {
        const name = 'app-calendar-999'
        const realWindow = globalThis as unknown as { ASMA_EVENT_BUS: Record<string, unknown> }
        realWindow.ASMA_EVENT_BUS[name] = { dispatch: () => undefined, register: () => ({ unregister: () => undefined }) }

        assert.equal(supportsDeliveryQueue(EventBus<ITestEvents>('app-calendar', 999)), false)
    })
})
