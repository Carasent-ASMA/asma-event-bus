import { type AttachEventQnrsParam, artifactEventBuss, type DispatchOptions, type EventBusDelivery } from '../src/index.js'

/* Type-level assertions only: checked by `pnpm test:types`, never emitted or executed (ASMA-7484). */

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
type Expect<T extends true> = T

// T1: the delivery modes are exactly these two
export type T1 = Expect<Equal<EventBusDelivery, 'last' | 'queue'>>

// T2: existing callers keep compiling: no third argument, or a boolean
export function t2ExistingCallers(events: AttachEventQnrsParam[]): void {
    artifactEventBuss.dispatch('on_sync_events', events)
    artifactEventBuss.dispatch('on_sync_events', events, false)
}

// T3: the options object is accepted, for both modes
export function t3Options(events: AttachEventQnrsParam[], options: DispatchOptions): void {
    artifactEventBuss.dispatch('on_sync_events', events, { delivery: 'queue' })
    artifactEventBuss.dispatch('on_sync_events', events, { delivery: 'last', persist: false })
    artifactEventBuss.dispatch('on_sync_events', events, options)
}

// T4: an unknown mode is refused
export function t4UnknownMode(events: AttachEventQnrsParam[]): void {
    // @ts-expect-error -- 'broadcast' is not a delivery mode
    artifactEventBuss.dispatch('on_sync_events', events, { delivery: 'broadcast' })
}

// T5: the instance type exposes its features, optional because an older instance may lack them
export type T5 = Expect<Equal<(typeof artifactEventBuss)['features'], { deliveryQueue?: boolean } | undefined>>
