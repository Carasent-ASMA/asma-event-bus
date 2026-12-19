export interface ICrmEventBus {
    time_tracking_dialog: {
        id?: number;
        variant: 'create' | 'edit' | 'readonly';
        is_employee_time_tracking?: boolean;
    };
    /** The crm owner publishes it, persisted, on every change. */
    time_tracking_dialog_state: {
        open: boolean;
        minimized: boolean;
        variant: 'create' | 'edit' | 'readonly' | null;
    };
    nav_office_update: {
        refresh: boolean;
    };
}
//# sourceMappingURL=crm.types.d.ts.map