import { create } from 'zustand';

interface AssessmentState {
    step: number;
    token: string | null;
    clientDetails: any | null;
    contextVideo: Blob | null;
    photoData: {
        closeup: Blob | null;
        wide: Blob | null;
    };
    assessmentResult: any | null;
    permissionsGranted: boolean;
    setStep: (step: number) => void;
    setToken: (token: string | null) => void;
    setClientDetails: (details: any) => void;
    setContextVideo: (blob: Blob) => void;
    setPhoto: (type: 'closeup' | 'wide', blob: Blob) => void;
    setAssessmentResult: (result: any) => void;
    setPermissionsGranted: (granted: boolean) => void;
    reset: () => void;
}

export const useAssessmentStore = create<AssessmentState>((set) => ({
    step: 0,
    token: null,
    clientDetails: null,
    contextVideo: null,
    photoData: {
        closeup: null,
        wide: null,
    },
    assessmentResult: null,
    permissionsGranted: false,
    setStep: (step) => set({ step }),
    setToken: (token) => set({ token }),
    setClientDetails: (details) => set({ clientDetails: details }),
    setContextVideo: (blob) => set({ contextVideo: blob }),
    setPhoto: (type, blob) => set((state) => ({
        photoData: { ...state.photoData, [type]: blob }
    })),
    setAssessmentResult: (result) => set({ assessmentResult: result }),
    setPermissionsGranted: (granted) => set({ permissionsGranted: granted }),
    reset: () => set({
        step: 0,
        token: null,
        clientDetails: null,
        contextVideo: null,
        photoData: { closeup: null, wide: null },
        assessmentResult: null,
        permissionsGranted: false,
    }),
}));
