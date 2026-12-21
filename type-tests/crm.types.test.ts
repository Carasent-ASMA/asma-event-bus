import { crmEventBus } from '../src/index.js'

/* Type-level assertions only: checked by `pnpm test:types`, never emitted or executed. */

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
type Expect<T extends true> = T

type PanelState = Parameters<Parameters<typeof crmEventBus.register<'time_tracking_dialog_state'>>[1]>[0]

// T1: open is exactly boolean
export type T1 = Expect<Equal<PanelState['open'], boolean>>

// T2: minimized is exactly boolean
export type T2 = Expect<Equal<PanelState['minimized'], boolean>>

// T3: variant is the dialog variant union plus null
export type T3 = Expect<Equal<PanelState['variant'], 'create' | 'edit' | 'readonly' | null>>

// T4: the owner can dispatch a closed state
export function t4DispatchClosed(): void {
    crmEventBus.dispatch('time_tracking_dialog_state', { open: false, minimized: false, variant: null })
}

// T5: the owner can dispatch an open dialog state
export function t5DispatchOpen(): void {
    crmEventBus.dispatch('time_tracking_dialog_state', { open: true, minimized: true, variant: 'edit' })
}

// T6: a partial state is rejected
export function t6DispatchRejectsPartialState(): void {
    // @ts-expect-error every state field is required
    crmEventBus.dispatch('time_tracking_dialog_state', { open: true })
}

// T7: an unknown variant is rejected
export function t7DispatchRejectsUnknownVariant(): void {
    // @ts-expect-error variant must be create, edit, readonly or null
    crmEventBus.dispatch('time_tracking_dialog_state', { open: true, minimized: false, variant: 'closed' })
}
