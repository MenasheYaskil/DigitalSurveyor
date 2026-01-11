import axios from 'axios';

// Use relative path to allow Vite Proxy to forward requests to backend
// This enables HTTPS on mobile by avoiding Mixed Content errors
const API_BASE_URL = '';

export interface TriagePayload {
    claim_id: string;
    water_status?: string;
    occupancy?: string;
    ownership?: string;
    renovation?: string;
    technical_source?: string;
    neighbor_info?: string;
    incident_date?: string;
    agreed_to_terms: boolean;
}

export const mockClient = {
    // Auth & Init
    validateToken: async (token: string) => {
        const res = await axios.post(`${API_BASE_URL}/api/auth/validate-token`, { token });
        return res.data;
    },

    // Wizard Data
    updateTriage: async (data: TriagePayload) => {
        const res = await axios.post(`${API_BASE_URL}/api/claim/update-triage`, data);
        return res.data;
    },

    getClaimDetails: async (token: string) => {
        // Corrected endpoint to match what we might have implemented or expected
        const res = await axios.post(`${API_BASE_URL}/api/auth/validate-token`, { token });
        return res.data;
    },

    // Media Upload
    uploadMedia: async (formData: FormData) => {
        try {
            const res = await axios.post(`${API_BASE_URL}/api/upload/media`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            return res.data;
        } catch (error) {
            console.error("❌ Upload Media Failed:", error);
            if (axios.isAxiosError(error)) {
                console.error("Status:", error.response?.status);
                console.error("Response:", error.response?.data);
            }
            throw error;
        }
    },

    uploadAssessment: async (formData: FormData) => {
        const res = await axios.post(`${API_BASE_URL}/api/upload/media`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
        });
        return res.data;
    },

    // Admin / Dashboard
    getClaims: async (skip = 0, limit = 20) => {
        const res = await axios.get(`${API_BASE_URL}/api/claims?skip=${skip}&limit=${limit}`);
        return res.data;
    },

    getAssessments: async () => {
        const res = await axios.get(`${API_BASE_URL}/api/claims`);
        return res.data;
    }
};
