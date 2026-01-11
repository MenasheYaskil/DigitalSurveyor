/**
 * Enhanced Zustand Store for Claim Management
 * Digital Surveyor AI - Client State
 */
import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';

// --- Types ---

export interface MediaFile {
    id: string;
    type: 'video' | 'image_ref' | 'image_wide' | 'document';
    file: File | Blob;
    preview?: string;
    timestamp: number;
    metadata?: {
        gps?: { latitude: number; longitude: number };
        deviceOrientation?: { alpha: number; beta: number; gamma: number };
    };
}

export interface ClaimData {
    // Auth
    token?: string;
    claimId?: string;
    externalId?: string;

    // Policyholder Info
    policyHolderName?: string;
    propertyAddress?: string;
    deductibleAmount?: number;

    // Triage Answers
    waterStatus?: 'active' | 'fixed' | 'old';
    occupancy?: 'occupied' | 'empty';
    ownership?: 'owner' | 'tenant';
    renovation?: 'yes' | 'no';

    // Technical Story
    technicalSource?: 'pipe' | 'rain' | 'neighbor';
    neighborInfo?: string;
    incidentDate?: string;

    // Consent
    agreedToTerms?: boolean;
}

interface UploadProgress {
    [fileId: string]: number; // 0-100
}

interface ClaimStoreState {
    // Navigation
    currentStep: number;
    setCurrentStep: (step: number) => void;
    nextStep: () => void;
    prevStep: () => void;

    // Claim Data
    claimData: ClaimData;
    updateClaimData: (data: Partial<ClaimData>) => void;
    resetClaimData: () => void;

    // Media Files
    mediaFiles: MediaFile[];
    addMediaFile: (file: MediaFile) => void;
    removeMediaFile: (id: string) => void;
    clearMediaFiles: () => void;

    // Upload Progress
    uploadProgress: UploadProgress;
    setUploadProgress: (fileId: string, progress: number) => void;
    clearUploadProgress: () => void;

    // Camera State
    cameraActive: boolean;
    setCameraActive: (active: boolean) => void;

    // Permissions
    permissionsGranted: {
        camera: boolean;
        geolocation: boolean;
    };
    setPermission: (type: 'camera' | 'geolocation', granted: boolean) => void;

    // Loading States
    isLoading: boolean;
    setIsLoading: (loading: boolean) => void;

    // Error Handling
    error: string | null;
    setError: (error: string | null) => void;
}

// --- Store ---

export const useClaimStore = create<ClaimStoreState>()(
    devtools(
        persist(
            (set) => ({
                // Initial State
                currentStep: 0,
                claimData: {},
                mediaFiles: [],
                uploadProgress: {},
                cameraActive: false,
                permissionsGranted: {
                    camera: false,
                    geolocation: false,
                },
                isLoading: false,
                error: null,

                // Navigation Actions
                setCurrentStep: (step) => set({ currentStep: step }),

                nextStep: () => set((state) => ({
                    currentStep: Math.min(state.currentStep + 1, 9)
                })),

                prevStep: () => set((state) => ({
                    currentStep: Math.max(state.currentStep - 1, 0)
                })),

                // Claim Data Actions
                updateClaimData: (data) => set((state) => ({
                    claimData: { ...state.claimData, ...data }
                })),

                resetClaimData: () => set({ claimData: {} }),

                // Media File Actions
                addMediaFile: (file) => set((state) => ({
                    mediaFiles: [...state.mediaFiles, file]
                })),

                removeMediaFile: (id) => set((state) => ({
                    mediaFiles: state.mediaFiles.filter(f => f.id !== id)
                })),

                clearMediaFiles: () => set({ mediaFiles: [] }),

                // Upload Progress Actions
                setUploadProgress: (fileId, progress) => set((state) => ({
                    uploadProgress: { ...state.uploadProgress, [fileId]: progress }
                })),

                clearUploadProgress: () => set({ uploadProgress: {} }),

                // Camera Actions
                setCameraActive: (active) => set({ cameraActive: active }),

                // Permission Actions
                setPermission: (type, granted) => set((state) => ({
                    permissionsGranted: { ...state.permissionsGranted, [type]: granted }
                })),

                // Loading Actions
                setIsLoading: (loading) => set({ isLoading: loading }),

                // Error Actions
                setError: (error) => set({ error }),
            }),
            {
                name: 'claim-store',
                partialize: (state) => ({
                    claimData: state.claimData,
                    currentStep: state.currentStep,
                    // Don't persist media files (too large) or camera state
                }),
            }
        ),
        { name: 'ClaimStore' }
    )
);

// --- Selectors (for optimized re-renders) ---

export const useCurrentStep = () => useClaimStore((state) => state.currentStep);
export const useClaimData = () => useClaimStore((state) => state.claimData);
export const useMediaFiles = () => useClaimStore((state) => state.mediaFiles);
export const useUploadProgress = () => useClaimStore((state) => state.uploadProgress);
export const useCameraState = () => useClaimStore((state) => state.cameraActive);
export const usePermissions = () => useClaimStore((state) => state.permissionsGranted);
