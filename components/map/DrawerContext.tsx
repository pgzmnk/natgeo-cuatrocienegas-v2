'use client';

import React, { createContext, useContext } from 'react';

export interface DrawerContextValue {
    /** When true, disables the mobile drawer's drag gesture (e.g. when pointer is over share button). */
    setDragDisabled: (disabled: boolean) => void;
}

export const DrawerContext = createContext<DrawerContextValue | null>(null);

export function useDrawerContext() {
    return useContext(DrawerContext);
}
